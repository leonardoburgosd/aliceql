# Spec 003: soporte para Oracle Database

## Estado

Borrador. No implementar hasta aprobar esta spec y resolver la
pregunta abierta sobre el driver Rust.

## Objetivo

Permitir que un usuario conecte a Oracle Database y use las funciones
básicas de AliceQL: probar la conexión, elegir servicio o SID,
explorar tablas y ejecutar consultas.

Hoy AliceQL soporta solo `postgres` y `sqlserver`. Si se aprueba
la spec 002, también soportará `mysql`. Ver
`src/types/database.ts` y `src-tauri/src/models/connection.rs`.

## Alcance

### Incluye

- Elegir Oracle en el formulario de conexión.
- Puerto por defecto 1521.
- Campo "Servicio o SID" para elegir cómo conectarse.
- Probar conexión con usuario y contraseña.
- Listar los esquemas con acceso del usuario conectado.
- Mostrar tablas, vistas, columnas, claves y rutinas en el explorador.
- Ejecutar una consulta y mostrar columnas, filas, filas afectadas y
  tiempo.
- Mostrar la definición de un procedimiento, función, paquete o tipo
  bajo demanda.
- Sintaxis SQL y PL/SQL de Oracle en el editor, con autocompletado
  básico.
- Soporte en las utilidades que ya distinguen motor: comillas en
  identificadores, consultas de tabla, edición de celdas y estructura
  de tabla.
- Soporte en el servidor MCP interno, por paridad con los otros motores.
- Parsear una cadena de conexión Oracle básica, por ejemplo
  `oracle://usuario:clave@host:1521/servicio`.

### No incluye

- RAC, Data Guard ni balanceo de conexiones.
- Monederos de Oracle Cloud (Autonomous Database) con certificado del
  cliente. Queda para una spec posterior si hace falta.
- Depuración de PL/SQL, trabajos programados ni disparadores avanzados.
- Diagramas avanzados con reglas de Oracle distintas a las actuales.
- Migración de conexiones ya guardadas. Las conexiones actuales no
  cambian.

## Comportamiento

### Crear y probar la conexión

1. El usuario abre el formulario de conexión.
2. El usuario elige Oracle.
3. El sistema propone puerto `1521` y servicio vacío cuando no hay
   un texto previo.
4. El usuario completa host, puerto, usuario, contraseña y servicio
   o SID.
5. El usuario pulsa "Probar conexión".
6. El sistema muestra "Conexión exitosa" o un error entendible.

### Elegir servicio o SID

Oracle identifica una base por servicio o por SID, no por el nombre
de base que usan PostgreSQL, SQL Server y MySQL.

- Si el campo trae un valor, se usa como servicio o SID.
- Si el campo viene vacío, el driver usa su valor por defecto.
- Este campo vive hoy en `ConnectionConfig.database`. En esta spec
  ese campo guarda el servicio o SID para Oracle. No se agregan
  campos nuevos al contrato.

### Listar esquemas

1. El usuario pulsa el buscador de esquemas disponibles.
2. El sistema lista los esquemas visibles para el usuario conectado,
   ordenados por nombre.
3. El sistema excluye los esquemas internos del sistema, por ejemplo
   `SYS`, `SYSTEM`, `DBSNMP` y `APPQOSSYS`.

### Explorar el esquema

1. El usuario conecta a Oracle.
2. El sistema muestra una rama por esquema con acceso.
3. Cada rama muestra tablas, vistas y rutinas.
4. Cada tabla muestra columnas con tipo, nulabilidad, clave primaria,
   identidad, valor por defecto y clave foránea.

Oracle sí tiene esquemas, como PostgreSQL. Por eso el árbol mapea
cada esquema a un `SchemaInfo` con `name = nombre del esquema`.

### Ejecutar consultas

1. El usuario escribe SQL en el editor.
2. El sistema ejecuta la consulta enviada.
3. El sistema muestra columnas y filas, o el número de filas afectadas.
4. El sistema muestra el tiempo de ejecución en milisegundos.

### Ver definición de una rutina

1. El usuario abre una rutina en el explorador.
2. El sistema pide la definición solo para esa rutina.
3. El sistema muestra el texto que devuelve el servidor. Si no
   existe, muestra vacío.

### Casos importantes

- Sin datos: si el esquema no tiene tablas, el explorador muestra
  el esquema vacío sin error.
- Error de conexión: el mensaje incluye el motor y host:puerto, sin
  revelar la contraseña.
- Error de consulta: se muestra el mensaje del servidor Oracle.
- Carga en curso: los botones de probar, listar y ejecutar se
  bloquean mientras la operación dura.

## Contrato

No se crean comandos Tauri nuevos. Se reutilizan los comandos
actuales. El cambio es agregar la variante `oracle` y despachar al
driver nuevo.

### Tipo de motor

- Rust: agregar `Oracle` a `DatabaseType` en
  `src-tauri/src/models/connection.rs`.
- TypeScript: agregar `'oracle'` a `DatabaseType` en
  `src/types/database.ts`.
- El valor se serializa como `"oracle"` en minúsculas.

### Comandos existentes

Todos reciben `ConnectionConfig` y deben aceptar
`db_type = "oracle"`:

