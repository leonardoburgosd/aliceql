export type SqlDialect = 'postgresql' | 'sqlserver';

export interface SqlFunction {
  readonly name: string;
  readonly signature: string;
  readonly description: string;
}

export interface SqlSnippet {
  readonly label: string;
  readonly description: string;
  readonly body: string;
}

export interface SqlDialectDefinition {
  readonly id: SqlDialect;
  readonly label: string;
  readonly languageId: string;
  readonly keywords: readonly string[];
  readonly functions: readonly SqlFunction[];
  readonly dataTypes: readonly string[];
  readonly snippets: readonly SqlSnippet[];
}

const COMMON_KEYWORDS: readonly string[] = [
  'SELECT',
  'FROM',
  'WHERE',
  'AND',
  'OR',
  'NOT',
  'IN',
  'IS',
  'NULL',
  'TRUE',
  'FALSE',
  'AS',
  'DISTINCT',
  'ALL',
  'ANY',
  'EXISTS',
  'BETWEEN',
  'LIKE',
  'GROUP',
  'BY',
  'ORDER',
  'HAVING',
  'JOIN',
  'LEFT',
  'RIGHT',
  'INNER',
  'OUTER',
  'FULL',
  'CROSS',
  'ON',
  'UNION',
  'INTERSECT',
  'EXCEPT',
  'WITH',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'ALTER',
  'DROP',
  'TABLE',
  'VIEW',
  'INDEX',
  'SCHEMA',
  'DATABASE',
  'PRIMARY',
  'FOREIGN',
  'KEY',
  'REFERENCES',
  'UNIQUE',
  'DEFAULT',
  'CONSTRAINT',
  'CHECK',
  'CASCADE',
  'ASC',
  'DESC',
  'OFFSET',
  'FETCH',
  'NEXT',
  'ROWS',
  'ONLY',
  'CASE',
  'WHEN',
  'THEN',
  'ELSE',
  'END',
  'BEGIN',
  'COMMIT',
  'ROLLBACK',
  'TRANSACTION',
  'IF',
  'ADD',
  'COLUMN',
  'RENAME',
  'TRUNCATE',
  'GRANT',
  'REVOKE',
];

const POSTGRES_KEYWORDS: readonly string[] = [
  ...COMMON_KEYWORDS,
  'LIMIT',
  'RETURNING',
  'ILIKE',
  'CONFLICT',
  'DO',
  'NOTHING',
  'LATERAL',
  'MATERIALIZED',
  'GENERATED',
  'ALWAYS',
  'IDENTITY',
  'SERIAL',
  'BIGSERIAL',
  'VACUUM',
  'ANALYZE',
  'EXPLAIN',
  'NOWAIT',
  'ARRAY',
  'JSONB',
];

const SQL_SERVER_KEYWORDS: readonly string[] = [
  ...COMMON_KEYWORDS,
  'TOP',
  'OUTPUT',
  'PERCENT',
  'TIES',
  'MERGE',
  'MATCHED',
  'APPLY',
  'IDENTITY',
  'GO',
  'EXEC',
  'EXECUTE',
  'DECLARE',
  'PRINT',
  'RAISERROR',
  'NVARCHAR',
  'DATETIME2',
  'BIT',
  'TRY_CAST',
  'TRY_CONVERT',
  'IIF',
  'PIVOT',
  'UNPIVOT',
];

