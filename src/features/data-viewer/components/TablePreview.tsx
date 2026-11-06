import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Lock,
  Network,
  Pencil,
  RefreshCw,
  Table2,
  X,
} from 'lucide-react';
import { cn } from '../../../utils/cn';
import { databaseService } from '../../../services/platform/databaseService';
import { useConnectionStore } from '../../connection/stores/useConnectionStore';
import { useSchemaStore } from '../../schema-explorer/stores/useSchemaStore';
import { buildCountRowsSql, buildSelectRowsSql, splitTableName } from '../../../utils/sql';
import {
  buildSqlLiteral,
  buildSqlLiteralFromValue,
  buildUpdateCellSql,
  getCellEditorInfo,
  isReadOnlyColumnType,
  toEditorValue,
  withOriginalOffset,
} from '../../../utils/tableEditing';
import type { ColumnInfo, DbValue, TableInfo } from '../../../types/database';

interface TablePreviewProps {
  tableName: string;
  onOpenErd: (tableName: string) => void;
}

interface EditingCell {
  readonly rowIndex: number;
  readonly columnIndex: number;
}

const PAGE_SIZE_OPTIONS = [25, 50, 100] as const;

function formatCell(value: DbValue): string {
  if (value === null || value === undefined) {
    return 'NULL';
  }

  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  return String(value);
}

