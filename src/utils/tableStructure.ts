import type { DatabaseType, TableInfo } from '../types/database';
import { qualifiedTableName, quoteIdentifier } from './sql';

export interface ColumnDraft {
  readonly key: string;
  readonly originalName: string | null;
  name: string;
  data_type: string;
  is_nullable: boolean;
  default_value: string;
}

export interface StructurePlan {
  readonly statements: string[];
  readonly warnings: string[];
}

export function columnsToDrafts(table: TableInfo): ColumnDraft[] {
  return table.columns.map((column) => ({
    key: `${table.schema}.${table.name}.${column.name}`,
    originalName: column.name,
    name: column.name,
    data_type: column.data_type,
    is_nullable: column.is_nullable,
    default_value: column.default_value ?? '',
  }));
}

export function createEmptyDraft(): ColumnDraft {
  return {
    key: `new.${Date.now()}.${Math.random().toString(36).slice(2, 8)}`,
    originalName: null,
    name: '',
    data_type: '',
    is_nullable: true,
    default_value: '',
  };
}

function normalizeType(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase();
}

function normalizeDefault(value: string): string {
  return value.trim();
}

/**
 * Calcula las sentencias ALTER TABLE necesarias para pasar del esquema actual a
 * los borradores editados. No se pierde información: los cambios de nombre se
 * emiten como RENAME y sólo se hace DROP de las columnas eliminadas.
 */
export function buildStructurePlan(
  engine: DatabaseType,
  table: TableInfo,
  drafts: readonly ColumnDraft[]
): StructurePlan {
  const target = qualifiedTableName(engine, `${table.schema}.${table.name}`);
  const statements: string[] = [];
  const warnings: string[] = [];

  const originalByName = new Map(table.columns.map((column) => [column.name, column]));
  const keptNames = new Set(drafts.map((draft) => draft.originalName).filter(Boolean) as string[]);

  const removed = table.columns.filter((column) => !keptNames.has(column.name));
  const existing = drafts.filter((draft) => draft.originalName !== null);
  const added = drafts.filter((draft) => draft.originalName === null);

  removed.forEach((column) => {
    statements.push(`ALTER TABLE ${target} DROP COLUMN ${quoteIdentifier(engine, column.name)};`);
  });

  existing.forEach((draft) => {
    const original = draft.originalName ? originalByName.get(draft.originalName) : undefined;

    if (!original) {
      return;
    }

    const column = quoteIdentifier(engine, original.name);
    const nameChanged = draft.name !== original.name;
    const typeChanged = normalizeType(draft.data_type) !== normalizeType(original.data_type);
    const nullabilityChanged = draft.is_nullable !== original.is_nullable;
    const originalDefault = normalizeDefault(original.default_value ?? '');
    const draftDefault = normalizeDefault(draft.default_value);
    const defaultChanged = draftDefault !== originalDefault;

    if (nameChanged) {
      const newName = quoteIdentifier(engine, draft.name);

      if (engine === 'sqlserver') {
        const qualified = `${quoteIdentifier(engine, table.schema)}.${quoteIdentifier(engine, table.name)}.${column}`;
        statements.push(`EXEC sp_rename '${qualified}', '${draft.name.replace(/'/g, "''")}', 'COLUMN';`);
      } else {
        statements.push(`ALTER TABLE ${target} RENAME COLUMN ${column} TO ${newName};`);
      }
    }

    const currentColumn = quoteIdentifier(engine, draft.name);

    if (engine === 'sqlserver') {
      if (typeChanged || nullabilityChanged) {
        const resultingType = typeChanged ? draft.data_type : original.data_type;
        statements.push(
          `ALTER TABLE ${target} ALTER COLUMN ${currentColumn} ${resultingType} ${
            draft.is_nullable ? 'NULL' : 'NOT NULL'
          };`
        );
      }
    } else {
      if (typeChanged) {
        statements.push(`ALTER TABLE ${target} ALTER COLUMN ${currentColumn} TYPE ${draft.data_type};`);
      }

      if (nullabilityChanged) {
        statements.push(
          `ALTER TABLE ${target} ALTER COLUMN ${currentColumn} ${
            draft.is_nullable ? 'DROP NOT NULL' : 'SET NOT NULL'
          };`
        );
      }
    }

    if (defaultChanged) {
      if (draftDefault === '') {
        if (engine === 'sqlserver') {
          warnings.push(
            `Eliminar el default de ${draft.name} requiere el nombre del constraint en SQL Server.`
          );
        } else {
          statements.push(`ALTER TABLE ${target} ALTER COLUMN ${currentColumn} DROP DEFAULT;`);
        }
      } else if (engine === 'sqlserver') {
        const constraint = quoteIdentifier(engine, `df_${table.name}_${draft.name}`);
        statements.push(
          `ALTER TABLE ${target} ADD CONSTRAINT ${constraint} DEFAULT (${draftDefault}) FOR ${currentColumn};`
        );
      } else {
        statements.push(`ALTER TABLE ${target} ALTER COLUMN ${currentColumn} SET DEFAULT ${draftDefault};`);
      }
    }
  });

  added.forEach((draft) => {
    const column = quoteIdentifier(engine, draft.name);
    const nullability = draft.is_nullable ? 'NULL' : 'NOT NULL';
    const defaultValue = normalizeDefault(draft.default_value);

    if (engine === 'sqlserver') {
      statements.push(
        `ALTER TABLE ${target} ADD ${column} ${draft.data_type} ${nullability};`
      );

      if (defaultValue !== '') {
        const constraint = quoteIdentifier(engine, `df_${table.name}_${draft.name}`);
        statements.push(
          `ALTER TABLE ${target} ADD CONSTRAINT ${constraint} DEFAULT (${defaultValue}) FOR ${column};`
        );
      }

      return;
    }

    const suffix = defaultValue === '' ? '' : ` DEFAULT ${defaultValue}`;
    statements.push(`ALTER TABLE ${target} ADD COLUMN ${column} ${draft.data_type} ${nullability}${suffix};`);
  });

  return { statements, warnings };
}
