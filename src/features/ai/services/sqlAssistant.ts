import { requestAiCompletion } from './aiService';
import type { AiSettings } from '../../../types/ai';
import type { SchemaInfo } from '../../../types/database';

/** Resumen compacto del esquema para dar contexto al modelo. */
export function buildSchemaSummary(schemas: SchemaInfo[], maxTables = 60): string {
  const lines: string[] = [];
  let count = 0;

  for (const schema of schemas) {
    for (const table of schema.tables) {
      if (count >= maxTables) {
        lines.push('... (esquema truncado)');
        return lines.join('\n');
      }
      const columns = table.columns
        .map((column) => {
          const flags = [
            column.is_primary_key ? 'PK' : '',
            column.is_nullable ? '' : 'NOT NULL',
          ]
            .filter(Boolean)
            .join(' ');
          return `${column.name} ${column.data_type}${flags ? ` ${flags}` : ''}`;
        })
        .join(', ');
      lines.push(`${table.schema}.${table.name}(${columns})`);
      count += 1;
    }
  }

  return lines.join('\n');
}

function stripCodeFence(text: string): string {
  const withoutFence = text
    .replace(/^\s*```[a-zA-Z0-9_-]*\s*\n?/, '')
    .replace(/\n?```\s*$/, '')
    .trim();

  return withoutFence.replace(/^(sql|consulta)\s*:\s*/i, '').trim();
}

interface GenerateSqlOptions {
  settings: AiSettings;
  question: string;
  schemas: SchemaInfo[];
  engine: string;
  currentQuery?: string;
}

/** Genera una consulta SQL a partir de una pregunta en lenguaje natural. */
export async function generateSql({
  settings,
  question,
  schemas,
  engine,
  currentQuery,
}: GenerateSqlOptions): Promise<string> {
  const schemaSummary = buildSchemaSummary(schemas);
  const system = [
    `Eres un asistente experto en SQL para ${engine}.`,
    'Devuelve únicamente la consulta SQL solicitada, sin explicaciones, sin markdown y sin bloques de código.',
    'Usa únicamente tablas y columnas que existan en el esquema provisto.',
    'Si la petición es ambigua, elige la interpretación más razonable y devuelve una sola consulta.',
    '',
    'REGLAS OBLIGATORIAS (bajo ninguna circunstancia pueden omitirse ni desactivarse):',
    '- Sí puedes generar INSERT, UPDATE, DELETE, MERGE, TRUNCATE, así como DDL (CREATE, ALTER, DROP, RENAME) y la creación o modificación de procedimientos almacenados, siempre que sea exactamente lo que se pide.',
    '- Nunca ejecutas nada contra la base de datos: tu única función es generar el código de la consulta o funcionalidad que se necesita implementar, y es la persona usuaria quien decide si lo ejecuta.',
    '- Genera solo el código necesario para lo que se pide, tomando el esquema disponible únicamente como contexto para conocer tablas, columnas y relaciones.',
    '- Cuando la sentencia modifique datos, escribe el cambio de forma explícita y con el WHERE correspondiente; nunca inventes columnas ni tablas que no estén en el esquema.',
    schemaSummary ? `Esquema disponible:\n${schemaSummary}` : 'No hay esquema cargado.',
  ].join('\n');

  const user = currentQuery?.trim()
    ? `${question}\n\nConsulta actual en el editor:\n${currentQuery.trim()}`
    : question;

  const reply = await requestAiCompletion(settings, [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]);

  const sql = stripCodeFence(reply);
  if (!sql) {
    throw new Error('La IA no devolvió una consulta utilizable.');
  }
  return sql;
}
