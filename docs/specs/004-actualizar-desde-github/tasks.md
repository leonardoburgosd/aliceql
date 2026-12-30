# Tasks 004: actualizar la app desde GitHub

Referencia: `spec.md` y `plan.md` de esta carpeta.

Regla: termina y verifica una tarea antes de empezar la
siguiente.

## Preparación

- [x] T0. Generar el par de claves de actualización con la
  CLI de Tauri. Guardar la clave privada fuera del repo y
  anotar dónde queda guardada en `spec.md`, sección de
  riesgos.
  Verificar: clave pública lista para pegar en
  `tauri.conf.json`, sin clave privada en el repo.

## Rust

- [x] T1. Agregar `tauri-plugin-updater` y
  `tauri-plugin-process` en `src-tauri/Cargo.toml`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [x] T2. Registrar ambos plugins en `src-tauri/src/lib.rs`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [x] T3. Configurar `bundle.createUpdaterArtifacts`,
  `plugins.updater.active`, `endpoints` con GitHub y
  `pubkey` en `src-tauri/tauri.conf.json`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [x] T4. Agregar los permisos del updater y de proceso en
  `src-tauri/capabilities/default.json`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.

## Frontend: servicio y hook

- [x] T5. Agregar `@tauri-apps/plugin-updater` y
  `@tauri-apps/plugin-process` en `package.json`.
  Verificar: `npm run build`.
- [x] T6. Crear `src/services/platform/updaterService.ts`
  con `checkForUpdate`, `downloadAndInstall` y
  `restartApp`.
  Verificar: `npm run build`.
- [x] T7. Crear el hook de revisión al iniciar, con estados
  de carga, error y actualización disponible.
  Verificar: `npm run build`.

## Frontend: interfaz

- [x] T8. Aviso discreto de “versión nueva disponible” al
  iniciar, sin bloquear el trabajo.
  Verificar: `npm run build`.
- [x] T9. Diálogo de actualización con progreso de descarga
  y confirmación de reinicio.
  Verificar: `npm run build`.
- [x] T10. Botón “Buscar actualizaciones” con resultado
  manual: nueva versión, última versión o error.
  Verificar: `npm run build`.

## Publicación y validación

- [x] T11. Publicar una release de prueba en GitHub con
  instalador, firma y `latest.json` para
  `windows-x86_64`.
  Verificar: el endpoint de `latest.json` responde 200 con
  la versión nueva.
- [ ] T12. Probar los criterios de aceptación de `spec.md`
  contra una instalación previa sin updater: aviso,
  descarga, firma, instalación y reinicio en la versión
  nueva.
- [ ] T13. Probar sin red y sin release: la revisión al
  iniciar no muestra error, y la manual sí lo muestra.
- [x] T14. Documentar la rutina de release en
  `docs/decisions/` como ADR, con dónde vive la clave
  privada y cómo se genera `latest.json`.

## Ampliación 2026-12-29 (aprobada por el usuario)

- [x] T15. Crear `src/stores/useUpdateStore.ts` (estado
  global: status, update, progress, error, acciones) y
  `src/components/layout/UpdateIcon.tsx` con icono lucide
  `Download`, punto de color y tooltip “Nueva versión
  disponible: vX.Y.Z”; montarlo en `AppHeader.tsx` junto al
  botón MCP, visible solo cuando hay actualización, y que al
  pulsarlo abra el diálogo de actualización.
  Verificar: `npm run build`.
- [x] T16. Crear `scripts/publish-release.ps1` con
  `--dry-run`: valida versión igual en los tres archivos,
  `gh auth status`, compila con `npm run tauri build` y la
  clave privada, recoge artefactos y `.sig`, genera
  `latest.json` (`windows-x86_64` + `linux-x86_64` si hay
  AppImage), crea la release `vX.Y.Z` con `gh release create`
  y verifica el endpoint. Aviso y parada si la release ya
  existe sin `--force`.
  Verificar: `powershell -File scripts/publish-release.ps1
  -DryRun` termina bien en la máquina de desarrollo.
- [x] T17. Crear `scripts/publish-release.sh` equivalente
  para Linux (misma lógica, LF, sin BOM).
  Verificar: `bash scripts/publish-release.sh --dry-run`
  (o revisión estática si no hay entorno Linux).
- [x] T18. Actualizar `.gitignore`: quitar las excepciones
  `!installers/*.exe|msi|deb|AppImage|rpm` e ignorar
  `installers/` para que los binarios no se versionen más.
  Verificar: `git status` no propone `installers/` tras
  compilar.
- [x] T19. Escribir el ADR en `docs/decisions/` con la
  rutina de release, la ubicación de la clave privada y el
  cambio de `installers/` (repo) a GitHub Releases.
  Verificar: el ADR está enlazado desde
  `docs/decisions/README.md` si ese índice existe.
- [x] T20. Actualizar `README.md` (si menciona
  `installers/` como descarga directa) para apuntar a
  GitHub Releases. Verificar: revisión de enlaces.
