# Plan 002: soporte para MySQL

Referencia: `spec.md` de esta carpeta.

## Resumen del cambio

Agregar MySQL como tercer motor, siguiendo el mismo patrón que PostgreSQL:
un servicio Rust nuevo, despacho por `db_type` en comandos y MCP, y
ramas MySQL en las utilidades del frontend que ya distinguen el motor.

## Decisión de librería Rust

Usar `sqlx` con la feature `mysql`, junto a la feature `postgres` que ya
existe en `src-tauri/Cargo.toml`.

Motivo: se reutiliza el manejo de pool, tipos y errores. No hace falta una
segunda librería de red. Hay que agregar los tipos que usa MySQL, por
ejemplo `bigdecimal` para `DECIMAL` y `time` para `TIME`. Si un tipo no
se puede mapear, se devuelve como cadena.

## Impacto por capa

### Rust (`src-tauri/`)

- Modelos: `src-tauri/src/models/connection.rs` — agregar variante
  `Mysql` a `DatabaseType`. Sin cambios en el resto de modelos.
- Servicios: crear `src-tauri/src/services/mysql.rs` con las mismas
  funciones que `postgres.rs`:
  - `test_connection`
  - `list_databases`
  - `get_schema`
  - `execute_query`
  - `get_routine_definition`
  - Una función interna para convertir cada valor de MySQL a JSON.
- Servicios: `src-tauri/src/services/mod.rs` — registrar `pub mod mysql;`.
- Comandos: `src-tauri/src/commands/database.rs` — agregar la rama
  `DatabaseType::Mysql` en los cinco comandos.
- MCP: `src-tauri/src/mcp/tools.rs` — agregar la rama MySQL en cada
  herramienta que hoy despacha por motor, para no romper el servidor MCP.
- Dependencias: `src-tauri/Cargo.toml` — feature `mysql` de `sqlx` y tipos
  necesarios. Este es el único cambio de dependencias de esta spec.
- Errores: reutilizar `String`. No crear un sistema de errores nuevo.

### Base de datos MySQL: cómo se lee el esquema

MySQL no tiene esquemas. Cada base es un `SchemaInfo`.

- Bases: `SHOW DATABASES`, luego filtrar en Rust las bases del sistema
  `information_schema`, `performance_schema` y `sys`.
- Tablas y vistas: `information_schema.TABLES` filtrando
  `TABLE_SCHEMA = DATABASE()`, con `TABLE_TYPE` para saber si es vista.
- Columnas: `information_schema.COLUMNS`. De ahí salen nombre, tipo,
  nulabilidad, valor por defecto y posición.
- Clave primaria: `information_schema.KEY_COLUMN_USAGE` o
  `information_schema.STATISTICS` con `INDEX_NAME = 'PRIMARY'`.
- Autonumérico: `COLUMN_EXTRA LIKE '%auto_increment%'` →
  `is_identity = true`.
- Generada: `COLUMN_EXTRA LIKE '%GENERATED%'` → `is_computed = true`.
- Claves foráneas: `information_schema.KEY_COLUMN_USAGE` unida a
  `information_schema.REFERENTIAL_CONSTRAINTS`.
- Rutinas: `information_schema.ROUTINES` con `ROUTINE_TYPE` en
  `PROCEDURE` o `FUNCTION`.
- Definición: `SHOW CREATE PROCEDURE \`nombre\`` o
  `SHOW CREATE FUNCTION \`nombre\``, según el tipo. Es bajo demanda.

Las consultas del esquema usan parámetros enlazados cuando reciben un
nombre. Nunca se concatenan nombres sin validar.

### Conexión y consultas

- Opciones de conexión desde `ConnectionConfig`: host, puerto, usuario,
  contraseña y base si no viene vacía.
- Pool pequeño, como en PostgreSQL: máximo 3 conexiones y espera de
  10 segundos.
- `ssl = true` activa TLS. `ssl = false` no cifra.
- `execute_query` intenta leer filas. Si la sentencia no devuelve filas,
  usa el conteo de filas afectadas del resultado.
- Varias sentencias en un solo texto: en esta versión se envía el texto
  tal cual al servidor. Si el servidor rechaza varias sentencias, el
  error se muestra al usuario. Partir sentencias queda fuera de alcance.

### Frontend: servicios y tipos

- Tipos: `src/types/database.ts` — agregar `'mysql'` a `DatabaseType`.
  Sin cambios en `ConnectionConfig`, `SchemaInfo` ni `QueryResult`.
- Plataforma: `src/services/platform/databaseService.ts` — sin cambios
  de interfaz. Solo sigue funcionando porque el tipo acepta `mysql`.

### Frontend: conexión

- Valores por defecto: agregar MySQL con puerto `3306`, usuario `root`
  y base `mysql` donde hoy se usa un mapa por motor. Archivos a revisar:
  `src/features/connection/pages/ConnectionFormView.tsx`,
  `src/features/connection/components/ConnectionModal.tsx` y
  `src/features/connection/components/NewConnectionDialog.tsx`.