export function TablePreview({ tableName, onOpenErd }: TablePreviewProps) {
  const activeConnection = useConnectionStore((state) => state.activeConnection);
  const schemas = useSchemaStore((state) => state.schemas);
  const engine = activeConnection?.db_type ?? 'postgres';

  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<DbValue[][]>([]);
  const [totalRows, setTotalRows] = useState<number | null>(null);
  const [pageSize, setPageSize] = useState<number>(50);
  const [page, setPage] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [executionTimeMs, setExecutionTimeMs] = useState<number | null>(null);
  const [editingCell, setEditingCell] = useState<EditingCell | null>(null);
  const [draftValue, setDraftValue] = useState<string | null>(null);
  const [isSavingCell, setIsSavingCell] = useState(false);
  const [cellError, setCellError] = useState<string | null>(null);
  const committingRef = useRef(false);
  const rowsRequestRef = useRef(0);
  const countRequestRef = useRef(0);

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

  const columnTypes = useMemo(() => {
    const types = new Map<string, string>();
    table?.columns.forEach((column) => types.set(column.name, column.data_type));
    return types;
  }, [table]);

  const tableColumns = useMemo(() => {
    const result = new Map<string, ColumnInfo>();
    table?.columns.forEach((column) => result.set(column.name, column));
    return result;
  }, [table]);

  const primaryKeyColumns = useMemo(
    () => table?.columns.filter((column) => column.is_primary_key) ?? [],
    [table]
  );

  const readOnlyReason = !activeConnection
    ? 'No hay una conexión activa.'
    : !table
      ? 'No se encontró la definición de la tabla en el esquema.'
      : table.is_view
        ? 'Las vistas no se pueden editar desde esta vista de datos.'
        : primaryKeyColumns.length === 0
          ? 'La tabla no tiene clave primaria; no se puede identificar la fila de forma segura.'
          : primaryKeyColumns.some((column) => !columns.includes(column.name))
            ? 'No se pudieron cargar las columnas de la clave primaria.'
            : null;

  const canEditTable = readOnlyReason === null;

  const loadRows = useCallback(async () => {
    if (!activeConnection) {
      setRows([]);
      setColumns([]);
      setError('No hay una conexión activa para consultar esta tabla.');
      return;
    }

    const requestId = ++rowsRequestRef.current;
    setIsLoading(true);
    setError(null);

    try {
      const result = await databaseService.executeQuery(
        activeConnection,
        buildSelectRowsSql(activeConnection.db_type, tableName, pageSize, page * pageSize)
      );

      if (requestId !== rowsRequestRef.current) {
        return;
      }

      setColumns(result.columns);
      setRows(result.rows);
      setExecutionTimeMs(result.execution_time_ms);
    } catch (err: unknown) {
      if (requestId !== rowsRequestRef.current) {
        return;
      }

      setError(err instanceof Error ? err.message : String(err));
      setRows([]);
      setColumns([]);
    } finally {
      if (requestId === rowsRequestRef.current) {
        setIsLoading(false);
      }
    }
  }, [activeConnection, page, pageSize, tableName]);

  const loadCount = useCallback(async () => {
    if (!activeConnection) {
      setTotalRows(null);
      return;
    }

    const requestId = ++countRequestRef.current;

    try {
      const result = await databaseService.executeQuery(
        activeConnection,
        buildCountRowsSql(activeConnection.db_type, tableName)
      );

      if (requestId !== countRequestRef.current) {
        return;
      }

      const rawTotal = result.rows[0]?.[0];
      const parsedTotal = Number(rawTotal);
      setTotalRows(Number.isFinite(parsedTotal) ? parsedTotal : null);
    } catch {
      if (requestId === countRequestRef.current) {
        setTotalRows(null);
      }
    }
  }, [activeConnection, tableName]);

  useEffect(() => {
    setPage(0);
  }, [tableName, pageSize]);

  useEffect(() => {
    void loadRows();
  }, [loadRows]);

  useEffect(() => {
    void loadCount();
  }, [loadCount]);

  // Si cambiamos de página o de tabla, cerramos cualquier edición abierta.
  useEffect(() => {
    committingRef.current = false;
    setEditingCell(null);
    setDraftValue(null);
    setCellError(null);
  }, [page, pageSize, tableName]);

  const handleReload = () => {
    void loadRows();
    void loadCount();
  };

  const isColumnEditable = useCallback(
    (columnName: string) => {
      if (!canEditTable) {
        return false;
      }

      const column = tableColumns.get(columnName);
      return (
        !!column &&
        !column.is_identity &&
        !column.is_computed &&
        !isReadOnlyColumnType(engine, column.data_type)
      );
    },
    [canEditTable, engine, tableColumns]
  );

  const handleCellDoubleClick = useCallback(
    (rowIndex: number, columnIndex: number) => {
      if (editingCell || !isColumnEditable(columns[columnIndex])) {
        return;
      }

      const column = tableColumns.get(columns[columnIndex]);
      const row = rows[rowIndex];

      if (!column || !row) {
        return;
      }

      setEditingCell({ rowIndex, columnIndex });
      setDraftValue(toEditorValue(getCellEditorInfo(engine, column.data_type), row[columnIndex]));
      setCellError(null);
      committingRef.current = false;
    },
    [columns, editingCell, engine, isColumnEditable, rows, tableColumns]
  );

  const cancelEdit = useCallback(() => {
    if (isSavingCell) {
      return;
    }

    committingRef.current = false;
    setEditingCell(null);
    setDraftValue(null);
    setCellError(null);
  }, [isSavingCell]);

  const commitEdit = async (valueOverride?: string | null) => {
    if (!editingCell || committingRef.current || isSavingCell || !activeConnection || !table) {
      return;
    }

    const { rowIndex, columnIndex } = editingCell;
    const columnName = columns[columnIndex];
    const column = tableColumns.get(columnName);
    const row = rows[rowIndex];

    if (!column || !row) {
      return;
    }

    const value = valueOverride === undefined ? draftValue : valueOverride;
    const info = getCellEditorInfo(engine, column.data_type);
    const literalValue =
      info.kind === 'datetimeOffset' ? withOriginalOffset(value, row[columnIndex]) : value;

    let literal: string;
    let keys;

    try {
      literal = buildSqlLiteral(engine, info, literalValue);
      keys = primaryKeyColumns.map((primaryKey) => {
        const keyIndex = columns.indexOf(primaryKey.name);
        const keyValue = keyIndex === -1 ? undefined : row[keyIndex];

        if (keyValue === null || keyValue === undefined) {
          throw new Error(
            'No se puede identificar la fila porque la clave primaria contiene NULL.'
          );
        }

        const keyInfo = getCellEditorInfo(engine, primaryKey.data_type);

        return {
          column: primaryKey.name,
          literal: buildSqlLiteralFromValue(engine, keyInfo, keyValue),
        };
      });
    } catch (err: unknown) {
      setCellError(err instanceof Error ? err.message : String(err));
      return;
    }

    setIsSavingCell(true);
    committingRef.current = true;
    setCellError(null);

    try {
      await databaseService.executeQuery(
        activeConnection,
        buildUpdateCellSql(engine, tableName, columnName, literal, keys)
      );

      setEditingCell(null);
      setDraftValue(null);
      await loadRows();
    } catch (err: unknown) {
      setCellError(err instanceof Error ? err.message : String(err));
    } finally {
      committingRef.current = false;
      setIsSavingCell(false);
    }
  };

  const renderCellEditor = (column: ColumnInfo) => {
    const info = getCellEditorInfo(engine, column.data_type);
    const inputClass =
      'h-7 min-w-0 flex-1 rounded border border-outline-variant/50 bg-surface-container-lowest px-2 text-[12px] font-mono text-on-surface not-italic focus:outline-none focus:border-primary disabled:opacity-60';

    const saveButton = (
      <button
        type="button"
        title="Guardar (Enter)"
        disabled={isSavingCell}
        onClick={() => void commitEdit()}
        className="p-1 rounded text-secondary hover:bg-surface-container-high disabled:opacity-50 transition-colors shrink-0"
      >
        {isSavingCell ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={2} />
        ) : (
          <Check className="w-3.5 h-3.5" strokeWidth={2} />
        )}
      </button>
    );

    const cancelButton = (
      <button
        type="button"
        title="Cancelar (Esc)"
        disabled={isSavingCell}
        onClick={cancelEdit}
        className="p-1 rounded text-outline hover:bg-surface-container-high hover:text-on-surface disabled:opacity-50 transition-colors shrink-0"
      >
        <X className="w-3.5 h-3.5" strokeWidth={2} />
      </button>
    );

    if (info.kind === 'boolean') {
      return (
        <div
          className="flex items-center gap-1 min-w-[140px]"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              cancelEdit();
            }
          }}
        >
          <select
            autoFocus
            value={
              draftValue === null
                ? column.is_nullable
                  ? 'null'
                  : 'false'
                : draftValue === 'true'
                  ? 'true'
                  : 'false'
            }
            disabled={isSavingCell}
            onChange={(event) => {
              const next = event.target.value;

              if (next === 'null') {
                void commitEdit(null);
                return;
              }

              setDraftValue(next);
              void commitEdit(next);
            }}
            className={inputClass}
          >
            <option value="true">{engine === 'sqlserver' ? '1 (true)' : 'true'}</option>
            <option value="false">{engine === 'sqlserver' ? '0 (false)' : 'false'}</option>
            {column.is_nullable && <option value="null">NULL</option>}
          </select>
          {isSavingCell && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary shrink-0" />}
          {cancelButton}
        </div>
      );
    }

    const renderInput = () => {
      switch (info.kind) {
        case 'integer':
          return (
            <input
              autoFocus
              type="number"
              step="1"
              value={draftValue ?? ''}
              disabled={isSavingCell}
              onChange={(event) => setDraftValue(event.target.value)}
              className={inputClass}
            />
          );
        case 'decimal':
          return (
            <input
              autoFocus
              type="number"
              step="any"
              value={draftValue ?? ''}
              disabled={isSavingCell}
              onChange={(event) => setDraftValue(event.target.value)}
              className={inputClass}
            />
          );
        case 'date':
          return (
            <input
              autoFocus
              type="date"
              value={draftValue ?? ''}
              disabled={isSavingCell}
              onChange={(event) => setDraftValue(event.target.value)}
              className={inputClass}
            />
          );
        case 'datetime':
        case 'datetimeOffset':
          return (
            <input
              autoFocus
              type="datetime-local"
              step="1"
              value={draftValue ?? ''}
              disabled={isSavingCell}
              onChange={(event) => setDraftValue(event.target.value)}
              className={inputClass}
            />
          );
        case 'time':
          return (
            <input
              autoFocus
              type="time"
              step="1"
              value={draftValue ?? ''}
              disabled={isSavingCell}
              onChange={(event) => setDraftValue(event.target.value)}
              className={inputClass}
            />
          );
        case 'binary':
          return (
            <input
              autoFocus
              type="text"
              value={draftValue ?? ''}
              placeholder="0x..."
              disabled={isSavingCell}
              onChange={(event) => setDraftValue(event.target.value)}
              className={inputClass}
            />
          );
        default:
          return (
            <input
              autoFocus
              type="text"
              value={draftValue ?? ''}
              disabled={isSavingCell}
              onChange={(event) => setDraftValue(event.target.value)}
              className={inputClass}
            />
          );
      }
    };

    return (
      <div
        className="flex items-center gap-1 min-w-[190px]"
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            void commitEdit();
          } else if (event.key === 'Escape') {
            event.preventDefault();
            cancelEdit();
          }
        }}
      >
        {renderInput()}
        {column.is_nullable && (
          <button
            type="button"
            title="Establecer NULL"
            disabled={isSavingCell}
            onClick={() => void commitEdit(null)}
            className="px-1.5 py-1 rounded text-[10px] font-mono text-outline hover:bg-surface-container-high hover:text-on-surface disabled:opacity-50 transition-colors shrink-0"
          >
            NULL
          </button>
        )}
        {saveButton}
        {cancelButton}
      </div>
    );
  };

  const totalPages = totalRows === null ? null : Math.max(1, Math.ceil(totalRows / pageSize));
  const canGoBack = page > 0;
  const canGoForward =
    totalPages !== null ? page + 1 < totalPages : rows.length === pageSize;

  const startRow = rows.length === 0 ? 0 : page * pageSize + 1;
  const endRow = page * pageSize + rows.length;
  const paginationSummary =
    totalRows === null
      ? `${startRow}-${endRow}`
      : `${startRow}-${endRow} de ${totalRows.toLocaleString('en-US')}`;

  return (
    <div className="flex-1 flex flex-col min-h-0" id="view-tab-table">
      <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20 mb-3 shrink-0 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-tertiary/15 border border-tertiary/30 text-tertiary flex items-center justify-center shrink-0">
            <Table2 className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-white truncate">{tableName}</h2>
            <p className="text-[11px] font-mono text-outline truncate">
              {activeConnection
                ? `${activeConnection.name} · ${activeConnection.database}`
                : 'Sin conexión activa'}
            </p>
          </div>

          <button
            type="button"
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright border border-outline-variant/30 text-primary text-[12px] font-medium transition-colors shrink-0 ml-1"
            id="btn-switch-to-erd"
            title="Ver diagrama ERD de esta tabla"
            onClick={() => onOpenErd(tableName)}
          >
            <Network className="w-4 h-4" strokeWidth={1.75} />
            <span>Ver ERD</span>
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {canEditTable ? (
            <span
              className="flex items-center gap-1 text-[11px] text-outline"
              title="Doble clic sobre una celda para editarla"
            >
              <Pencil className="w-3.5 h-3.5" strokeWidth={1.75} />
              Doble clic para editar
            </span>
          ) : (
            <span
              className="flex items-center gap-1 text-[11px] text-outline"
              title={readOnlyReason ?? undefined}
            >
              <Lock className="w-3.5 h-3.5" strokeWidth={1.75} />
              Solo lectura
            </span>
          )}
          {isLoading && (
            <span className="flex items-center gap-1.5 text-[11px] font-mono text-outline">
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" strokeWidth={1.75} />
              Cargando
            </span>
          )}
          {!isLoading && executionTimeMs !== null && rows.length > 0 && (
            <span className="text-[11px] font-mono text-outline">{executionTimeMs} ms</span>
          )}
          <button
            type="button"
            aria-label="Recargar datos"
            title="Recargar"
            onClick={handleReload}
            className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface-variant hover:text-on-surface transition-colors flex items-center justify-center border border-outline-variant/30 shadow-sm"
            id="btn-table-reload"
          >
            <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      {cellError && (
        <div
          className="flex items-start gap-2 p-2.5 mb-3 rounded-lg bg-surface-container text-error font-mono text-[11px] shrink-0"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
          <span className="break-words">{cellError}</span>
        </div>
      )}

      <div className="flex-1 rounded-xl border border-outline-variant/30 overflow-auto bg-surface-container-low/60 flex flex-col min-h-0">
        {error && (
          <div className="flex items-start gap-2 p-3 m-3 rounded-lg bg-surface-container text-error font-mono text-[12px]" role="alert">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
            <span className="break-words">{error}</span>
          </div>
        )}

        {!error && rows.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-on-surface-variant">
            <Table2 className="w-8 h-8 text-outline/50" strokeWidth={1.5} />
            <p className="text-[13px]">
              {totalRows === 0 ? 'La tabla no tiene filas.' : 'No hay datos para mostrar.'}
            </p>
          </div>
        )}

        {!error && columns.length > 0 && (
          <table className="w-full border-collapse text-[12.5px] font-mono" id="data-table">
            <thead className="sticky top-0 z-10">
              <tr className="bg-surface-container text-left text-on-surface-variant">
                {columns.map((column) => (
                  <th
                    key={column}
                    className="px-4 py-2.5 font-medium border-b border-outline-variant/30 whitespace-nowrap"
                  >
                    <span className="block text-on-surface-variant">{column}</span>
                    {columnTypes.get(column) && (
                      <span className="block text-[10px] text-outline font-normal">
                        {columnTypes.get(column)}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {rows.map((row, rowIndex) => (
                <tr
                  key={`row-${rowIndex}`}
                  className="hover:bg-surface-container/40 transition-colors"
                  data-row-id={rowIndex}
                >
                  {columns.map((column, columnIndex) => {
                    const value = row[columnIndex];
                    const isNull = value === null || value === undefined;
                    const columnInfo = tableColumns.get(column);
                    const isEditing =
                      editingCell?.rowIndex === rowIndex &&
                      editingCell.columnIndex === columnIndex;
                    const editable = isColumnEditable(column);

                    return (
                      <td
                        key={`${column}-${columnIndex}`}
                        className={cn(
                          'px-4 py-2 whitespace-nowrap',
                          isEditing
                            ? 'max-w-none'
                            : cn(
                                'max-w-[420px] truncate',
                                isNull ? 'text-outline italic' : 'text-on-surface'
                              ),
                          editable && !isEditing && 'cursor-cell'
                        )}
                        title={
                          isEditing
                            ? undefined
                            : `${isNull ? 'NULL' : formatCell(value)}${
                                editable ? ' · Doble clic para editar' : ''
                              }`
                        }
                        onDoubleClick={() => handleCellDoubleClick(rowIndex, columnIndex)}
                      >
                        {isEditing && columnInfo
                          ? renderCellEditor(columnInfo)
                          : formatCell(value)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between px-2 text-[12px] text-on-surface-variant select-none border-t border-outline-variant/20 pt-2 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-outline">Filas por página:</span>
            <select
              value={pageSize}
              onChange={(event) => setPageSize(Number(event.target.value))}
              className="appearance-none bg-surface-container-high border border-outline-variant/30 rounded-lg px-2.5 py-1 text-on-surface text-[12px] font-mono leading-6 focus:outline-none cursor-pointer"
            >
              {PAGE_SIZE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <span className="text-outline-variant/60">•</span>
          <span className="font-mono text-outline" id="pagination-summary">
            {paginationSummary}
          </span>
        </div>

        <div className="flex items-center gap-1 font-mono">
          {totalPages !== null && (
            <span className="text-[11px] text-outline mr-1">
              Página {page + 1} de {totalPages}
            </span>
          )}
          <button
            type="button"
            aria-label="Página anterior"
            className="p-1 rounded-lg hover:bg-surface-container-highest text-outline disabled:opacity-40"
            disabled={!canGoBack}
            onClick={() => setPage((current) => Math.max(0, current - 1))}
          >
            <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label="Página siguiente"
            className="p-1 rounded-lg hover:bg-surface-container-highest text-on-surface-variant hover:text-white disabled:opacity-40"
            disabled={!canGoForward}
            onClick={() => setPage((current) => current + 1)}
          >
            <ChevronRight className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );
}
