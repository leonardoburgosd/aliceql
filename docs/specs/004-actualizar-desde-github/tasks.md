# Tasks 004: actualizar la app desde GitHub

Referencia: `spec.md` y `plan.md` de esta carpeta.

Regla: termina y verifica una tarea antes de empezar la
siguiente.

## Preparación

- [ ] T0. Generar el par de claves de actualización con la
  CLI de Tauri. Guardar la clave privada fuera del repo y
  anotar dónde queda guardada en `spec.md`, sección de
  riesgos.
  Verificar: clave pública lista para pegar en
  `tauri.conf.json`, sin clave privada en el repo.

## Rust

- [ ] T1. Agregar `tauri-plugin-updater` y
  `tauri-plugin-process` en `src-tauri/Cargo.toml`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T2. Registrar ambos plugins en `src-tauri/src/lib.rs`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T3. Configurar `bundle.createUpdaterArtifacts`,
  `plugins.updater.active`, `endpoints` con GitHub y
  `pubkey` en `src-tauri/tauri.conf.json`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T4. Agregar los permisos del updater y de proceso en
  `src-tauri/capabilities/default.json`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.

## Frontend: servicio y hook

- [ ] T5. Agregar `@tauri-apps/plugin-updater` y
  `@tauri-apps/plugin-process` en `package.json`.
  Verificar: `npm run build`.
- [ ] T6. Crear `src/services/platform/updaterService.ts`
  con `checkForUpdate`, `downloadAndInstall` y
  `restartApp`.
  Verificar: `npm run build`.
- [ ] T7. Crear el hook de revisión al iniciar, con estados
  de carga, error y actualización disponible.
  Verificar: `npm run build`.

## Frontend: interfaz

- [ ] T8. Aviso discreto de “versión nueva disponible” al
  iniciar, sin bloquear el trabajo.
  Verificar: `npm run build`.
- [ ] T9. Diálogo de actualización con progreso de descarga
  y confirmación de reinicio.
  Verificar: `npm run build`.
- [ ] T10. Botón “Buscar actualizaciones” con resultado
  manual: nueva versión, última versión o error.
  Verificar: `npm run build`.

## Publicación y validación

- [ ] T11. Publicar una release de prueba en GitHub con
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
- [ ] T14. Documentar la rutina de release en
  `docs/decisions/` como ADR, con dónde vive la clave
  privada y cómo se genera `latest.json`.
