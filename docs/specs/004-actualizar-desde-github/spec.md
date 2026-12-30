# Spec 004: actualizar la app desde GitHub

## Estado

**Aprobada** (ampliada el 2026-12-29). Ampliación acordada con el
usuario:

- Los instaladores se publican en **GitHub Releases** mediante un
  script local (`scripts/publish-release.ps1` / `.sh` con GitHub
  CLI), no en la carpeta `installers/` del repo.
- La interfaz muestra un **icono de descarga en la barra superior**
  (AppHeader) cuando hay una versión nueva disponible.
- La auto-actualización cubre **Windows y Linux**
  (`windows-x86_64` y `linux-x86_64` con AppImage).

## Objetivo

Permitir que AliceQL avise cuando hay una versión nueva publicada
en GitHub y permita actualizarla desde la propia app, sin que el
usuario descargue el instalador a mano.

Hoy AliceQL va por la versión `0.1.7`. Ver `package.json` y
`src-tauri/tauri.conf.json`. No hay updater configurado.

## Aclaración importante sobre “cambios en la rama main”

Un commit nuevo en `main` no es, por sí solo, una actualización
instalable.

- La app instalada no puede compilar código nuevo desde GitHub.
- Solo puede instalar un instalador ya construido, firmado y
  publicado como release.
- Por eso esta spec trabaja con releases de GitHub, no con
  commits de `main`.

Para que un cambio de `main` llegue al usuario, el flujo es:

1. El cambio entra a `main`.
2. Se sube la versión en `package.json`, `src-tauri/Cargo.toml`
   y `src-tauri/tauri.conf.json`.
3. Se compila el instalador nuevo.
4. Se publica una release en GitHub con el instalador, su
   firma y el archivo `latest.json`.
5. La app consulta `latest.json` y compara versiones.

Si falta el paso 4, la app no detecta nada nuevo, aunque `main`
tenga commits recientes.

## Alcance

### Incluye

- Revisar al iniciar si hay una versión nueva en GitHub.
- Revisar de nuevo cuando el usuario pulsa un botón
  “Buscar actualizaciones”.
- Mostrar un aviso con la versión nueva disponible.
- **Icono de descarga en la barra superior (AppHeader) visible
  cuando hay actualización disponible; al pulsarlo se abre el
  diálogo de actualización.**
- Descargar e instalar la actualización desde la app.
- Reiniciar la app después de instalar, con confirmación del
  usuario.
- Mostrar el progreso de la descarga.
- Mostrar un error entendible si la revisión falla.
- **Script local `scripts/publish-release.ps1` (Windows) y
  `scripts/publish-release.sh` (Linux) que crea la release
  `vX.Y.Z` en GitHub con `gh` y sube los instaladores, sus
  firmas y `latest.json`.**
- **Soporte de dos plataformas en `latest.json`:
  `windows-x86_64` (setup.exe/MSI) y `linux-x86_64`
  (AppImage).**
- **Dejar de versionar binarios en el repo: `installers/` pasa
  a `.gitignore`; los instaladores viven solo en la release.**

### No incluye

- Actualizar desde commits de `main` sin publicar una release.
- Actualizaciones automáticas sin aviso al usuario.
- Actualizar el código fuente ni usar `git pull` en la máquina
  del usuario.
- **Publicación automática con CI (GitHub Actions). La
  publicación se ejecuta con el script desde la máquina del
  maintainer.**
- **Firmar el instalador con un certificado comercial de
  Windows.** Eso es “Code Signing”, un tema aparte ya anotado
  en `docs/build-instructions.md`.
- **Actualizar el runtime de usuario ni datos: el instalador
  reemplaza el programa, no las conexiones ni ajustes.**
- **Borrar del historial de Git los binarios ya subidos (solo
  se dejan de añadir nuevos).**

## Comportamiento

### Revisión al iniciar

1. El usuario abre AliceQL.
2. La app revisa si hay una versión nueva en GitHub.
3. Si no hay versión nueva, la app no muestra nada.
4. Si hay versión nueva, la app muestra un aviso discreto con
   la versión disponible.

### Revisión manual

1. El usuario pulsa “Buscar actualizaciones”.
2. El sistema muestra un estado de carga mientras revisa.
3. Si no hay versión nueva, el sistema muestra
   “Ya estás en la última versión”.
4. Si hay versión nueva, el sistema muestra el aviso de
   actualización.
5. Si la revisión falla, el sistema muestra el error sin
   cerrar la app.

### Aviso en la interfaz (icono de descarga)

1. Cuando la revisión encuentra una versión nueva, aparece un
   **icono de descarga** (lucide `Download`) en la barra
   superior, junto al botón MCP, con un punto de color que
   indica “hay algo nuevo”.
