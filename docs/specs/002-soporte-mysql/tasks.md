# Tasks 002: soporte para MySQL

Referencia: `spec.md` y `plan.md` de esta carpeta.

Regla: termina y verifica una tarea antes de empezar la siguiente.

## Rust

- [ ] T1. Agregar `Mysql` a `DatabaseType` en Rust y `'mysql'` en
  TypeScript.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml` y
  `npm run build`.
- [ ] T2. Agregar la feature `mysql` de `sqlx` y los tipos necesarios en
  `src-tauri/Cargo.toml`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T3. Crear `src-tauri/src/services/mysql.rs` con opciones de
  conexión, pool y `test_connection`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T4. Implementar `list_databases` en MySQL.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T5. Implementar `get_schema`: bases, tablas, vistas, columnas,
  claves primarias, autonuméricos, generadas y claves foráneas.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T6. Implementar `execute_query` con conversión de tipos a JSON,
  `DECIMAL` como cadena y filas afectadas.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T7. Implementar `get_routine_definition` con `SHOW CREATE`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T8. Registrar el módulo y agregar la rama MySQL en los cinco
  comandos de `src-tauri/src/commands/database.rs`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.
- [ ] T9. Agregar la rama MySQL en `src-tauri/src/mcp/tools.rs`.
  Verificar: `cargo check --manifest-path src-tauri/Cargo.toml`.

## Frontend: utilidades

- [ ] T10. `src/utils/sql.ts`: backticks, `LIMIT`/`OFFSET` y `COUNT(*)`.
  Verificar: `npm run build`.
- [ ] T11. `src/utils/tableEditing.ts`: tipos MySQL, `TINYINT(1)` como
  booleano y literales correctos.
  Verificar: `npm run build`.
- [ ] T12. `src/utils/tableStructure.ts`: `RENAME COLUMN`, `MODIFY COLUMN`
  y `ADD COLUMN`.
  Verificar: `npm run build`.
- [ ] T13. `src/utils/connectionString.ts`: esquema `mysql://` y puerto
  `3306`.
  Verificar: `npm run build`.

## Frontend: conexión y textos

- [ ] T14. Valores por defecto MySQL en el mapa por motor y en los tres
  formularios de conexión.
  Verificar: `npm run build`.
- [ ] T15. Opción MySQL en el selector de motor de `ConnectionFormView`,
  `ConnectionModal` y `NewConnectionDialog`.
  Verificar: `npm run build`.
- [ ] T16. Textos "MySQL" en `ConnectionHubView` y `McpSettingsDialog`,
  y etiquetas correctas cuando el motor no es PostgreSQL ni SQL Server.
  Verificar: `npm run build`.

## Frontend: editor SQL

- [ ] T17. Dialecto `mysql` en `dialects.ts` y resolución de "MySQL" en
  `resolveSqlDialect`.
  Verificar: `npm run build`.
- [ ] T18. Registrar el dialecto en `sqlMonaco.ts` y etiquetas en
  `schemaCatalog.ts`.
  Verificar: `npm run build`.
- [ ] T19. Plantilla de consulta inicial para MySQL en
  `useWorkspaceStore.ts`.
  Verificar: `npm run build`.

## Validación manual

- [ ] T20. Probar los criterios de aceptación de `spec.md` contra un
  servidor MySQL 8 real: conexión, bases, esquema, `SELECT`, escritura,
  definición de rutina e importador de cadena.
- [ ] T21. Probar que una conexión PostgreSQL y una SQL Server guardadas
  siguen funcionando.
- [ ] T22. Cerrar la spec: marcar esta lista y, si la decisión de usar
  `sqlx` se mantiene, agregar un ADR breve en `docs/decisions/`.
