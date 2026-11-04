import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Network,
  RefreshCw,
  Table2,
} from 'lucide-react';
import { cn } from '../../../utils/cn';
import { databaseService } from '../../../services/platform/databaseService';
import { useConnectionStore } from '../../connection/stores/useConnectionStore';
import { useSchemaStore } from '../../schema-explorer/stores/useSchemaStore';
import { buildCountRowsSql, buildSelectRowsSql, splitTableName } from '../../../utils/sql';
import type { DbValue, TableInfo } from '../../../types/database';

interface TablePreviewProps {
  tableName: string;
  onOpenErd: (tableName: string) => void;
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

  const [columns, setColumns] = useState<string[]>([]);
  const [rows, setRows] = useState<DbValue[][]>([]);
  const [totalRows, setTotalRows] = useState<number | null>(null);
  const [pageSize, setPageSize] = useState<number>(50);
  const [page, setPage] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [executionTimeMs, setExecutionTimeMs] = useState<number | null>(null);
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

  const handleReload = () => {
    void loadRows();
    void loadCount();
  };

  const totalPages = totalRows === null ? null : Math.max(1, Math.ceil(totalRows / pageSize));
  const canGoBack = page > 0;
  const canGoForward =
    totalPages !== null
      ? page + 1 < totalPages
      : rows.length === pageSize;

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

                    return (
                      <td
                        key={`${column}-${columnIndex}`}
                        className={cn(
                          'px-4 py-2 whitespace-nowrap max-w-[420px] truncate',
                          isNull ? 'text-outline italic' : 'text-on-surface'
                        )}
                        title={isNull ? 'NULL' : formatCell(value)}
                      >
                        {formatCell(value)}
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
