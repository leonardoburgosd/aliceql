# Spec 002: soporte para MySQL

## Estado

Borrador. No implementar hasta aprobar esta spec.

## Objetivo

Permitir que un usuario conecte a MySQL o MariaDB y use las funciones
básicas de AliceQL: probar la conexión, listar bases de datos, explorar
tablas y ejecutar consultas.

Hoy AliceQL soporta solo `postgres` y `sqlserver`. Ver
`src/types/database.ts` y `src-tauri/src/models/connection.rs`.

## Alcance

### Incluye

- Elegir MySQL en el formulario de conexión.
- Puerto por defecto 3306.
- Probar conexión con usuario y contraseña.
- Listar bases de datos del servidor.
- Mostrar tablas, vistas, columnas, claves y rutinas en el explorador.
- Ejecutar una consulta y mostrar columnas, filas, filas afectadas y tiempo.
- Mostrar la definición de un procedimiento o función bajo demanda.
- Sintaxis SQL de MySQL en el editor, con autocompletado básico.
- Soporte en las utilidades que ya distinguen motor: comillas en
  identificadores, consultas de tabla, edición de celdas y estructura de tabla.
- Soporte en el servidor MCP interno, por paridad con los otros motores.
- Parsear una cadena de conexión MySQL básica, por ejemplo
  `mysql://usuario:clave@host:3306/basedatos`.

### No incluye

- MariaDB como motor distinto. MariaDB puede funcionar por protocolo, pero
  no se promete soporte especial en esta versión.
- SSL con certificado del cliente, túnel SSH ni autenticación externa.
- Depuración de procedimientos, eventos programados ni disparadores.
- Diagramas avanzados con reglas de MySQL distintas a las actuales.
- Migración de conexiones ya guardadas. Las conexiones actuales no cambian.

## Comportamiento

### Crear y probar la conexión

1. El usuario abre el formulario de conexión.
2. El usuario elige MySQL.
3. El sistema propone puerto `3306`, usuario `root` y base `mysql` cuando
   no hay un texto previo.
4. El usuario completa host, puerto, usuario, contraseña y base.
5. El usuario pulsa "Probar conexión".
6. El sistema muestra "Conexión exitosa" o un error entendible.

### Listar bases de datos

1. El usuario pulsa el buscador de bases disponibles.
2. El sistema lista las bases del servidor, ordenadas por nombre.
3. El sistema excluye `information_schema`, `performance_schema` y `sys`.
   La base `mysql` sí puede aparecer.

### Explorar el esquema

1. El usuario conecta a MySQL.
2. El sistema muestra una rama por base de datos con acceso.
3. Cada rama muestra tablas, vistas y rutinas.
4. Cada tabla muestra columnas con tipo, nulabilidad, clave primaria,
   identidad automática, valor por defecto y clave foránea.

MySQL no tiene esquemas como PostgreSQL ni SQL Server. En MySQL, una base
de datos hace el papel de esquema. Por eso el árbol mapea cada base a un
`SchemaInfo` con `name = nombre de la base`.

### Ejecutar consultas

1. El usuario escribe SQL en el editor.
2. El sistema ejecuta la consulta enviada.
3. El sistema muestra columnas y filas, o el número de filas afectadas.
4. El sistema muestra el tiempo de ejecución en milisegundos.

### Ver definición de una rutina

1. El usuario abre una rutina en el explorador.
2. El sistema pide la definición solo para esa rutina.
3. El sistema muestra el texto `CREATE`. Si no existe, muestra vacío.

### Casos importantes

- Sin datos: si la base no tiene tablas, el explorador muestra la base vacía
  sin error.
- Error de conexión: el mensaje incluye el motor y host:puerto, sin revelar
  la contraseña.
- Error de consulta: se muestra el mensaje del servidor MySQL.
- Carga en curso: los botones de probar, listar y ejecutar se bloquean
  mientras la operación dura.

## Contrato

No se crean comandos Tauri nuevos. Se reutilizan los comandos actuales.
El cambio es agregar la variante `mysql` y despachar al driver nuevo.

### Tipo de motor

- Rust: agregar `Mysql` a `DatabaseType` en
  `src-tauri/src/models/connection.rs`.
- TypeScript: agregar `'mysql'` a `DatabaseType` en
  `src/types/database.ts`.
- El valor se serializa como `"mysql"` en minúsculas.

