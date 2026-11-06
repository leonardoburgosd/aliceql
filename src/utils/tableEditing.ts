import type { DatabaseType, DbValue } from '../types/database';
import { qualifiedTableName, quoteIdentifier } from './sql';

export type CellEditorKind =
  | 'text'
  | 'integer'
  | 'decimal'
  | 'boolean'
  | 'date'
  | 'datetime'
  | 'datetimeOffset'
  | 'time'
  | 'binary';

export interface CellEditorInfo {
  readonly kind: CellEditorKind;
}

const SQLSERVER_INTEGER_TYPES = new Set(['tinyint', 'smallint', 'int', 'bigint']);
const SQLSERVER_DECIMAL_TYPES = new Set([
  'decimal',
  'numeric',
  'float',
  'real',
  'money',
  'smallmoney',
]);
const SQLSERVER_DATETIME_TYPES = new Set(['datetime', 'datetime2', 'smalldatetime']);
const SQLSERVER_BINARY_TYPES = new Set([
  'binary',
  'varbinary',
  'image',
  'rowversion',
  'timestamp',
]);

const POSTGRES_INTEGER_TYPES = new Set([
  'smallint',
  'integer',
  'bigint',
  'smallserial',
  'serial',
  'bigserial',
  'oid',
]);
const POSTGRES_DECIMAL_TYPES = new Set([
  'decimal',
  'numeric',
  'real',
  'double precision',
  'money',
]);

/**
 * Clasifica el tipo de dato para decidir qué control mostrar al editar una celda.
 */
export function getCellEditorInfo(engine: DatabaseType, dataType: string): CellEditorInfo {
  const type = dataType.trim().toLowerCase();

  if (engine === 'sqlserver') {
    if (type === 'bit') {
      return { kind: 'boolean' };
    }
    if (type === 'date') {
      return { kind: 'date' };
    }
    if (type === 'datetimeoffset') {
      return { kind: 'datetimeOffset' };
    }
    if (SQLSERVER_DATETIME_TYPES.has(type)) {
      return { kind: 'datetime' };
    }
    if (type === 'time') {
      return { kind: 'time' };
    }
    if (SQLSERVER_INTEGER_TYPES.has(type)) {
      return { kind: 'integer' };
    }
    if (SQLSERVER_DECIMAL_TYPES.has(type)) {
      return { kind: 'decimal' };
    }
    if (SQLSERVER_BINARY_TYPES.has(type)) {
      return { kind: 'binary' };
    }

    return { kind: 'text' };
  }

  if (type === 'boolean' || type === 'bool') {
    return { kind: 'boolean' };
  }
  if (type === 'date') {
    return { kind: 'date' };
  }
  if (type === 'timestamp with time zone' || type === 'timestamptz') {
    return { kind: 'datetimeOffset' };
  }
  if (type.startsWith('timestamp')) {
    return { kind: 'datetime' };
  }
  if (type.startsWith('time')) {
    return { kind: 'time' };
  }
  if (POSTGRES_INTEGER_TYPES.has(type)) {
    return { kind: 'integer' };
  }
  if (POSTGRES_DECIMAL_TYPES.has(type)) {
    return { kind: 'decimal' };
  }
  if (type === 'bytea') {
    return { kind: 'binary' };
  }

  return { kind: 'text' };
}

/** Tipos que el servidor no permite actualizar directamente. */
export function isReadOnlyColumnType(engine: DatabaseType, dataType: string): boolean {
  if (engine !== 'sqlserver') {
    return false;
  }

  const type = dataType.trim().toLowerCase();
  return type === 'timestamp' || type === 'rowversion';
}

/**
 * Convierte el valor devuelto por la base de datos al formato que espera el
 * control de edición (input date/datetime-local/time, número, etc.).
 */
export function toEditorValue(info: CellEditorInfo, value: DbValue): string | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (info.kind === 'boolean') {
    if (value === true || value === 1 || value === '1' || value === 'true' || value === 'TRUE') {
      return 'true';
    }
    return 'false';
  }

  const text =
    typeof value === 'object'
      ? (() => {
          try {
            return JSON.stringify(value);
          } catch {
            return String(value);
          }
        })()
      : String(value);

  switch (info.kind) {
    case 'date':
      return text.slice(0, 10);
    case 'datetime':
    case 'datetimeOffset':
      // Acepta tanto "YYYY-MM-DD HH:mm:ss" como ISO con zona horaria.
      return text.replace(' ', 'T').slice(0, 19);
    case 'time':
      return text.slice(0, 8);
    default:
      return text;
  }
}

const OFFSET_SUFFIX_PATTERN = /(Z|[+-]\d{2}:?\d{2})$/i;

function normalizeOffsetSuffix(value: string): string {
  if (value === 'Z' || value === 'z') {
    return '+00:00';
  }

  if (value.includes(':')) {
    return value;
  }

  return `${value.slice(0, 3)}:${value.slice(3)}`;
}