2. El icono solo aparece si hay actualización disponible; si no
   la hay, la barra superior se ve igual que hoy.
3. Al pasar el puntero muestra el tooltip
   “Nueva versión disponible: vX.Y.Z”.
4. Al pulsarlo se abre el **diálogo de actualización** con la
   versión nueva, las notas (`notes` de `latest.json`), los
   botones “Actualizar ahora” y “Más tarde”, y el progreso de
   la descarga.
5. Mientras se descarga, el icono muestra estado de progreso y
   no se pueden lanzar dos descargas a la vez.

### Descargar e instalar

1. El usuario acepta la actualización en el aviso.
2. El sistema descarga el instalador nuevo.
3. El sistema muestra el progreso de la descarga.
4. El sistema verifica la firma del instalador.
5. El sistema pide confirmación para reiniciar.
6. El sistema cierra, instala y vuelve a abrir la app en la
   versión nueva.

### Casos importantes

- Sin conexión: la revisión al iniciar falla en silencio y la
  app abre normal. La revisión manual muestra el error.
- Sin release publicada: la app trata la revisión como
  “sin novedades” y no muestra un error al iniciar.
- Instalador sin firma válida: la app no lo instala y muestra
  un error.
- Descarga interrumpida: la app conserva la versión actual y
  permite reintentar.

## Contrato

No se agregan comandos Tauri propios para la lógica de
actualización. Se usa el plugin oficial de actualización de
Tauri 2.

- Plugin Rust: `tauri-plugin-updater`.
- Plugin de proceso para reiniciar: `tauri-plugin-process`.
- Paquete frontend: `@tauri-apps/plugin-updater` y
  `@tauri-apps/plugin-process`.
- Consulta principal desde TypeScript: `check()` del plugin.
  Devuelve la actualización disponible o `null`.
- Descarga e instalación: `downloadAndInstall()` del objeto
  devuelto por `check()`.
- Reinicio: `re focused()` del plugin de proceso, tras instalar.

### Fuente de actualización en GitHub

La app consulta este endpoint único:

```text
https://github.com/leonardoburgosd/aliceql/releases/latest/download/latest.json
```

El repo remoto actual es
`https://github.com/leonardoburgosd/aliceql.git`.

### `latest.json`

Cada release publicada debe incluir un archivo `latest.json`
con esta forma mínima:

```json
{
  "version": "0.1.8",
  "notes": "Notas de la versión",
  "pub_date": "2026-12-13T00:00:00Z",
  "platforms": {
    "windows-x86_64": {
      "signature": "<firma del instalador>",
      "url": "https://github.com/leonardoburgosd/aliceql/releases/download/v0.1.8/AliceQL_0.1.8_x64-setup.exe"
    },
    "linux-x86_64": {
      "signature": "<firma del AppImage>",
      "url": "https://github.com/leonardoburgosd/aliceql/releases/download/v0.1.8/AliceQL_0.1.8_amd64.AppImage"
    }
  }
}
```

- `version` debe ser mayor que la versión instalada para que
  la app ofrezca la actualización.
- `url` apunta al instalador de la release.
- `signature` es la firma generada al compilar con la clave
  privada de actualización.
- Cada plataforma solo incluye `signature` y `url`; la app de
  un sistema solo lee su propia clave de `platforms`.
- En Windows el artefacto de actualización es el `setup.exe`
  (NSIS); en Linux es el AppImage. El MSI y los `.deb`/`.rpm`
  se suben a la release como descargas manuales, sin
  auto-actualización propia.

### Claves de firma

- La clave pública vive en `src-tauri/tauri.conf.json`, en
  `plugins.updater.pubkey`. Puede estar en el repo.
- La clave privada nunca vive en el repo. Vive solo en la
  máquina de quien compila las releases.
- Sin clave privada válida no se puede publicar una
  actualización que las apps ya instaladas acepten.

### Publicación de la release (script con GitHub CLI)

La publicación no es un flujo manual disperso: se ejecuta un
script local que deja todo el proceso en un solo comando.

- `scripts/publish-release.ps1` (Windows) y
  `scripts/publish-release.sh` (Linux) hacen, en orden:
  1. Leen la versión de `src-tauri/tauri.conf.json` y
     comprueban que `package.json` y `src-tauri/Cargo.toml`
     coinciden (si no, avisan y no continúan).
  2. Comprueban que `gh` está instalado y autenticado
     (`gh auth status`).
  3. Compilan la app con `npm run tauri build` usando la
     clave privada de actualización
     (`TAURI_SIGNING_PRIVATE_KEY`, o la ruta por defecto
     fuera del repo), lo que genera instaladores y archivos
     `.sig`.
  4. Recogen los artefactos de
     `src-tauri/target/release/bundle/` (setup.exe, MSI,
     AppImage, `.deb`, `.rpm`).
  5. Generan `latest.json` con `version`, `notes`,
     `pub_date` y las plataformas `windows-x86_64` y
     `linux-x86_64` (con `signature` leída del `.sig`
     correspondiente y `url` de la release).
  6. Crean la release `vX.Y.Z` con
     `gh release create vX.Y.Z` y suben instaladores,
     firmas y `latest.json`.
  7. Verifican que
     `releases/latest/download/latest.json` responde 200 y
     con la versión nueva.