- Selector de motor: agregar la opción MySQL en los tres formularios.
- Textos: agregar "MySQL" a los textos que hoy dicen "PostgreSQL o
  SQL Server". Archivos a revisar:
  `src/features/connection/pages/ConnectionHubView.tsx` y
  `src/features/mcp/components/McpSettingsDialog.tsx`.
- Entrada con cadena de conexión:
  `src/utils/connectionString.ts` — aceptar el esquema `mysql://`,
  puerto `3306` por defecto y `ssl` desde el parámetro de la URI.

### Frontend: utilidades por motor

Estas funciones ya reciben `DatabaseType`. Solo se agrega la rama MySQL:

- `src/utils/sql.ts`
  - Identificador entre comillas invertidas `` `nombre` ``.
  - Nombre calificado sin esquema: en MySQL basta `` `tabla` ``. Si el
    nombre trae `base.tabla`, se cita como `` `base`.`tabla` `` con
    backticks, sin inventar un esquema falso.
  - Consulta de filas con `LIMIT` y `OFFSET`, igual que PostgreSQL.
  - Conteo con `COUNT(*)`.
- `src/utils/tableEditing.ts`
  - Tipos enteros, decimales, fecha, hora, fecha-hora, binarios y
    `ENUM`/`SET` como texto.
  - Booleano solo para `TINYINT(1)`. El resto de enteros queda numérico.
  - Literales: booleano como `TRUE`/`FALSE`, binario como `0x…`.
- `src/utils/tableStructure.ts`
  - Renombrar con `RENAME COLUMN`.
  - Cambiar tipo y nulabilidad con un solo `MODIFY COLUMN`, porque MySQL
    no permite cambiarlos por separado como PostgreSQL.
  - Valor por defecto con `SET DEFAULT` y `DROP DEFAULT` en la misma
    sentencia `ALTER TABLE … ALTER COLUMN`.
  - Agregar columna con `ADD COLUMN`.
- `src/features/schema-diagram/components/SchemaCanvas.tsx` — tratar
  MySQL como PostgreSQL para el SQL de ejemplo, con `LIMIT`.

### Frontend: editor SQL

- `src/features/query-editor/sql/dialects.ts`
  - Nuevo dialecto `mysql` con identificador `aliceql-mysql`.
  - Palabras clave, funciones y tipos propios de MySQL: `AUTO_INCREMENT`,
    `ON DUPLICATE KEY UPDATE`, `INSERT IGNORE`, `SHOW`, `DESCRIBE`,
    `USE`, `NOW()`, `CURDATE()`, `GROUP_CONCAT`, `IFNULL`.
  - `resolveSqlDialect` debe resolver `MySQL` a `mysql`. Hoy cualquier
    texto que no sea SQL Server cae en PostgreSQL. Hay que acotar esa
    regla para que "MySQL" no quede como PostgreSQL.
- `src/features/query-editor/sql/sqlMonaco.ts` — registrar el dialecto
  nuevo. El tokenizador reutilizable ya cubre comillas invertidas como
  identificador citado, así que no debería necesitar un editor aparte.
- `src/features/query-editor/sql/schemaCatalog.ts` — agregar etiquetas
  de tipo para MySQL y aceptar tipos como `tinyint(1)`, `datetime`,
  `timestamp`, `enum(...)` y `set(...)`.
- `src/features/workspace/stores/useWorkspaceStore.ts` — la plantilla
  de consulta inicial para MySQL usa `LIMIT`, no la de SQL Server.

## Reutilización

- Se reutiliza el contrato completo: `ConnectionConfig`, `SchemaInfo`,
  `TableInfo`, `ColumnInfo`, `RoutineInfo`, `ForeignKeyInfo` y
  `QueryResult`. No se crea un modelo MySQL aparte.
- Se reutiliza `databaseService`. Ningún componente llama a `invoke`.
- Se reutiliza el patrón de `postgres.rs`: pool, lectura de esquema por
  consultas al catálogo y conversión de valores a JSON.
- Se reutiliza el editor Monaco y el catálogo de esquema ya existentes.

## Compatibilidad

- Conexiones guardadas: el campo `db_type` sigue siendo texto. Agregar
  `"mysql"` no rompe los valores `"postgres"` ni `"sqlserver"`.
- Datos guardados: sin migración. MySQL solo aparece como valor nuevo.
- Versiones anteriores: una build vieja que lea una conexión MySQL
  fallará al deserializar. Es aceptable, porque MySQL no existía antes.
- Pantallas que muestran el motor como texto: deben mostrar "MySQL"
  cuando el motor es MySQL. Hoy varios textos asumen que no es
  PostgreSQL, entonces es SQL Server. Hay que corregir esos casos.

## Orden de implementación

1. Rust: variante, dependencias y servicio. Verificar con `cargo check`.
2. Rust: comandos y MCP. Verificar con `cargo check`.
3. Frontend: tipo y utilidades. Verificar con `npm run build`.
4. Frontend: formularios y textos. Verificar con `npm run build`.
5. Frontend: editor y dialecto. Verificar con `npm run build`.
6. Prueba manual contra MySQL real y cierre de criterios.
