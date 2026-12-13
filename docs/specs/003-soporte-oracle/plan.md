# Plan 003: soporte para Oracle Database

Referencia: `spec.md` de esta carpeta.

## Resumen del cambio

Agregar Oracle como motor nuevo, siguiendo el mismo patrón que
PostgreSQL: un servicio Rust nuevo, despacho por `db_type` en
comandos y MCP, y ramas Oracle en las utilidades del frontend que
ya distinguen el motor.

La diferencia con MySQL (spec 002) es el driver. `sqlx` no soporta
Oracle, así que este plan necesita una librería distinta.

## Decisión de librería Rust

Opción propuesta: crate `oracledb` de Oracle.

- Driver puro en Rust. No necesita Instant Client ni librerías
  nativas en build ni en tiempo de ejecución.
- Se conecta por el protocolo Oracle Net.
- Declara soporte para Oracle Database 12, 18, 19, 21 y 26.
- Hoy está en beta, con cambios de API posibles entre versiones.

Alternativa: crate `oracle` (`rust-oracle`), basado en OCI.

- API más madura, pero necesita Instant Client Basic y SDK en la
  máquina de desarrollo y en la del usuario.
- Si se elige esta opción, se deben agregar tareas de empaquetado
  del Instant Client en el instalador. Eso queda fuera de esta spec
  hasta que se apruebe la opción.

En ambos casos no se usa `sqlx` para Oracle. El servicio nuevo
habla directo con el driver elegido.

## Impacto por capa

### Rust (`src-tauri/`)

- Modelos: `src-tauri/src/models/connection.rs` — agregar variante
  `Oracle` a `DatabaseType`. Sin cambios en el resto de modelos.
- Servicios: crear `src-tauri/src/services/oracle.rs` con las
  mismas funciones que `postgres.rs`:
  - `test_connection`
  - `list_databases` (devuelve esquemas visibles)
  - `get_schema`
  - `execute_query`
  - `get_routine_definition`
  - Una función interna para convertir cada valor de Oracle a JSON.
- Servicios: `src-tauri/src/services/mod.rs` — registrar
  `pub mod oracle;`.
- Comandos: `src-tauri/src/commands/database.rs` — agregar la rama
  `DatabaseType::Oracle` en los cinco comandos.
- MCP: `src-tauri/src/mcp/tools.rs` — agregar la rama Oracle en cada
  herramienta que hoy despacha por motor.
- Dependencias: `src-tauri/Cargo.toml` — agregar el crate elegido.
  Es el único cambio de dependencias de esta spec.
- Errores: reutilizar `String`. No crear un sistema de errores
  nuevo.

### Base de datos Oracle: cómo se lee el esquema

Oracle sí tiene esquemas (usuarios). Cada esquema es un
`SchemaInfo`.

- Esquemas visibles: `ALL_USERS` o `USER_SCHEMAS`, excluyendo los
  esquemas internos del sistema.
- Tablas y vistas: `ALL_TABLES` y `ALL_VIEWS`, con el esquema como
  filtro.
- Columnas: `ALL_TAB_COLUMNS`. De ahí salen nombre, tipo completo
  (con precisión y escala en `DATA_TYPE`, `DATA_PRECISION` y
  `DATA_SCALE`), nulabilidad, valor por defecto y posición.
- Clave primaria: `ALL_CONSTRAINTS` unida a `ALL_CONS_COLUMNS` con
  `CONSTRAINT_TYPE = 'P'`.
- Identidad: `IDENTITY_COLUMN = 'YES'` en `ALL_TAB_COLUMNS` →
  `is_identity = true`.
- Generada: `GENERATED = 'ALWAYS'` o una expresión presente →
  `is_computed = true`.
- Claves foráneas: `ALL_CONSTRAINTS` con `CONSTRAINT_TYPE = 'R'`,
  unida a `ALL_CONS_COLUMNS` y a `ALL_CONSTRAINTS` referenciada.
- Rutinas: `ALL_PROCEDURES` y `ALL_OBJECTS` filtrando
  `OBJECT_TYPE IN ('PROCEDURE', 'FUNCTION', 'PACKAGE')`.
- Definición: `DBMS_METADATA.GET_DDL` bajo demanda, o `ALL_SOURCE`
  concatenado por línea para procedimientos y funciones.

Todas las consultas del esquema usan parámetros enlazados cuando
reciben un nombre. Nunca se concatenan nombres sin validar.

### Conexión y consultas

- Cadena de conexión construida desde `ConnectionConfig`: host,
  puerto, y servicio o SID desde `database`.
- Si `database` trae un valor, se usa como servicio. Si viene
  vacío, el driver usa su destino por defecto.
- `execute_query` intenta leer filas. Si la sentencia no devuelve
  filas, usa el conteo de filas afectadas del resultado.
- Bloques PL/SQL (`BEGIN … END;`): se envían tal cual al servidor.
  El driver elegido debe aceptarlos como una sola sentencia.
- Varias sentencias en un solo texto: se envía el texto tal cual.
  Si el servidor rechaza varias sentencias, el error se muestra al
  usuario. Partir sentencias queda fuera de alcance.

### Frontend: servicios y tipos

- Tipos: `src/types/database.ts` — agregar `'oracle'` a
  `DatabaseType`. Sin cambios en `ConnectionConfig`, `SchemaInfo`
  ni `QueryResult`.
- Plataforma: `src/services/platform/databaseService.ts` — sin
  cambios de interfaz.

### Frontend: conexión

- Valores por defecto: agregar Oracle con puerto `1521` donde hoy
  se usa un mapa por motor. Revisar:
  `src/features/connection/pages/ConnectionFormView.tsx`,
  `src/features/connection/components/ConnectionModal.tsx` y
  `src/features/connection/components/NewConnectionDialog.tsx`.
