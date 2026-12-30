#!/usr/bin/env bash
# Publica una release vX.Y.Z de AliceQL en GitHub Releases (spec 004).
# Uso:
#   ./scripts/publish-release.sh [--notes "Texto"] [--platforms windows,linux] [--force] [--dry-run]
# Requiere: Node.js, Rust, GitHub CLI (gh) autenticado y la clave privada de
# actualización en TAURI_SIGNING_PRIVATE_KEY o en ~/.tauri/aliceql-updater.key
# Resultado: release vX.Y.Z con instaladores, firmas .sig y latest.json.
set -euo pipefail

NOTES=""
PLATFORMS="windows,linux"
FORCE=0
DRY_RUN=0

while [ $# -gt 0 ]; do
  case "$1" in
    --notes) NOTES="${2:-}"; shift 2 ;;
    --platforms) PLATFORMS="${2:-}"; shift 2 ;;
    --force) FORCE=1; shift ;;
    --dry-run) DRY_RUN=1; shift ;;
    *) echo "Argumento desconocido: $1" >&2; exit 1 ;;
  esac
done

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
REPO="leonardoburgosd/aliceql"
fail() { echo "ERROR: $1" >&2; exit 1; }

command -v jq >/dev/null 2>&1 || fail "Se necesita jq (https://jqlang.github.io/jq/)."
command -v gh >/dev/null 2>&1 || fail "GitHub CLI (gh) no esta instalado: https://cli.github.com/"
command -v git >/dev/null 2>&1 || fail "git no esta instalado."

# 1. Versión consistente en los tres archivos -------------------------------
VERSION="$(jq -r '.version' "$ROOT/src-tauri/tauri.conf.json")"
[ -n "$VERSION" ] && [ "$VERSION" != "null" ] || fail "No se encontro version en tauri.conf.json"
PKG_VERSION="$(jq -r '.version' "$ROOT/package.json")"
CARGO_VERSION="$(sed -n 's/^version = "\(.*\)"/\1/p' "$ROOT/src-tauri/Cargo.toml" | head -n1)"

if [ "$PKG_VERSION" != "$VERSION" ] || [ "$CARGO_VERSION" != "$VERSION" ]; then
  fail "Las versiones no coinciden: tauri.conf.json=$VERSION, package.json=$PKG_VERSION, Cargo.toml=$CARGO_VERSION. Sube las tres antes de publicar."
fi

TAG="v$VERSION"
echo "==> Version: $VERSION (tag $TAG)"

# 2. GitHub CLI ------------------------------------------------------------
gh auth status >/dev/null 2>&1 || fail "gh no esta autenticado. Ejecuta: gh auth login"

# 3. Compilar con la clave de actualización --------------------------------
if [ -z "${TAURI_SIGNING_PRIVATE_KEY:-}" ] && [ -f "$HOME/.tauri/aliceql-updater.key" ]; then
  export TAURI_SIGNING_PRIVATE_KEY="$HOME/.tauri/aliceql-updater.key"
fi

BUNDLE_DIR="$ROOT/src-tauri/target/release/bundle"
if [ "$DRY_RUN" -eq 0 ]; then
  [ -n "${TAURI_SIGNING_PRIVATE_KEY:-}" ] || fail "Falta TAURI_SIGNING_PRIVATE_KEY (clave privada de actualizacion)."
  echo "==> 1/4 Compilando (npm run tauri build)..."
  (cd "$ROOT" && npm run tauri build)
else
  echo "==> [DryRun] Se omitira la compilacion."
fi

# 4. Recoger instaladores y firmas -----------------------------------------
echo "==> 2/4 Recogiendo artefactos de bundle..."
[ -d "$BUNDLE_DIR" ] || fail "No existe $BUNDLE_DIR. Compila antes (o quita --dry-run)."

ASSETS=()
VERSION_ESCAPED="$(printf '%s' "$VERSION" | sed 's/[.[\*^$]/\\&/g')"
find_asset() {
  find "$BUNDLE_DIR" -type f -name "$1" -print 2>/dev/null \
    | grep -E "[-_]${VERSION_ESCAPED}[/_.-]" | sort | head -n1 || true
}

