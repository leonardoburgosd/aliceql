# Tasks 003: soporte para Oracle Database

Referencia: `spec.md` y `plan.md` de esta carpeta.

Regla: termina y verifica una tarea antes de empezar la siguiente.

## Decisión previa

- [ ] T0. Elegir el driver Rust: `oracledb` (puro, beta) o `oracle`
  (OCI, necesita Instant Client). Anotar la elección en esta spec y,
  si se aprueba, crear el ADR en `docs/decisions/`.
  Verificar: decisión escrita en `spec.md`, sección de riesgos.

## Rust

- [ ] T1. Agregar `Oracle` a `DatabaseType` en Rust y `'oracle'` en
  TypeScript.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml` y
  `npm run build`.
- [ ] T2. Agregar el crate elegido en `src-tauri/Cargo.toml`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T3. Crear `src-tauri/src/services/oracle.rs` con cadena de
  conexión desde `ConnectionConfig` y `test_connection`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T4. Implementar `list_databases` como lista de esquemas
  visibles, sin esquemas internos del sistema.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T5. Implementar `get_schema`: esquemas, tablas, vistas,
  columnas, claves primarias, identidad, generadas y claves
  foráneas desde el catálogo `ALL_*`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T6. Implementar `execute_query` con conversión de tipos a
  JSON: `NUMBER` con escala como cadena, fechas como cadena y
  binarios en hexadecimal.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T7. Implementar `get_routine_definition` con
  `DBMS_METADATA.GET_DDL` o `ALL_SOURCE` bajo demanda.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T8. Registrar el módulo y agregar la rama Oracle en los cinco
  comandos de `src-tauri/src/commands/database.rs`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T9. Agregar la rama Oracle en `src-tauri/src/mcp/tools.rs`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.

## Frontend: utilidades

- [ ] T10. `src/utils/sql.ts`: comillas dobles, paginación con
  `FETCH NEXT` y `COUNT(*)`. Corregir `buildFieldsSql` para Oracle.
  Verificar: `npm run build`.
- [ ] T11. `src/utils/tableEditing.ts`: tipos Oracle, `NUMBER(1)`
  como número y literales correctos.
  Verificar: `npm run build`.
- [ ] T12. `src/utils/tableStructure.ts`: `RENAME COLUMN`, `MODIFY`,
  `ADD` con paréntesis de Oracle.
  Verificar: `npm run build`.
- [ ] T13. `src/utils/connectionString.ts`: esquema `oracle://`,
  puerto `1521` y servicio o SID desde el path.
  Verificar: `npm run build`.

## Frontend: conexión y textos

- [ ] T14. Valores por defecto Oracle en el mapa por motor y en los
  tres formularios de conexión.
  Verificar: `npm run build`.
- [ ] T15. Opción Oracle en el selector de motor, con etiqueta
  "Servicio o SID" en el campo de base para Oracle.
  Verificar: `npm run build`.
- [ ] T16. Textos "Oracle" en `ConnectionHubView` y
  `McpSettingsDialog`, y etiquetas correctas cuando el motor no es
  PostgreSQL ni SQL Server.
  Verificar: `npm run build`.

## Frontend: editor SQL

- [ ] T17. Dialecto `oracle` en `dialects.ts` y resolución de
  "Oracle" en `resolveSqlDialect`.
  Verificar: `npm run build`.
- [ ] T18. Registrar el dialecto en `sqlMonaco.ts` y etiquetas en
  `schemaCatalog.ts`.
  Verificar: `npm run build`.
- [ ] T19. Plantilla de consulta inicial para Oracle en
  `useWorkspaceStore.ts`.
  Verificar: `npm run build`.

## Validación manual

- [ ] T20. Probar los criterios de aceptación de `spec.md` contra un
  servidor Oracle real: conexión por servicio y por SID, esquemas,
  `SELECT`, escritura, definición de rutina e importador de cadena.
- [ ] T21. Probar que una conexión PostgreSQL, una SQL Server y una
  MySQL guardadas siguen funcionando.
- [ ] T22. Cerrar la spec: marcar esta lista y crear el ADR de la
  decisión de driver en `docs/decisions/`.
