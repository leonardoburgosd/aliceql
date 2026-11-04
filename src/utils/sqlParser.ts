/**
 * Extrae el nombre de la tabla principal de una consulta SQL.
 * Intenta detectar el nombre de la tabla en consultas SELECT, INSERT, UPDATE, DELETE.
 */
export function extractTableName(sql: string): string | null {
  const normalized = sql.trim().replace(/\s+/g, ' ').toUpperCase();

  // Patrones para diferentes tipos de consultas
  const patterns = [
    // SELECT ... FROM table_name
    /SELECT\s+.+?\s+FROM\s+(?:\[)?([A-Za-z_][\w]*\.)?([A-Za-z_][\w]*)(?:\])?/i,
    // INSERT INTO table_name
    /INSERT\s+INTO\s+(?:\[)?([A-Za-z_][\w]*\.)?([A-Za-z_][\w]*)(?:\])?/i,
    // UPDATE table_name
    /UPDATE\s+(?:\[)?([A-Za-z_][\w]*\.)?([A-Za-z_][\w]*)(?:\])?/i,
    // DELETE FROM table_name
    /DELETE\s+FROM\s+(?:\[)?([A-Za-z_][\w]*\.)?([A-Za-z_][\w]*)(?:\])?/i,
  ];

  for (const pattern of patterns) {
    const match = sql.match(pattern);
    if (match) {
      // Si hay schema.table, tomar ambos; si no, solo la tabla
      const schema = match[1] ? match[1].replace('.', '') : null;
      const table = match[2];
      return schema ? `${schema}.${table}` : table;
    }
  }

  return null;
}

/**
 * Detecta si una consulta SQL es de tipo SELECT.
 */
export function isSelectQuery(sql: string): boolean {
  const normalized = sql.trim().toUpperCase();
  return normalized.startsWith('SELECT') || normalized.startsWith('WITH');
}

/**
 * Detecta palabras clave que inician una nueva sentencia SQL.
 */
function isStatementStart(word: string): boolean {
  const keywords = [
    'SELECT',
    'INSERT',
    'UPDATE',
    'DELETE',
    'CREATE',
    'ALTER',
    'DROP',
    'TRUNCATE',
    'MERGE',
    'EXEC',
    'EXECUTE',
    'DECLARE',
    'BEGIN',
    'WITH',
    'USE',
    'GO', // SQL Server batch separator
  ];
  return keywords.includes(word.toUpperCase());
}

/**
 * Divide un texto SQL en múltiples sentencias.
 * Soporta separación por punto y coma (;) y también por palabras clave en SQL Server.
 * Maneja correctamente strings entre comillas y comentarios.
 */
export function splitSqlStatements(sql: string): string[] {
  const statements: string[] = [];
  let current = '';
  let inSingleQuote = false;
  let inDoubleQuote = false;
  let inBlockComment = false;
  let inLineComment = false;
  let i = 0;

  // Función auxiliar para agregar sentencia y limpiar
  const pushStatement = () => {
    const trimmed = current.trim();
    if (trimmed.length > 0 && trimmed.toUpperCase() !== 'GO') {
      statements.push(trimmed);
    }
    current = '';
  };

  while (i < sql.length) {
    const char = sql[i];
    const next = sql[i + 1];

    // Manejo de comentarios de línea
    if (!inSingleQuote && !inDoubleQuote && !inBlockComment && char === '-' && next === '-') {
      inLineComment = true;
      current += char;
      i++;
      continue;
    }

    if (inLineComment) {
      current += char;
      if (char === '\n') {
        inLineComment = false;
      }
      i++;
      continue;
    }

    // Manejo de comentarios de bloque
    if (!inSingleQuote && !inDoubleQuote && !inLineComment && char === '/' && next === '*') {
      inBlockComment = true;
      current += char;
      i++;
      continue;
    }

    if (inBlockComment) {
      current += char;
      if (char === '*' && next === '/') {
        current += next;
        i += 2;
        inBlockComment = false;
        continue;
      }
      i++;
      continue;
    }

    // Manejo de comillas simples
    if (char === "'" && !inDoubleQuote) {
      current += char;
      if (inSingleQuote && next === "'") {
        // Comilla simple escapada
        current += next;
        i += 2;
        continue;
      } else {
        inSingleQuote = !inSingleQuote;
        i++;
        continue;
      }
    }

    // Manejo de comillas dobles
    if (char === '"' && !inSingleQuote) {
      current += char;
      if (inDoubleQuote && next === '"') {
        // Comilla doble escapada
        current += next;
        i += 2;
        continue;
      } else {
        inDoubleQuote = !inDoubleQuote;
        i++;
        continue;
      }
    }

    // Separador explícito: punto y coma
    if (char === ';' && !inSingleQuote && !inDoubleQuote) {
      pushStatement();
      i++;
      continue;
    }

    // SQL Server batch separator: GO (en su propia línea)
    if (!inSingleQuote && !inDoubleQuote) {
      const remaining = sql.slice(i);
      const goMatch = remaining.match(/^GO\s*(?:\n|$)/i);
      if (goMatch) {
        pushStatement();
        i += goMatch[0].length;
        continue;
      }
    }

    // Detectar inicio de nueva sentencia (SQL Server sin punto y coma)
    if (!inSingleQuote && !inDoubleQuote && /\s/.test(char)) {
      // Mirar adelante para ver si hay una palabra clave de inicio de sentencia
      let j = i + 1;
      while (j < sql.length && /\s/.test(sql[j])) {
        j++; // Saltar espacios en blanco
      }

      // Extraer la siguiente palabra
      let word = '';
      let k = j;
      while (k < sql.length && /[A-Za-z]/.test(sql[k])) {
        word += sql[k];
        k++;
      }

      // Si es una palabra clave de inicio Y hay contenido previo, dividir
      if (word.length > 0 && isStatementStart(word) && current.trim().length > 0) {
        pushStatement();
        current += char;
        i++;
        continue;
      }
    }

    current += char;
    i++;
  }

  // Agregar la última sentencia si existe
  pushStatement();

  return statements;
}

