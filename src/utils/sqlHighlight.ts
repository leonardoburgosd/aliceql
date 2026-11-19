export type SqlTokenKind =
  | 'keyword'
  | 'type'
  | 'string'
  | 'number'
  | 'comment'
  | 'identifier'
  | 'punctuation'
  | 'plain';

export interface SqlToken {
  readonly kind: SqlTokenKind;
  readonly text: string;
}

const KEYWORDS = new Set(
  [
    'ADD', 'ALL', 'ALTER', 'AND', 'ANY', 'AS', 'ASC', 'BEGIN', 'BETWEEN', 'BY',
    'CASCADE', 'CASE', 'CHECK', 'COLUMN', 'COMMIT', 'CONSTRAINT', 'CREATE',
    'CROSS', 'DECLARE', 'DEFAULT', 'DELETE', 'DESC', 'DISTINCT', 'DROP', 'ELSE',
    'END', 'EXEC', 'EXECUTE', 'EXISTS', 'FETCH', 'FOREIGN', 'FROM', 'FULL',
    'GO', 'GRANT', 'GROUP', 'HAVING', 'IF', 'IN', 'INDEX', 'INNER', 'INSERT',
    'INTERSECT', 'INTO', 'IS', 'JOIN', 'KEY', 'LEFT', 'LIKE', 'LIMIT', 'MERGE',
    'NOT', 'NULL', 'OFFSET', 'ON', 'OR', 'ORDER', 'OUTER', 'PRIMARY', 'PROCEDURE',
    'REFERENCES', 'RENAME', 'REPLACE', 'RESTRICT', 'RETURN', 'RIGHT', 'ROLLBACK',
    'SCHEMA', 'SELECT', 'SET', 'SOME', 'TABLE', 'THEN', 'TOP', 'TRANSACTION',
    'TRUNCATE', 'UNION', 'UNIQUE', 'UPDATE', 'USING', 'VALUES', 'VIEW', 'WHEN',
    'WHERE', 'WITH',
  ].map((keyword) => keyword.toUpperCase())
);

const TYPES = new Set(
  [
    'BIGINT', 'BIGSERIAL', 'BINARY', 'BIT', 'BOOL', 'BOOLEAN', 'BYTEA', 'CHAR',
    'CHARACTER', 'DATE', 'DATETIME', 'DATETIME2', 'DATETIMEOFFSET', 'DECIMAL',
    'DOUBLE', 'ENUM', 'FLOAT', 'IMAGE', 'INT', 'INT2', 'INT4', 'INT8', 'INTEGER',
    'INTERVAL', 'JSON', 'JSONB', 'MONEY', 'NCHAR', 'NTEXT', 'NUMERIC', 'NVARCHAR',
    'PRECISION', 'REAL', 'SERIAL', 'SMALLDATETIME', 'SMALLINT', 'SERIAL8',
    'TEXT', 'TIME', 'TIMESTAMP', 'TIMESTAMPTZ', 'TIMETZ', 'TINYINT',
    'UNIQUEIDENTIFIER', 'UUID', 'VARBINARY', 'VARCHAR', 'VARYING', 'XML',
  ].map((type) => type.toUpperCase())
);

const TOKEN_PATTERN =
  /(--[^\n]*|\/\*[\s\S]*?\*\/)|('(?:[^']|'')*'|"(?:[^"]|"")*")|(\d+(?:\.\d+)?)|([A-Za-z_@#][A-Za-z0-9_$@#]*)|(\s+)|([\s\S])/g;

/**
 * Divide SQL en tokens con su tipo para pintarlo con colores tipo editor.
 * No pretende ser un parser: basta para resaltar DDL/DML habitual.
 */
export function tokenizeSql(sql: string): SqlToken[] {
  const tokens: SqlToken[] = [];
  const pattern = new RegExp(TOKEN_PATTERN.source, 'g');
  let match: RegExpExecArray | null = pattern.exec(sql);

  while (match !== null) {
    const [text, comment, text_, number, word, whitespace] = match;

    if (comment) {
      tokens.push({ kind: 'comment', text });
    } else if (text_) {
      tokens.push({ kind: 'string', text });
    } else if (number) {
      tokens.push({ kind: 'number', text });
    } else if (word) {
      const upper = word.toUpperCase();
      const kind: SqlTokenKind = TYPES.has(upper)
        ? 'type'
        : KEYWORDS.has(upper)
          ? 'keyword'
          : 'identifier';
      tokens.push({ kind, text });
    } else if (whitespace) {
      tokens.push({ kind: 'plain', text });
    } else {
      tokens.push({ kind: 'punctuation', text });
    }

    match = pattern.exec(sql);
  }

  return tokens;
}
