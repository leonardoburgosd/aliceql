# Plan 005: reporte de fallos hacia GitHub

Referencia: `spec.md` de esta carpeta.

## Resumen del cambio

Capturar errores del frontend y pánicos de Rust en un archivo
local JSON, mostrar un modal con el detalle y un campo para la
nota del usuario, y abrir un issue de GitHub con el texto
prellenado usando el plugin `opener` ya instalado.

No se crea un servidor ni se usa ningún token. El envío lo hace
el usuario desde el navegador.

## Decisión técnica

- Frontend: registrar `window.onerror` y
  `window.addEventListener('unhandledrejection')` en
  `src/main.tsx` antes de renderizar. Ambos generan un objeto
  de reporte y llaman al servicio de plataforma.
- Rust: registrar un hook de pánico en `src-tauri/src/lib.rs`
  con `std::panic::set_hook` que escriba el último reporte
  como archivo JSON en la carpeta de datos de la app, usando
  `app.path().app_data_dir()` o una ruta equivalente.
- Estado global: agregar en `useAppStore` un campo
  `crashReport` y acciones para abrir/cerrar el modal. El
  modal se monta en `App.tsx`.
- Servicio de plataforma: crear
  `src/services/platform/crashReportService.ts` que envuelva
  los comandos Tauri `save_crash_report`, `load_crash_report`
  y `clear_crash_report`.
- URL de GitHub: construirla en el frontend con un helper
  que use `encodeURIComponent` para `title` y `body`.
- Apertura del navegador: usar `openUrl` de
  `@tauri-apps/plugin-opener` (ya disponible), o el botón
  `<a>` con `target="_blank"` no funciona bien en Tauri, así
  que se llama al comando `opener`.

## Impacto por capa

### Rust (`src-tauri/`)

- Modelos: crear `src-tauri/src/models/crash_report.rs` con
  la estructura del reporte (`createdAt`, `source`, `summary`,
  `details`, `context`, etc.). Exportar en `src-tauri/src/models/mod.rs`.
- Servicios: crear `src-tauri/src/services/crash_report.rs`
  con lectura y escritura del archivo JSON en la carpeta de
  datos.
- Comandos: crear `src-tauri/src/commands/crash_report.rs`
  con `save_crash_report`, `load_crash_report`,
  `clear_crash_report`.
- Registro: exportar el módulo en `src-tauri/src/commands/mod.rs`
  e invocarlos en `src-tauri/src/lib.rs` con
  `tauri::generate_handler!`.
- Hook de pánico: en `src-tauri/src/lib.rs`, dentro de `run()`,
  registrar `std::panic::set_hook` que escriba el archivo
  antes del cierre. El hook debe ser simple: solo escribir
  un JSON mínimo con el mensaje del pánico.
- Errores: no se necesita un tipo nuevo. Los errores vuelven
  como `String`, igual que los demás comandos.

### Frontend: servicios y tipos

- Tipos: crear `src/types/crashReport.ts` con la interfaz
  `CrashReport`.
- Plataforma: crear `src/services/platform/crashReportService.ts`
  con `save`, `load`, `clear` y un helper `buildIssueUrl`.
- Estado: extender `src/stores/useAppStore.ts` con
  `crashReport: CrashReport | null`, `setCrashReport(report)`,
  `clearCrashReport()` y una bandera `isCrashReportOpen`.

### Frontend: captura de errores

- `src/main.tsx`:
  - Antes de `ReactDOM.createRoot`, registrar
    `window.addEventListener('error', handler)`.
  - Registrar
    `window.addEventListener('unhandledrejection', handler)`.
  - Ambos handlers llaman a `crashReportService.save` y
    actualizan el store con `setCrashReport`. Evitar bucles:
    si el fallo viene del propio reporter, no volver a
    capturarlo.
- `src/app/App.tsx`:
  - Al iniciar, llamar a `crashReportService.load`. Si hay
    reporte, ponerlo en el store y abrir el modal.
  - Montar el modal de reporte globalmente.

### Frontend: interfaz

- Feature: crear `src/features/reporting/` con:
  - `components/CrashReportDialog.tsx` — modal con resumen,
    detalle, campo "¿Qué estabas haciendo?", botones
    "Copiar detalles", "Abrir en GitHub", "Cerrar".
  - `index.ts` — exportar el componente.
- Reutilización: usar `Modal`, `Button` y `ErrorBanner` de
  `src/components/ui/` y `src/components/feedback/`.
- Apertura de URL: usar `@tauri-apps/plugin-opener`,
  `openUrl('https://github.com/...')`. Ya está instalado.

### Limpieza del reporte

- Al pulsar "Cerrar", el modal se oculta pero el archivo
  sigue guardado hasta que el usuario elija "Descartar" o
  envíe el issue. Esa decisión debe estar en la spec, pero
  el plan propone: botón "Cerrar" oculta; botón
  "Descartar reporte" borra el archivo y cierra.
- Al abrir el navegador, el archivo no se borra
  automáticamente. El usuario decide cuándo descartarlo.

## Reutilización

- Se reutiliza `Modal`, `Button`, `ErrorBanner`.
- Se reutiliza el patrón de servicios de plataforma
  (`mcpService`, `databaseService`).
- Se reutiliza `@tauri-apps/plugin-opener` ya configurado.
- No se crea una ventana nueva de Tauri. El reporte es un
  modal dentro de la app.

## Compatibilidad

- Reportes de versión vieja: el campo `appVersion` cambia
  al actualizar. No hay migración del archivo JSON.
- Datos guardados: el archivo vive en la carpeta de datos
  de la app. Se borra manualmente o al descartar.
- Sin impacto en conexiones, ajustes ni base de datos.
- Si el plugin `opener` falla, el usuario puede copiar el
  detalle y pegarlo a mano en GitHub.

## Orden de implementación

1. Rust: modelo, servicio de archivo y comandos. Verificar
   con `cargo check`.
2. Rust: hook de pánico en `lib.rs`. Verificar con
   `cargo check`.
3. Frontend: tipo y servicio de plataforma. Verificar con
   `npm run build`.
4. Frontend: store y captura global en `main.tsx`. Verificar
   con `npm run build`.
5. Frontend: modal y botones. Verificar con `npm run build`.
6. Prueba manual: forzar un error en el frontend y verificar
   que se abre el modal, se copia y se abre GitHub.
