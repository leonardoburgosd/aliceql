import type { DatabaseType, TableInfo } from '../types/database';

export function splitTableName(tableName: string): { schema: string; table: string } {
  const separatorIndex = tableName.indexOf('.');

  if (separatorIndex === -1) {
    return { schema: 'public', table: tableName };
  }

  return {
    schema: tableName.slice(0, separatorIndex),
    table: tableName.slice(separatorIndex + 1),
  };
}

export function quoteIdentifier(engine: DatabaseType, identifier: string): string {
  if (engine === 'sqlserver') {
    return `[${identifier.replace(/]/g, ']]')}]`;
  }

  return `"${identifier.replace(/"/g, '""')}"`;
}

export function qualifiedTableName(engine: DatabaseType, tableName: string): string {
  const { schema, table } = splitTableName(tableName);
  return `${quoteIdentifier(engine, schema)}.${quoteIdentifier(engine, table)}`;
}

export function buildSelectRowsSql(
  engine: DatabaseType,
  tableName: string,
  limit: number,
  offset: number
): string {
  const target = qualifiedTableName(engine, tableName);

  if (engine === 'sqlserver') {
    return `SELECT *\nFROM ${target}\nORDER BY (SELECT NULL)\nOFFSET ${offset} ROWS\nFETCH NEXT ${limit} ROWS ONLY;`;
  }

  return `SELECT *\nFROM ${target}\nLIMIT ${limit}\nOFFSET ${offset};`;
}

export function buildCountRowsSql(engine: DatabaseType, tableName: string): string {
  const target = qualifiedTableName(engine, tableName);

  return `SELECT ${engine === 'sqlserver' ? 'COUNT_BIG' : 'COUNT'}(*) AS total FROM ${target};`;
}

/**
 * Devuelve el SQL que describe los campos de una tabla (DDL aproximado a partir
 * del esquema, ya que el backend no expone defaults, identidades ni índices).
 */
export function buildFieldsSql(engine: DatabaseType, table: TableInfo): string {
  const target = qualifiedTableName(engine, `${table.schema}.${table.name}`);

  if (table.is_view) {
    const projection = table.columns.map((column) => `  ${quoteIdentifier(engine, column.name)}`);

    return [`-- Vista ${table.schema}.${table.name}`, 'SELECT', projection.join(',\n'), `FROM ${target};`].join(
      '\n'
    );
  }

  const definitions = table.columns.map((column) => {
    const parts = [`  ${quoteIdentifier(engine, column.name)} ${column.data_type}`];

    if (!column.is_nullable) {
      parts.push('NOT NULL');
    }

    if (column.default_value) {
      parts.push(`DEFAULT ${column.default_value}`);
    }

    return parts.join(' ');
  });

  const primaryKeys = table.columns.filter((column) => column.is_primary_key);

  if (primaryKeys.length > 0) {
    const constraintName = quoteIdentifier(engine, `${table.name}_pkey`);
    const columns = primaryKeys.map((column) => quoteIdentifier(engine, column.name)).join(', ');
    definitions.push(`  CONSTRAINT ${constraintName} PRIMARY KEY (${columns})`);
  }

  return `CREATE TABLE ${target} (\n${definitions.join(',\n')}\n);`;
}
