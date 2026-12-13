# Tasks 005: reporte de fallos hacia GitHub

Referencia: `spec.md` y `plan.md` de esta carpeta.

Regla: termina y verifica una tarea antes de empezar la
siguiente.

## Rust

- [ ] T1. Crear `src-tauri/src/models/crash_report.rs` con la
  estructura del reporte y exportar en `models/mod.rs`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T2. Crear `src-tauri/src/services/crash_report.rs` para
  guardar, leer y borrar el archivo JSON en la carpeta de
  datos de la app.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T3. Crear `src-tauri/src/commands/crash_report.rs` con
  `save_crash_report`, `load_crash_report` y
  `clear_crash_report`. Registrar en `commands/mod.rs` y en
  `lib.rs`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T4. Registrar el hook de pánico en `src-tauri/src/lib.rs`
  que guarde un JSON mínimo antes del cierre.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.

## Frontend: captura y estado

- [ ] T5. Crear `src/types/crashReport.ts` con la interfaz
  `CrashReport`.
  Verificar: `npm run build`.
- [ ] T6. Crear `src/services/platform/crashReportService.ts`
  con `save`, `load`, `clear` y `buildIssueUrl`.
  Verificar: `npm run build`.
- [ ] T7. Extender `useAppStore` con el estado del reporte de
  fallo y las acciones para abrir, cerrar y descartar.
  Verificar: `npm run build`.
- [ ] T8. Registrar `window.onerror` y `unhandledrejection`
  en `src/main.tsx` con protección contra bucles.
  Verificar: `npm run build`.

## Frontend: interfaz

- [ ] T9. Crear `src/features/reporting/components/CrashReportDialog.tsx`
  con resumen, detalle, campo "¿Qué estabas haciendo?",
  "Copiar detalles", "Abrir en GitHub" y "Descartar".
  Verificar: `npm run build`.
- [ ] T10. Montar el diálogo en `src/app/App.tsx` y cargar el
  reporte pendiente al iniciar.
  Verificar: `npm run build`.

## Validación manual

- [ ] T11. Forzar un error en el frontend y confirmar que el
  modal aparece, el texto se copia y el navegador abre GitHub
  con el issue prellenado.
- [ ] T12. Confirmar que contraseñas y API keys no aparecen en
  el reporte (si se incluyen valores sensibles, se reemplazan
  por `[oculto]`).
- [ ] T13. Confirmar que un reporte largo se recorta en la URL
  y el detalle completo está en el portapapeles.
- [ ] T14. Si se implementa el hook de pánico, verificar que un
  pánico al iniciar muestra el modal después de reiniciar.