EXE="$(find_asset '*-setup.exe')"
MSI="$(find_asset '*.msi')"
APPIMAGE="$(find_asset '*.AppImage')"
DEB="$(find_asset '*.deb')"
RPM="$(find_asset '*.rpm')"

for f in "$EXE" "$MSI" "$APPIMAGE" "$DEB" "$RPM"; do
  if [ -n "$f" ]; then
    ASSETS+=("$f")
  fi
done
[ "${#ASSETS[@]}" -gt 0 ] || fail "No se encontraron instaladores en $BUNDLE_DIR."
printf '   - %s\n' "${ASSETS[@]}"

# 5. Generar latest.json ---------------------------------------------------
echo "==> 3/4 Generando latest.json..."
PUB_DATE="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
PLATFORMS_JSON="{"
FIRST=1

add_platform() {
  local key="$1" file="$2"
  [ -n "$file" ] || return 0
  if [ ! -f "$file.sig" ]; then
    echo "   AVISO: falta la firma $file.sig; se omite $key en latest.json." >&2
    return 0
  fi
  local sig url
  sig="$(tr -d '\r\n' < "$file.sig")"
  url="https://github.com/$REPO/releases/download/$TAG/$(basename "$file")"
  if [ "$FIRST" -eq 0 ]; then PLATFORMS_JSON="$PLATFORMS_JSON,"; fi
  PLATFORMS_JSON="$PLATFORMS_JSON\"$key\":{\"signature\":\"$sig\",\"url\":\"$url\"}"
  FIRST=0
  echo "   - $key -> $(basename "$file")"
}

case ",$PLATFORMS," in *,windows,*) add_platform "windows-x86_64" "$EXE" ;; esac
case ",$PLATFORMS," in *,linux,*)   add_platform "linux-x86_64" "$APPIMAGE" ;; esac

PLATFORMS_JSON="$PLATFORMS_JSON}"
[ "$FIRST" -eq 0 ] || fail "latest.json quedaria sin plataformas. Revisa firmas y --platforms."

NOTES_VALUE="${NOTES:-Versión $VERSION de AliceQL}"
LATEST_PATH="$ROOT/latest.json"
jq -n --arg version "$VERSION" --arg notes "$NOTES_VALUE" --arg pub_date "$PUB_DATE" \
      --argjson platforms "$PLATFORMS_JSON" \
      '{version:$version, notes:$notes, pub_date:$pub_date, platforms:$platforms}' \
  > "$LATEST_PATH"
echo "   -> $LATEST_PATH"

# 6. Crear/subir la release ------------------------------------------------
echo "==> 4/4 Publicando la release $TAG..."
SIGNATURES=()
for f in "$EXE" "$MSI" "$APPIMAGE" "$DEB" "$RPM"; do
  if [ -n "$f" ] && [ -f "$f.sig" ]; then
    SIGNATURES+=("$f.sig")
  fi
done
RELEASE_ASSETS=("${ASSETS[@]}" "${SIGNATURES[@]}" "$LATEST_PATH")

if [ "$DRY_RUN" -eq 1 ]; then
  echo "[DryRun] Se publicaria: gh release create $TAG con ${#RELEASE_ASSETS[@]} archivos."
  printf '   - %s\n' "${RELEASE_ASSETS[@]}"
  exit 0
fi

if gh release view "$TAG" --repo "$REPO" >/dev/null 2>&1; then
  if [ "$FORCE" -eq 0 ]; then
    fail "La release $TAG ya existe. Usa --force para sobrescribir sus assets."
  fi
  gh release upload "$TAG" --repo "$REPO" --clobber "${RELEASE_ASSETS[@]}"
else
  gh release create "$TAG" --repo "$REPO" --title "AliceQL $TAG" --notes "$NOTES_VALUE" "${RELEASE_ASSETS[@]}"
fi

# 7. Verificar el endpoint -------------------------------------------------
echo "==> Verificando latest.json publicado..."
PUBLISHED="$(curl -fsSL "https://github.com/$REPO/releases/latest/download/latest.json" | jq -r '.version' || true)"
if [ "$PUBLISHED" = "$VERSION" ]; then
  echo "OK: latest.json responde con la version $PUBLISHED."
else
  echo "AVISO: el endpoint devuelve '$PUBLISHED' (puede haber cache)." >&2
fi

echo ""
echo "Release $TAG publicada. Los instaladores ya no viven en el repo."