/**
 * Extrae el offset (por ejemplo "+02:00") del valor original de una columna
 * con zona horaria. Si no tiene offset, se asume UTC.
 */
export function getOriginalOffsetSuffix(value: DbValue): string {
  if (value === null || value === undefined) {
    return '+00:00';
  }

  const text = String(value).trim();
  const match = text.match(OFFSET_SUFFIX_PATTERN);
  return match ? normalizeOffsetSuffix(match[1]) : '+00:00';
}

/**
 * Añade al valor editado el offset original de la celda cuando el control
 * datetime-local no lo incluye, para no alterar el instante guardado.
 */
export function withOriginalOffset(value: string | null, original: DbValue): string | null {
  if (value === null) {
    return null;
  }

  if (OFFSET_SUFFIX_PATTERN.test(value.trim())) {
    return value;
  }

  return `${value}${getOriginalOffsetSuffix(original)}`;
}

function quoteLiteral(engine: DatabaseType, value: string): string {
  const escaped = value.replace(/'/g, "''");
  return engine === 'sqlserver' ? `N'${escaped}'` : `'${escaped}'`;
}

/**
 * Convierte el texto del control de edición a un literal SQL seguro.
 * Lanza un error con un mensaje entendible si el valor no es válido.
 */
export function buildSqlLiteral(
  engine: DatabaseType,
  info: CellEditorInfo,
  rawValue: string | null
): string {
  if (rawValue === null) {
    return 'NULL';
  }

  const value = rawValue.trim();

  switch (info.kind) {
    case 'integer': {
      if (!/^[+-]?\d+$/.test(value)) {
        throw new Error('El valor debe ser un número entero.');
      }
      return value;
    }
    case 'decimal': {
      if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value)) {
        throw new Error('El valor debe ser un número válido.');
      }
      return value;
    }
    case 'boolean': {
      if (value === 'true') {
        return engine === 'sqlserver' ? '1' : 'TRUE';
      }
      if (value === 'false') {
        return engine === 'sqlserver' ? '0' : 'FALSE';
      }
      throw new Error('El valor debe ser verdadero o falso.');
    }
    case 'date': {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        throw new Error('La fecha debe tener el formato AAAA-MM-DD.');
      }
      return quoteLiteral(engine, value);
    }
    case 'datetime': {
      if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,7})?)?$/.test(value)) {
        throw new Error('La fecha y hora deben tener el formato AAAA-MM-DDTHH:mm:ss.');
      }
      return quoteLiteral(engine, value);
    }
    case 'datetimeOffset': {
      if (
        !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,7})?)?(?:Z|[+-]\d{2}:?\d{2})?$/i.test(
          value
        )
      ) {
        throw new Error('La fecha y hora deben tener el formato AAAA-MM-DDTHH:mm:ss±HH:MM.');
      }
      return quoteLiteral(engine, value);
    }
    case 'time': {
      if (!/^\d{2}:\d{2}(?::\d{2}(?:\.\d{1,7})?)?$/.test(value)) {
        throw new Error('La hora debe tener el formato HH:mm:ss.');
      }
      return quoteLiteral(engine, value);
    }
    case 'binary': {
      const hex = value.replace(/^0x/i, '').replace(/^\\x/i, '');

      if (!/^[0-9a-fA-F]*$/.test(hex) || hex.length % 2 !== 0) {
        throw new Error('El valor binario debe ser hexadecimal (por ejemplo 0x4A2F).');
      }

      if (engine === 'sqlserver') {
        return `0x${hex}`;
      }

      return `decode('${hex}', 'hex')`;
    }
    default:
      return quoteLiteral(engine, rawValue);
  }
}

export function buildSqlLiteralFromValue(
  engine: DatabaseType,
  info: CellEditorInfo,
  value: DbValue
): string {
  const editorValue = toEditorValue(info, value);
  const literalValue =
    info.kind === 'datetimeOffset' ? withOriginalOffset(editorValue, value) : editorValue;

  return buildSqlLiteral(engine, info, literalValue);
}

export interface SqlKeyCondition {
  readonly column: string;
  readonly literal: string;
}

export function buildUpdateCellSql(
  engine: DatabaseType,
  tableName: string,
  columnName: string,
  literal: string,
  keys: readonly SqlKeyCondition[]
): string {
  if (keys.length === 0) {
    throw new Error('La tabla no tiene una clave primaria para identificar la fila.');
  }

  const target = qualifiedTableName(engine, tableName);
  const setClause = `${quoteIdentifier(engine, columnName)} = ${literal}`;
  const whereClause = keys
    .map((key) => `${quoteIdentifier(engine, key.column)} = ${key.literal}`)
    .join(' AND ');

  return `UPDATE ${target}\nSET ${setClause}\nWHERE ${whereClause};`;
}