- El script **no** hace `git push` ni sube binarios al repo.
- Si la release `vX.Y.Z` ya existe, el script avisa y no la
  sobrescribe sin `--force`.
- La carpeta `installers/` deja de versionarse: sus archivos
  quedan ignorados en `.gitignore` (los ya subidos se
  conservan en el historial, no se reescribe).

## Criterios de aceptación

- [ ] Dada una release publicada con `latest.json` y versión
  mayor, cuando abro la app, entonces veo un aviso con la
  versión nueva.
- [ ] Dada la misma versión instalada, cuando pulso
  “Buscar actualizaciones”, entonces veo
  “Ya estás en la última versión”.
- [ ] Dado un error de red, cuando reviso manualmente,
  entonces veo un error entendible y la app sigue abierta.
- [ ] Dada una actualización disponible, cuando acepto,
  entonces veo el progreso de descarga.
- [ ] Dado un instalador con firma inválida, cuando intento
  instalar, entonces la app no lo instala y muestra un error.
- [ ] Dada una actualización instalada, cuando reinicio,
  entonces la app abre en la versión nueva.
- [ ] Dado un commit nuevo en `main` sin release publicada,
  cuando reviso actualizaciones, entonces la app no ofrece
  nada nuevo.
- [ ] Dada una actualización disponible, entonces el icono de
  descarga aparece en la barra superior (junto a MCP) con
  tooltip “Nueva versión disponible: vX.Y.Z”; si no la hay,
  el icono no aparece.
- [ ] Dado el icono de descarga visible, cuando lo pulso,
  entonces se abre el diálogo de actualización con versión,
  notas y botones “Actualizar ahora” y “Más tarde”.
- [ ] Dado `scripts/publish-release.ps1` (o `.sh`) en una
  máquina con `gh` autenticado y los tres archivos de
  versión coincidentes, cuando se ejecuta, entonces se crea
  la release `vX.Y.Z` con instaladores, firmas y
  `latest.json` de `windows-x86_64` y `linux-x86_64`.
- [ ] Dadas versiones desalineadas entre `package.json`,
  `Cargo.toml` y `tauri.conf.json`, cuando se ejecuta el
  script, entonces avisa y no publica nada.
- [ ] Dado que la release `vX.Y.Z` ya existe, cuando se
  ejecuta el script sin `--force`, entonces avisa y no la
  sobrescribe.
- [ ] Dada la carpeta `installers/`, cuando compilo una
  versión nueva, entonces `git status` no propone versionar
  los binarios nuevos (quedan ignorados).
- [ ] Dada una release publicada para Windows y Linux,
  cuando la app corre en cada sistema, entonces solo descarga
  el artefacto de su propia plataforma.

## Riesgos y preguntas abiertas

- Hoy no hay ninguna release publicada en GitHub. La API
  devuelve 404 para `releases/latest` y para `latest.json`.
  Sin la primera release, esta función no tiene nada que
  detectar.
- La **clave privada** de firma vive fuera del repo, en la
  máquina de quien compila: `C:\Users\Leo\.tauri\aliceql-updater.key`
  en Windows o `~/.tauri/aliceql-updater.key` en Linux
  (variable `TAURI_SIGNING_PRIVATE_KEY` o esa ruta por
  defecto que usa el script). También queda anotada en
  `docs/decisions/README.md` (ADR-006). Si se pierde, las apps
  ya instaladas no podrán recibir más actualizaciones.
- La rutina de release queda automatizada en
  `scripts/publish-release.*`: subir versión en los tres
  archivos, ejecutar el script, y comprobar el endpoint.
- **Linux**: hoy los instaladores de Linux de la 0.1.7
  existen como archivos sueltos en `installers/`, pero esta
  spec asume que el build de Linux se hace en una máquina
  Linux (el AppImage no se genera en Windows). La primera
  release con `linux-x86_64` requiere ejecutar el script
  `.sh` en Linux; hasta entonces, `latest.json` puede
  publicarse solo con `windows-x86_64` y añadir Linux cuando
  exista el build (el script lo permite con
  `--platforms windows`).
- `installers/` deja de versionarse: si alguien necesita un
  instalador antiguo, debe buscarlo en la release
  correspondiente, no en el repo.