const POSTGRES_FUNCTIONS: readonly SqlFunction[] = [
  { name: 'count', signature: 'count(expresión)', description: 'Cuenta las filas del conjunto.' },
  { name: 'sum', signature: 'sum(número)', description: 'Suma los valores de una columna.' },
  { name: 'avg', signature: 'avg(número)', description: 'Calcula el promedio de una columna.' },
  { name: 'min', signature: 'min(expresión)', description: 'Devuelve el valor mínimo.' },
  { name: 'max', signature: 'max(expresión)', description: 'Devuelve el valor máximo.' },
  {
    name: 'coalesce',
    signature: 'coalesce(valor, ...)',
    description: 'Devuelve el primer argumento que no sea nulo.',
  },
  {
    name: 'nullif',
    signature: 'nullif(a, b)',
    description: 'Devuelve NULL cuando ambos argumentos son iguales.',
  },
  {
    name: 'now',
    signature: 'now()',
    description: 'Fecha y hora actuales de la transacción.',
  },
  {
    name: 'current_date',
    signature: 'current_date',
    description: 'Fecha actual del servidor.',
  },
  {
    name: 'current_timestamp',
    signature: 'current_timestamp',
    description: 'Marca de tiempo actual del servidor.',
  },
  {
    name: 'date_trunc',
    signature: "date_trunc('campo', fecha)",
    description: 'Trunca una fecha al campo indicado.',
  },
  {
    name: 'extract',
    signature: 'extract(campo FROM fecha)',
    description: 'Extrae una parte de una fecha.',
  },
  {
    name: 'string_agg',
    signature: 'string_agg(valor, separador)',
    description: 'Concatena valores de un grupo.',
  },
  {
    name: 'array_agg',
    signature: 'array_agg(valor)',
    description: 'Agrupa los valores en un arreglo.',
  },
  {
    name: 'jsonb_build_object',
    signature: 'jsonb_build_object(clave, valor, ...)',
    description: 'Construye un objeto JSONB.',
  },
  {
    name: 'row_number',
    signature: 'row_number() OVER (...)',
    description: 'Número consecutivo de fila dentro de una ventana.',
  },
  {
    name: 'rank',
    signature: 'rank() OVER (...)',
    description: 'Posición de la fila con empates dentro de una ventana.',
  },
  {
    name: 'dense_rank',
    signature: 'dense_rank() OVER (...)',
    description: 'Posición sin saltos de las filas con empates.',
  },
  {
    name: 'lag',
    signature: 'lag(columna, desplazamiento) OVER (...)',
    description: 'Accede a una fila anterior de la ventana.',
  },
  {
    name: 'lead',
    signature: 'lead(columna, desplazamiento) OVER (...)',
    description: 'Accede a una fila posterior de la ventana.',
  },
  { name: 'upper', signature: 'upper(texto)', description: 'Convierte el texto a mayúsculas.' },
  { name: 'lower', signature: 'lower(texto)', description: 'Convierte el texto a minúsculas.' },
  {
    name: 'length',
    signature: 'length(texto)',
    description: 'Devuelve la longitud en caracteres.',
  },
  { name: 'trim', signature: 'trim(texto)', description: 'Quita espacios en los extremos.' },
  {
    name: 'concat',
    signature: 'concat(texto, ...)',
    description: 'Une varios valores en una cadena.',
  },
  {
    name: 'substring',
    signature: 'substring(texto FROM inicio FOR largo)',
    description: 'Extrae un fragmento de una cadena.',
  },
  { name: 'round', signature: 'round(número, decimales)', description: 'Redondea un número.' },
  { name: 'floor', signature: 'floor(número)', description: 'Redondea hacia abajo.' },
  { name: 'ceil', signature: 'ceil(número)', description: 'Redondea hacia arriba.' },
  { name: 'abs', signature: 'abs(número)', description: 'Devuelve el valor absoluto.' },
  {
    name: 'to_char',
    signature: 'to_char(valor, formato)',
    description: 'Formatea una fecha o número como texto.',
  },
];

