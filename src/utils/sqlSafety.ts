/**
 * Palabras clave de sentencias que modifican datos o estructura.
 * `REPLACE` no se incluye porque también es una función de cadena habitual.
 */
const MODIFYING_KEYWORDS =
  /\b(?:insert|update|delete|merge|truncate|drop|alter|create|upsert|rename|grant|revoke)\b/i;

/** Quita comentarios, cadenas y identificadores entrecomillados para no dar falsos positivos. */
function stripLiteralsAndComments(sql: string): string {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n]*/g, ' ')
    .replace(/'(?:[^']|'')*'/g, "''")
    .replace(/"(?:[^"]|"")*"/g, '""')
    .replace(/\[(?:[^\]]|\]\])*\]/g, '[]');
}

/**
 * Indica si el SQL contiene alguna operación que modifica información o
 * estructura de la base de datos (DML, DDL o cambios en procedimientos).
 */
export function isModifyingSql(sql: string): boolean {
  if (!sql.trim()) {
    return false;
  }

  return MODIFYING_KEYWORDS.test(stripLiteralsAndComments(sql));
}