### Comandos existentes

Todos reciben `ConnectionConfig` y deben aceptar `db_type = "mysql"`:

- `test_connection(config)` → `Result<String, String>`.
- `list_databases(config)` → `Result<Vec<String>, String>`.
- `get_schema(config)` → `Result<Vec<SchemaInfo>, String>`.
- `execute_query(config, sql)` → `Result<QueryResult, String>`.
- `get_routine_definition(config, schema, name)` →
  `Result<Option<String>, String>`.

### `ConnectionConfig`

Sin cambios de campos. Para MySQL:

- `port` por defecto: `3306`.
- `database` puede venir vacío para probar conexión o listar bases.
- `ssl: bool` activa TLS cuando vale `true`.
- `trust_server_certificate` no aplica a MySQL y se ignora.

### Errores

- Todo error vuelve como `String` en español, como hoy.
- El texto identifica el paso que falló: conectar, listar, consultar
  tablas, columnas, rutinas, claves, ejecutar o leer definición.
- Ningún error incluye la contraseña.

## Tipos de MySQL a JSON

El driver convierte cada columna a `serde_json::Value`, igual que
PostgreSQL y SQL Server:

- `NULL` → `null`.
- Enteros con signo y sin signo → número JSON. Si un valor sin signo supera
  `i64::MAX`, se devuelve como cadena para no perder precisión.
- `DECIMAL`/`NUMERIC` → cadena. Así se conserva la precisión exacta.
- `FLOAT`/`DOUBLE` → número JSON. `NaN` o infinito → `null`.
- `TINYINT(1)` → booleano. Otros enteros → número.
- `CHAR`, `VARCHAR`, `TEXT`, `ENUM`, `SET`, `JSON` → cadena. Un `JSON`
  válido puede devolverse como valor JSON.
- `DATE`, `TIME`, `DATETIME`, `TIMESTAMP`, `YEAR` → cadena en formato
  estándar, por ejemplo `2026-01-15` o `2026-01-15T10:30:00`.
- `BLOB`, `BINARY`, `VARBINARY` → cadena `"0x"` más hexadecimal en minúsculas.
- `BIT(n)` con `n > 1` → cadena `"0x"` más hexadecimal.

## Criterios de aceptación

- [ ] Dado el formulario de conexión, cuando elijo MySQL, entonces veo
  puerto `3306` como valor por defecto.
- [ ] Dado un servidor MySQL válido, cuando pulso "Probar conexión",
  entonces veo "Conexión exitosa".
- [ ] Dado un host o clave erróneos, cuando pulso "Probar conexión",
  entonces veo un error sin la contraseña.
- [ ] Dado un usuario con acceso, cuando listo las bases, entonces veo las
  bases ordenadas y sin `information_schema`, `performance_schema` ni `sys`.
- [ ] Dada una base con tablas, cuando la abro en el explorador, entonces
  veo tablas y vistas con sus columnas, tipos, claves y valores por defecto.
- [ ] Dado un `SELECT`, cuando lo ejecuto, entonces veo columnas, filas y
  tiempo en milisegundos.
- [ ] Dado un `INSERT`, `UPDATE` o `DELETE`, cuando lo ejecuto, entonces
  veo el número de filas afectadas.
- [ ] Dada una columna `DECIMAL`, cuando consulto un valor, entonces la
  grilla muestra el valor sin perder precisión.
- [ ] Dado un procedimiento guardado, cuando abro su definición, entonces
  veo el texto `CREATE` de esa rutina.
- [ ] Dada una cadena `mysql://…`, cuando la pego en el importador,
  entonces los campos se completan con motor MySQL.
- [ ] Dadas las conexiones PostgreSQL o SQL Server guardadas, cuando
  actualizo la app, entonces siguen funcionando sin cambios.

## Riesgos y preguntas abiertas

- MySQL 8 usa `caching_sha2_password` por defecto. El driver debe soportar
  ese método. Si el servidor no lo permite, el error debe decirlo con
  claridad.
- Hay que confirmar si `sqlx` con la feature `mysql` alcanza, o si hace
  falta otro cliente. Esta spec no decide la librería. Lo decide el plan.
- Falta decidir si `JSON` vuelve como texto o como valor JSON. El plan
  propone texto, para no romper la grilla actual.
- Falta confirmar si también se quiere MariaDB en una spec aparte.
