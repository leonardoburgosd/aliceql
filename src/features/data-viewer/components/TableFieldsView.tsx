import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Braces,
  Check,
  Copy,
  Database,
  Loader2,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import { cn } from '../../../utils/cn';
import { useSchemaStore } from '../../schema-explorer/stores/useSchemaStore';
import { useConnectionStore } from '../../connection/stores/useConnectionStore';
import { QueryResultPanel } from './QueryResultPanel';
import { useSqlExecution } from '../hooks/useSqlExecution';
import { buildFieldsSql, splitTableName } from '../../../utils/sql';
import {
  buildStructurePlan,
  columnsToDrafts,
  createEmptyDraft,
  type ColumnDraft,
} from '../../../utils/tableStructure';
import type { TableInfo } from '../../../types/database';

interface TableFieldsViewProps {
  tableName: string;
}

function columnsSignature(table: TableInfo | undefined): string {
  if (!table) {
    return '';
  }

  return [
    table.schema,
    table.name,
    table.is_view,
    ...table.columns.map(
      (column) => `${column.name}:${column.data_type}:${column.is_nullable}:${column.default_value ?? ''}`
    ),
  ].join('|');
}

export function TableFieldsView({ tableName }: TableFieldsViewProps) {
  const schemas = useSchemaStore((state) => state.schemas);
  const fetchSchema = useSchemaStore((state) => state.fetchSchema);
  const activeConnection = useConnectionStore((state) => state.activeConnection);

  const [drafts, setDrafts] = useState<ColumnDraft[]>([]);
  const [showSql, setShowSql] = useState(false);
  const [hasCopied, setHasCopied] = useState(false);
  const { feedback, isRunning, run, reset } = useSqlExecution();

  const table = useMemo<TableInfo | undefined>(() => {
    const target = splitTableName(tableName);

    for (const schema of schemas) {
      const match = schema.tables.find(
        (candidate) => candidate.schema === target.schema && candidate.name === target.table
      );

      if (match) {
        return match;
      }
    }

    return undefined;
  }, [schemas, tableName]);

  const signature = columnsSignature(table);

  useEffect(() => {
    setDrafts(table ? columnsToDrafts(table) : []);
  }, [signature, table]);

  const engine = activeConnection?.db_type ?? 'postgres';
  const isReadOnly = !table || table.is_view || !activeConnection;

  const plan = useMemo(() => {
    if (!table || table.is_view) {
      return { statements: [] as string[], warnings: [] as string[] };
    }

    return buildStructurePlan(engine, table, drafts);
  }, [drafts, engine, table]);

  const fieldSql = useMemo(
    () => (table ? buildFieldsSql(engine, table) : ''),
    [engine, table]
  );

  const effectiveSql = plan.statements.length > 0 ? plan.statements.join('\n\n') : fieldSql;

  const validationError = useMemo(() => {
    if (drafts.length === 0) {
      return 'La tabla necesita al menos una columna.';
    }

    const emptyName = drafts.find((draft) => draft.name.trim() === '');
    if (emptyName) {
      return 'Todas las columnas necesitan un nombre.';
    }

    const emptyType = drafts.find((draft) => draft.data_type.trim() === '');
    if (emptyType) {
      return `La columna "${emptyType.name}" necesita un tipo de dato.`;
    }

    const names = drafts.map((draft) => draft.name.trim().toLowerCase());
    const duplicated = names.find((name, index) => names.indexOf(name) !== index);
    if (duplicated) {
      return `El nombre "${duplicated}" está repetido.`;
    }

    return null;
  }, [drafts]);

  const hasChanges = plan.statements.length > 0;
  const canApply = hasChanges && !validationError && !isRunning && !isReadOnly;

  const updateDraft = (key: string, changes: Partial<ColumnDraft>) => {
    setDrafts((current) =>
      current.map((draft) => (draft.key === key ? { ...draft, ...changes } : draft))
    );
  };

  const handleAddColumn = () => {
    setDrafts((current) => [...current, createEmptyDraft()]);
    setShowSql(true);
  };

  const handleRemoveColumn = (key: string) => {
    setDrafts((current) => current.filter((draft) => draft.key !== key));
  };

  const handleDiscard = () => {
    setDrafts(table ? columnsToDrafts(table) : []);
    reset();
  };

  const handleCopy = async () => {
    if (!effectiveSql) {
      return;
    }

    try {
      await navigator.clipboard.writeText(effectiveSql);
      setHasCopied(true);
      window.setTimeout(() => setHasCopied(false), 1500);
    } catch {
      setHasCopied(false);
    }
  };

  const handleApply = async () => {
    if (!activeConnection || !table || plan.statements.length === 0) {
      return;
    }

    const succeeded = await run(plan.statements);

    if (succeeded) {
      await fetchSchema(activeConnection);
    }
  };

  const handleRunSql = async () => {
    if (!activeConnection) {
      return;
    }

    const statements = hasChanges ? plan.statements : [fieldSql];
    const succeeded = await run(statements);

    if (succeeded && hasChanges) {
      await fetchSchema(activeConnection);
    }
  };

  if (!table) {
    return (
      <div
        className="flex-1 flex flex-col items-center justify-center gap-2 text-on-surface-variant"
        id="view-tab-fields"
      >
        <Braces className="w-10 h-10 text-outline/50" strokeWidth={1.5} />
        <p className="text-[13px]">
          No se encontró <span className="font-mono">{tableName}</span> en el esquema actual.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-0" id="view-tab-fields">
      <div className="flex items-start justify-between pb-3 border-b border-outline-variant/20 mb-3 shrink-0 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-secondary/15 border border-secondary/30 text-secondary flex items-center justify-center shrink-0">
            <Braces className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-white truncate">
              Estructura: {table.schema}.{table.name}
            </h2>
            <p className="text-[11px] font-mono text-outline truncate">
              {drafts.length} campo{drafts.length === 1 ? '' : 's'}
              {table.is_view ? ' · vista (solo lectura)' : ''}
              {hasChanges ? ` · ${plan.statements.length} cambio${plan.statements.length === 1 ? '' : 's'} sin aplicar` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright border border-outline-variant/30 text-on-surface text-[12px] font-medium transition-colors"
            id="btn-copy-fields-sql"
          >
            {hasCopied ? (
              <Check className="w-4 h-4 text-secondary" strokeWidth={1.75} />
            ) : (
              <Copy className="w-4 h-4 text-outline" strokeWidth={1.75} />
            )}
            <span>{hasCopied ? 'Copiado' : 'Copiar SQL'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSql((current) => !current)}
            className={cn(
              'flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[12px] font-medium transition-colors',
              showSql
                ? 'bg-secondary/15 border-secondary/40 text-secondary'
                : 'bg-surface-container-high hover:bg-surface-bright border-outline-variant/30 text-on-surface'
            )}
            id="btn-toggle-fields-sql"
          >
            <Database className="w-4 h-4" strokeWidth={1.75} />
            <span>SQL</span>
          </button>

          <button
            type="button"
            onClick={handleDiscard}
            disabled={!hasChanges || isRunning}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright border border-outline-variant/30 text-on-surface-variant text-[12px] font-medium transition-colors disabled:opacity-40"
            id="btn-discard-structure"
          >
            <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
            <span>Descartar</span>
          </button>

          <button
            type="button"
            onClick={() => void handleApply()}
            disabled={!canApply}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary/20 hover:bg-primary/30 border border-primary/40 text-primary text-[12px] font-semibold transition-colors disabled:opacity-40 disabled:hover:bg-primary/20"
            id="btn-apply-structure"
          >
            {isRunning ? (
              <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
            ) : (
              <Check className="w-4 h-4" strokeWidth={2} />
            )}
            <span>{isRunning ? 'Aplicando' : 'Aplicar cambios'}</span>
          </button>
        </div>
      </div>

      {validationError && hasChanges && (
        <div className="flex items-center gap-2 p-2 mb-2 rounded-lg bg-surface-container text-on-surface-variant text-[12px] shrink-0">
          <AlertCircle className="w-4 h-4 shrink-0 text-tertiary" strokeWidth={1.75} />
          <span>{validationError}</span>
        </div>
      )}

      {plan.warnings.length > 0 && (
        <div className="flex items-start gap-2 p-2 mb-2 rounded-lg bg-surface-container text-on-surface-variant text-[12px] shrink-0">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-tertiary" strokeWidth={1.75} />
          <span>{plan.warnings.join(' ')}</span>
        </div>
      )}

      <div
        className={cn(
          'flex-1 min-h-0 overflow-auto rounded-xl border border-outline-variant/30 bg-surface-container-low/60',
          isReadOnly && 'opacity-90'
        )}
      >
        <div className="grid grid-cols-[minmax(140px,1fr)_minmax(140px,1fr)_minmax(140px,1fr)_70px_48px_40px] gap-2 px-3 py-2 bg-surface-container text-[11px] uppercase tracking-wide text-on-surface-variant font-medium sticky top-0 z-10 border-b border-outline-variant/30">
          <span>Nombre</span>
          <span>Tipo</span>
          <span>Default</span>
          <span className="text-center">Null</span>
          <span className="text-center">PK</span>
          <span />
        </div>

        <div className="divide-y divide-outline-variant/15">
          {drafts.map((draft) => {
            const isPrimaryKey = table.columns.some(
              (column) => column.name === draft.originalName && column.is_primary_key
            );

            return (
              <div
                key={draft.key}
                className="grid grid-cols-[minmax(140px,1fr)_minmax(140px,1fr)_minmax(140px,1fr)_70px_48px_40px] gap-2 px-3 py-1.5 items-center hover:bg-surface-container/30"
                data-column={draft.name}
              >
                <input
                  type="text"
                  value={draft.name}
                  disabled={isReadOnly}
                  spellCheck={false}
                  onChange={(event) => updateDraft(draft.key, { name: event.target.value })}
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-md px-2 py-1 text-[12px] font-mono text-on-surface focus:border-primary/60 focus:outline-none disabled:opacity-60"
                />
                <input
                  type="text"
                  value={draft.data_type}
                  disabled={isReadOnly}
                  spellCheck={false}
                  onChange={(event) => updateDraft(draft.key, { data_type: event.target.value })}
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-md px-2 py-1 text-[12px] font-mono text-on-surface focus:border-primary/60 focus:outline-none disabled:opacity-60"
                />
                <input
                  type="text"
                  value={draft.default_value}
                  disabled={isReadOnly}
                  spellCheck={false}
                  placeholder="—"
                  onChange={(event) => updateDraft(draft.key, { default_value: event.target.value })}
                  className="w-full bg-surface-container-low border border-outline-variant/30 rounded-md px-2 py-1 text-[12px] font-mono text-on-surface placeholder:text-outline/60 focus:border-primary/60 focus:outline-none disabled:opacity-60"
                />

                <div className="flex justify-center">
                  <button
                    type="button"
                    disabled={isReadOnly}
                    aria-label={`Alternar nulabilidad de ${draft.name || 'columna'}`}
                    aria-pressed={draft.is_nullable}
                    onClick={() => updateDraft(draft.key, { is_nullable: !draft.is_nullable })}
                    className={cn(
                      'w-4 h-4 rounded border flex items-center justify-center transition-colors disabled:opacity-60',
                      draft.is_nullable
                        ? 'bg-primary border-primary text-on-primary'
                        : 'border-outline-variant/60'
                    )}
                  >
                    {draft.is_nullable && <Check className="w-3 h-3" strokeWidth={3} />}
                  </button>
                </div>

                <div className="flex justify-center">
                  {isPrimaryKey ? (
                    <span
                      title="Parte de la clave primaria (solo lectura)"
                      className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-tertiary/15 text-tertiary border border-tertiary/30"
                    >
                      PK
                    </span>
                  ) : (
                    <span className="text-outline/40 text-[11px]">—</span>
                  )}
                </div>

                <div className="flex justify-center">
                  <button
                    type="button"
                    disabled={isReadOnly}
                    aria-label={`Eliminar columna ${draft.name || 'nueva'}`}
                    title="Eliminar columna"
                    onClick={() => handleRemoveColumn(draft.key)}
                    className="p-1 rounded-md hover:bg-surface-container-highest text-outline hover:text-error transition-colors disabled:opacity-40"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.75} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {!isReadOnly && (
          <div className="p-2 border-t border-outline-variant/20">
            <button
              type="button"
              onClick={handleAddColumn}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-surface-container text-on-surface-variant hover:text-on-surface text-[12px] font-medium transition-colors"
              id="btn-add-column"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2} />
              Añadir columna
            </button>
          </div>
        )}
      </div>

      {showSql && (
        <div className="mt-3 shrink-0 max-h-[45%] flex flex-col rounded-xl border border-outline-variant/30 bg-surface-container-lowest/80 overflow-hidden">
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-outline-variant/20 bg-surface-container">
            <span className="text-[11px] uppercase tracking-wide text-on-surface-variant font-medium">
              {hasChanges ? 'SQL que se ejecutará' : 'SQL de los campos'}
            </span>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-outline">{engine}</span>
              <button
                type="button"
                onClick={() => void handleRunSql()}
                disabled={isRunning || isReadOnly}
                title="Ejecutar el código SQL"
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-secondary/15 hover:bg-secondary/25 border border-secondary/40 text-secondary text-[11px] font-medium transition-colors disabled:opacity-40"
                id="btn-run-fields-sql"
              >
                {isRunning ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
                ) : (
                  <Play className="w-3.5 h-3.5" strokeWidth={1.75} />
                )}
                <span>Ejecutar</span>
              </button>
            </div>
          </div>
          <pre
            className="p-3 overflow-auto font-mono text-[12px] leading-5 text-on-surface whitespace-pre"
            id="fields-sql-code"
          >
            <code>{effectiveSql}</code>
          </pre>
        </div>
      )}

      <QueryResultPanel feedback={feedback} className="mt-3 shrink-0 max-h-[40%]" />
    </div>
  );
}