const SQL_SERVER_FUNCTIONS: readonly SqlFunction[] = [
  { name: 'count', signature: 'COUNT(expresión)', description: 'Cuenta las filas del conjunto.' },
  { name: 'sum', signature: 'SUM(número)', description: 'Suma los valores de una columna.' },
  { name: 'avg', signature: 'AVG(número)', description: 'Calcula el promedio de una columna.' },
  { name: 'min', signature: 'MIN(expresión)', description: 'Devuelve el valor mínimo.' },
  { name: 'max', signature: 'MAX(expresión)', description: 'Devuelve el valor máximo.' },
  {
    name: 'coalesce',
    signature: 'COALESCE(valor, ...)',
    description: 'Devuelve el primer argumento que no sea nulo.',
  },
  {
    name: 'isnull',
    signature: 'ISNULL(valor, reemplazo)',
    description: 'Reemplaza NULL por el valor indicado.',
  },
  {
    name: 'getdate',
    signature: 'GETDATE()',
    description: 'Fecha y hora actuales del servidor.',
  },
  {
    name: 'sysdatetime',
    signature: 'SYSDATETIME()',
    description: 'Fecha y hora actuales con mayor precisión.',
  },
  {
    name: 'dateadd',
    signature: 'DATEADD(campo, cantidad, fecha)',
    description: 'Suma un intervalo a una fecha.',
  },
  {
    name: 'datediff',
    signature: 'DATEDIFF(campo, inicio, fin)',
    description: 'Diferencia entre dos fechas en el campo indicado.',
  },
  {
    name: 'format',
    signature: 'FORMAT(valor, formato)',
    description: 'Formatea una fecha o número como texto.',
  },
  {
    name: 'convert',
    signature: 'CONVERT(tipo, expresión)',
    description: 'Convierte una expresión a otro tipo.',
  },
  {
    name: 'cast',
    signature: 'CAST(expresión AS tipo)',
    description: 'Convierte una expresión a otro tipo.',
  },
  {
    name: 'try_cast',
    signature: 'TRY_CAST(expresión AS tipo)',
    description: 'Convierte y devuelve NULL si falla.',
  },
  {
    name: 'string_agg',
    signature: 'STRING_AGG(valor, separador)',
    description: 'Concatena valores de un grupo.',
  },
  {
    name: 'row_number',
    signature: 'ROW_NUMBER() OVER (...)',
    description: 'Número consecutivo de fila dentro de una ventana.',
  },
  {
    name: 'rank',
    signature: 'RANK() OVER (...)',
    description: 'Posición de la fila con empates dentro de una ventana.',
  },
  {
    name: 'dense_rank',
    signature: 'DENSE_RANK() OVER (...)',
    description: 'Posición sin saltos de las filas con empates.',
  },
  {
    name: 'lag',
    signature: 'LAG(columna, desplazamiento) OVER (...)',
    description: 'Accede a una fila anterior de la ventana.',
  },
  {
    name: 'lead',
    signature: 'LEAD(columna, desplazamiento) OVER (...)',
    description: 'Accede a una fila posterior de la ventana.',
  },
  { name: 'upper', signature: 'UPPER(texto)', description: 'Convierte el texto a mayúsculas.' },
  { name: 'lower', signature: 'LOWER(texto)', description: 'Convierte el texto a minúsculas.' },
  { name: 'len', signature: 'LEN(texto)', description: 'Devuelve la longitud en caracteres.' },
  { name: 'ltrim', signature: 'LTRIM(texto)', description: 'Quita espacios a la izquierda.' },
  { name: 'rtrim', signature: 'RTRIM(texto)', description: 'Quita espacios a la derecha.' },
  { name: 'concat', signature: 'CONCAT(texto, ...)', description: 'Une varios valores en una cadena.' },
  {
    name: 'substring',
    signature: 'SUBSTRING(texto, inicio, largo)',
    description: 'Extrae un fragmento de una cadena.',
  },
  { name: 'round', signature: 'ROUND(número, decimales)', description: 'Redondea un número.' },
  { name: 'floor', signature: 'FLOOR(número)', description: 'Redondea hacia abajo.' },
  { name: 'ceiling', signature: 'CEILING(número)', description: 'Redondea hacia arriba.' },
  { name: 'abs', signature: 'ABS(número)', description: 'Devuelve el valor absoluto.' },
  {
    name: 'iif',
    signature: 'IIF(condición, valor_si, valor_no)',
    description: 'Devuelve un valor u otro según la condición.',
  },
];

const POSTGRES_DATA_TYPES: readonly string[] = [
  'integer',
  'bigint',
  'smallint',
  'serial',
  'bigserial',
  'numeric',
  'real',
  'double precision',
  'text',
  'varchar',
  'char',
  'boolean',
  'date',
  'time',
  'timestamp',
  'timestamptz',
  'interval',
  'uuid',
  'json',
  'jsonb',
  'bytea',
];

const SQL_SERVER_DATA_TYPES: readonly string[] = [
  'INT',
  'BIGINT',
  'SMALLINT',
  'TINYINT',
  'DECIMAL',
  'NUMERIC',
  'FLOAT',
  'REAL',
  'BIT',
  'CHAR',
  'VARCHAR',
  'NVARCHAR',
  'NCHAR',
  'TEXT',
  'DATE',
  'TIME',
  'DATETIME',
  'DATETIME2',
  'DATETIMEOFFSET',
  'UNIQUEIDENTIFIER',
  'VARBINARY',
];