- `test_connection(config)` → `Result<String, String>`.
- `list_databases(config)` → `Result<Vec<String>, String>`. Para
  Oracle devuelve los nombres de esquema visibles, no bases.
- `get_schema(config)` → `Result<Vec<SchemaInfo>, String>`.
- `execute_query(config, sql)` → `Result<QueryResult, String>`.
- `get_routine_definition(config, schema, name)` →
  `Result<Option<String>, String>`.

### `ConnectionConfig`

Sin cambios de campos. Para Oracle:

- `port` por defecto: `1521`.
- `database` guarda el servicio o SID, por ejemplo `FREEPDB1` o
  `ORCL`. Puede venir vacío solo para probar sin destino concreto.
- `ssl: bool` activa la conexión cifrada cuando el driver la
  soporta. Si el driver elegido no la soporta, se ignora y el plan
  lo debe declarar.
- `trust_server_certificate` no aplica a Oracle y se ignora.

### Errores

- Todo error vuelve como `String` en español, como hoy.
- El texto identifica el paso que falló: conectar, listar, consultar
  tablas, columnas, rutinas, claves, ejecutar o leer definición.
- Ningún error incluye la contraseña.
- Si falta la librería nativa de Oracle en la máquina, el error debe
  decirlo con claridad y no fingir un fallo de red.

### Tipos de Oracle a JSON

El driver convierte cada columna a `serde_json::Value`, igual que
los otros motores:

- `NULL` → `null`.
- `NUMBER` sin escala → número JSON si cabe en `i64` o `f64`.
  `NUMBER` con escala → cadena, para no perder precisión.
- `BINARY_FLOAT` y `BINARY_DOUBLE` → número JSON. `NaN` o infinito
  → `null`.
- `CHAR`, `VARCHAR2`, `NCHAR`, `NVARCHAR2`, `LONG` → cadena.
- `DATE` y `TIMESTAMP` → cadena, por ejemplo `2026-01-15` o
  `2026-01-15T10:30:00`.
- `INTERVAL` → cadena.
- `RAW`, `BLOB`, `BFILE` → cadena `"0x"` más hexadecimal en
  minúsculas.
- `CLOB`, `NCLOB`, `XMLType` → cadena de texto.
- `ROWID` → cadena.
- `JSON` (tipo nativo en Oracle 21c y posteriores) → cadena de texto.
- `VECTOR` → cadena de texto o arreglo de números, según lo que
  devuelva el driver.

## Criterios de aceptación

- [ ] Dado el formulario de conexión, cuando elijo Oracle, entonces
  veo puerto `1521` como valor por defecto.
- [ ] Dado un servidor Oracle válido, cuando pulso "Probar conexión",
  entonces veo "Conexión exitosa".
- [ ] Dado un host, servicio o clave erróneos, cuando pulso "Probar
  conexión", entonces veo un error sin la contraseña.
- [ ] Dado un usuario con acceso, cuando listo los esquemas, entonces
  veo los esquemas ordenados y sin los esquemas internos del sistema.
- [ ] Dado un esquema con tablas, cuando lo abro en el explorador,
  entonces veo tablas y vistas con sus columnas, tipos, claves y
  valores por defecto.
- [ ] Dado un `SELECT`, cuando lo ejecuto, entonces veo columnas,
  filas y tiempo en milisegundos.
- [ ] Dado un `INSERT`, `UPDATE` o `DELETE`, cuando lo ejecuto,
  entonces veo el número de filas afectadas.
- [ ] Dada una columna `NUMBER` con escala, cuando consulto un
  valor, entonces la grilla muestra el valor sin perder precisión.
- [ ] Dado un procedimiento guardado, cuando abro su definición,
  entonces veo el texto de esa rutina.
- [ ] Dada una cadena `oracle://…`, cuando la pego en el importador,
  entonces los campos se completan con motor Oracle.
- [ ] Dadas las conexiones PostgreSQL, SQL Server o MySQL guardadas,
  cuando actualizo la app, entonces siguen funcionando sin cambios.

## Riesgos y preguntas abiertas

- **Driver Rust: decisión obligatoria antes de implementar.**
  `sqlx` no soporta Oracle. Hay dos caminos:
  1. `oracledb`, driver puro en Rust mantenido por Oracle. No
     necesita librerías nativas, pero hoy está en versión beta
     (`26.0.0-beta.1`) y su API puede cambiar.
  2. `rust-oracle` (crate `oracle`), basado en OCI. Necesita Oracle
     Instant Client en la máquina del usuario y en la build. Eso
     complica el instalador y el requisito de `cargo check`.
  El plan propone `oracledb` y deja `rust-oracle` como alternativa
  si se necesita una API estable hoy.
- Oracle devuelve nombres en mayúsculas por defecto. La spec asume
  que el árbol los muestra tal cual, sin convertir a minúsculas.
- Falta confirmar las versiones mínimas de Oracle a soportar:
  11g, 12c, 19c o 23ai. El driver puro declara soporte desde 12c.
- Falta decidir si `JSON` nativo y `VECTOR` se muestran como texto
  en esta versión. El plan propone texto, para no romper la grilla.