- Selector de motor: agregar la opción Oracle en los tres
  formularios. En esos formularios la etiqueta del campo de base
  pasa a decir "Servicio o SID" cuando el motor es Oracle.
- Textos: agregar "Oracle" a los textos que hoy nombran los
  motores. Revisar `ConnectionHubView.tsx` y
  `McpSettingsDialog.tsx`.
- Entrada con cadena de conexión:
  `src/utils/connectionString.ts` — aceptar el esquema
  `oracle://`, puerto `1521` por defecto y el servicio o SID desde
  el path de la URI.

### Frontend: utilidades por motor

Estas funciones ya reciben `DatabaseType`. Solo se agrega la rama
Oracle:

- `src/utils/sql.ts`
  - Identificador entre comillas dobles `"nombre"`, igual que
    PostgreSQL.
  - Nombre calificado `esquema.tabla`, igual que PostgreSQL.
  - Consulta de filas con paginación Oracle: en versiones viejas
    con `ROWNUM` como filtro externo, y en versiones nuevas con
    `OFFSET … ROWS FETCH NEXT … ROWS ONLY`. El plan usa
    `FETCH NEXT` y exige Oracle 12c o superior.
  - Conteo con `COUNT(*)`.
  - `buildFieldsSql` debe evitar inventar un nombre de constraint
    de clave primaria que Oracle no permita. Se genera el
    `CONSTRAINT` sin nombre o con un nombre válido.
- `src/utils/tableEditing.ts`
  - Tipos de Oracle: enteros y `NUMBER` como número o decimal,
    `VARCHAR2`/`CHAR` como texto, fechas como fecha, binarios
    `RAW`/`BLOB` como binario.
  - Sin booleano nativo. El tipo `BOOLEAN` de PL/SQL no es tipo
    de columna. Las columnas de sí/no suelen ser `NUMBER(1)`.
    Esas se tratan como número, no como booleano.
  - Literales: texto con comillas simples, binario con
    `HEXTORAW('…')`.
- `src/utils/tableStructure.ts`
  - Renombrar con `ALTER TABLE … RENAME COLUMN … TO …`.
  - Cambiar tipo, nulabilidad y valor por defecto con
    `MODIFY (columna tipo [DEFAULT …] [NULL | NOT NULL])`. Oracle
    no permite cambiar cada cosa por separado como PostgreSQL.
  - Agregar columna con `ADD (columna tipo …)`.
- `src/features/schema-diagram/components/SchemaCanvas.tsx` —
  tratar Oracle como PostgreSQL para el SQL de ejemplo, con
  paginación `FETCH NEXT`.

### Frontend: editor SQL

- `src/features/query-editor/sql/dialects.ts`
  - Nuevo dialecto `oracle` con identificador `aliceql-oracle`.
  - Palabras clave, funciones y tipos de Oracle: `ROWNUM`,
    `SYSDATE`, `SYSTIMESTAMP`, `NVL`, `NVL2`, `DECODE`, `CONNECT BY`,
    `START WITH`, `MERGE`, `MINUS`, `DUAL`, `VARCHAR2`, `NUMBER`,
    `CLOB`, `BLOB`, `RAW`.
  - `resolveSqlDialect` debe resolver `Oracle` a `oracle`.
- `src/features/query-editor/sql/sqlMonaco.ts` — registrar el
  dialecto nuevo. El tokenizador reutilizable ya cubre comillas
  dobles como identificador citado.
- `src/features/query-editor/sql/schemaCatalog.ts` — agregar
  etiquetas de tipo para Oracle y aceptar tipos como
  `varchar2(100)`, `number(10,2)`, `timestamp(6)`.
- `src/features/workspace/stores/useWorkspaceStore.ts` — la
  plantilla de consulta inicial para Oracle usa paginación
  `FETCH NEXT`, no la de SQL Server.

## Reutilización

- Se reutiliza el contrato completo: `ConnectionConfig`,
  `SchemaInfo`, `TableInfo`, `ColumnInfo`, `RoutineInfo`,
  `ForeignKeyInfo` y `QueryResult`. No se crea un modelo Oracle
  aparte.
- Se reutiliza `databaseService`. Ningún componente llama a
  `invoke`.
- Se reutiliza el patrón de `postgres.rs` en estructura de
  funciones, mensajes de error y lectura de esquema por consultas
  al catálogo.
- Se reutiliza el editor Monaco y el catálogo de esquema ya
  existentes.

## Compatibilidad

- Conexiones guardadas: el campo `db_type` sigue siendo texto.
  Agregar `"oracle"` no rompe los valores previos.
- Datos guardados: sin migración. Oracle solo aparece como valor
  nuevo.
- Versiones anteriores: una build vieja que lea una conexión
  Oracle fallará al deserializar. Es aceptable, porque Oracle no
  existía antes.
- Pantallas que muestran el motor como texto: deben mostrar
  "Oracle" cuando el motor es Oracle. Hoy varios textos asumen
  que no es PostgreSQL, entonces es SQL Server. Hay que corregir
  esos casos, igual que en la spec 002.

## Orden de implementación

1. Decidir el driver y agregarlo en `Cargo.toml`. Verificar con
   `cargo check`.
2. Rust: variante y servicio. Verificar con `cargo check`.
3. Rust: comandos y MCP. Verificar con `cargo check`.
4. Frontend: tipo y utilidades. Verificar con `npm run build`.
5. Frontend: formularios y textos. Verificar con `npm run build`.
6. Frontend: editor y dialecto. Verificar con `npm run build`.
7. Prueba manual contra Oracle real y cierre de criterios.
