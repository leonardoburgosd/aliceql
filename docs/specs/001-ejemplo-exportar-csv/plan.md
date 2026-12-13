# Plan 001: exportar resultados a CSV

Referencia: `spec.md` de esta carpeta.

## Resumen del cambio

Agregar un comando Rust para escribir CSV y un botón en el visor de datos.

## Impacto por capa

### Rust (`src-tauri/`)

- Modelos: sin cambios.
- Comandos: `src-tauri/src/commands/query.rs` — agregar `export_query_result_csv`.
- Servicios: sin cambios.
- Errores: `src-tauri/src/errors/app_error.rs` — reutilizar error existente.

### Frontend: servicios y tipos

- Tipos: sin cambios.
- Plataforma: `src/services/platform/databaseService.ts` — agregar `exportToCsv`.

### Frontend: funcionalidad

- Feature: `src/features/data-viewer/`
- Store u hook: sin cambios.
- Componentes: `src/features/data-viewer/components/ExportMenu.tsx` — agregar botón CSV.

## Reutilización

- El diálogo de guardar archivo ya se usa en otros lugares.
- Nada nuevo que duplique lo que ya existe.

## Compatibilidad

- Datos guardados: sin impacto.
- Versiones anteriores: sin impacto.