const POSTGRES_SNIPPETS: readonly SqlSnippet[] = [
  {
    label: 'select',
    description: 'Consulta con filtro y límite',
    body: 'SELECT ${1:*}\nFROM ${2:dbo.Customer}\nWHERE ${3:is_active = true}\nLIMIT ${4:50};',
  },
  {
    label: 'select-join',
    description: 'Consulta con INNER JOIN',
    body:
      'SELECT ${1:c}.*\nFROM ${2:dbo.Customer} AS ${3:c}\nINNER JOIN ${4:dbo.Order} AS ${5:o}\n\tON ${5:o}.${6:customer_id} = ${3:c}.id\nWHERE ${7:1 = 1};',
  },
  {
    label: 'insert',
    description: 'Inserta una fila',
    body:
      'INSERT INTO ${1:dbo.Customer} (${2:customer_name})\nVALUES (${3:valor})\nRETURNING ${4:id};',
  },
  {
    label: 'update',
    description: 'Actualiza filas',
    body: 'UPDATE ${1:dbo.Customer}\nSET ${2:customer_name} = ${3:valor}\nWHERE ${4:id} = ${5:1};',
  },
  {
    label: 'delete',
    description: 'Elimina filas',
    body: 'DELETE FROM ${1:dbo.Customer}\nWHERE ${2:id} = ${3:1};',
  },
  {
    label: 'cte',
    description: 'Expresión de tabla común',
    body:
      'WITH ${1:recientes} AS (\n\tSELECT *\n\tFROM ${2:dbo.Order}\n\tWHERE ${3:order_date} >= current_date - interval \'30 days\'\n)\nSELECT *\nFROM ${1:recientes};',
  },
];

const SQL_SERVER_SNIPPETS: readonly SqlSnippet[] = [
  {
    label: 'select-top',
    description: 'Consulta con TOP y filtro',
    body: 'SELECT TOP ${1:50} ${2:*}\nFROM ${3:dbo.Customer}\nWHERE ${4:is_active} = ${5:1};',
  },
  {
    label: 'select-join',
    description: 'Consulta con INNER JOIN',
    body:
      'SELECT ${1:c}.*\nFROM ${2:dbo.Customer} AS ${3:c}\nINNER JOIN ${4:dbo.Order} AS ${5:o}\n\tON ${5:o}.${6:customer_id} = ${3:c}.id\nWHERE ${7:1 = 1};',
  },
  {
    label: 'insert',
    description: 'Inserta una fila',
    body:
      'INSERT INTO ${1:dbo.Customer} (${2:customer_name})\nOUTPUT INSERTED.${3:id}\nVALUES (${4:valor});',
  },
  {
    label: 'update',
    description: 'Actualiza filas',
    body: 'UPDATE ${1:dbo.Customer}\nSET ${2:customer_name} = ${3:valor}\nWHERE ${4:id} = ${5:1};',
  },
  {
    label: 'delete',
    description: 'Elimina filas',
    body: 'DELETE FROM ${1:dbo.Customer}\nWHERE ${2:id} = ${3:1};',
  },
  {
    label: 'cte',
    description: 'Expresión de tabla común',
    body:
      'WITH ${1:recientes} AS (\n\tSELECT *\n\tFROM ${2:dbo.Order}\n\tWHERE ${3:order_date} >= DATEADD(DAY, -30, GETDATE())\n)\nSELECT *\nFROM ${1:recientes};',
  },
];

export const SQL_DIALECTS: Readonly<Record<SqlDialect, SqlDialectDefinition>> = {
  postgresql: {
    id: 'postgresql',
    label: 'PostgreSQL',
    languageId: 'aliceql-pgsql',
    keywords: POSTGRES_KEYWORDS,
    functions: POSTGRES_FUNCTIONS,
    dataTypes: POSTGRES_DATA_TYPES,
    snippets: POSTGRES_SNIPPETS,
  },
  sqlserver: {
    id: 'sqlserver',
    label: 'SQL Server',
    languageId: 'aliceql-mssql',
    keywords: SQL_SERVER_KEYWORDS,
    functions: SQL_SERVER_FUNCTIONS,
    dataTypes: SQL_SERVER_DATA_TYPES,
    snippets: SQL_SERVER_SNIPPETS,
  },
};

export function resolveSqlDialect(engine: string): SqlDialect {
  return engine.trim().toLowerCase().includes('sql server') ? 'sqlserver' : 'postgresql';
}
