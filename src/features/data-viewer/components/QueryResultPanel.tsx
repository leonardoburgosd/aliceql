import { useState, useRef, useEffect, type MouseEvent as ReactMouseEvent } from 'react';
import { AlertCircle, CheckCircle2, ChevronDown, Loader2, X } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { extractTableName } from '../../../utils/sqlParser';
import type { ExecutionFeedback } from '../hooks/useSqlExecution';
import type { DbValue, QueryResultWithMeta } from '../../../types/database';

interface QueryResultPanelProps {
  feedback: ExecutionFeedback;
  className?: string;
}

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

export function QueryResultPanel({ feedback, className }: QueryResultPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [height, setHeight] = useState(300); // altura por defecto
  const [isResizing, setIsResizing] = useState(false);
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  
  const MIN_HEIGHT = 150;
  const MAX_HEIGHT = 600;

  useEffect(() => {
    if (feedback.status === 'success' && feedback.results.length > 0) {
      setIsCollapsed(false);
      setActiveTabIndex(0);
    }
  }, [feedback.status, feedback.results.length]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing || !panelRef.current) return;

      const panel = panelRef.current;
      const rect = panel.getBoundingClientRect();
      const newHeight = rect.bottom - e.clientY;

      if (newHeight >= MIN_HEIGHT && newHeight <= MAX_HEIGHT) {
        setHeight(newHeight);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    if (isResizing) {
      document.body.style.cursor = 'row-resize';
      document.body.style.userSelect = 'none';
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  const handleResizeStart = (e: ReactMouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  if (feedback.status === 'idle' || isCollapsed) {
    return isCollapsed ? (
      <button
        type="button"
        onClick={() => setIsCollapsed(false)}
        className="flex items-center justify-center gap-2 px-3 py-1.5 rounded-lg border border-outline-variant/30 bg-surface-container-low/60 hover:bg-surface-container/80 text-on-surface-variant hover:text-on-surface transition-colors text-[12px] font-medium"
      >
        <ChevronDown className="w-4 h-4" strokeWidth={1.75} />
        <span>Mostrar resultados</span>
      </button>
    ) : null;
  }

  const { status, error, results, executedCount, executionTimeMs } = feedback;
  const hasResults = results.length > 0;
  const activeResult = hasResults ? results[activeTabIndex] : null;

  const summary = (() => {
    if (status === 'running') {
      return executedCount > 1 ? `Ejecutando ${executedCount} sentencias…` : 'Ejecutando…';
    }

    if (status === 'error') {
      return 'Error al ejecutar';
    }

    const statements = `${executedCount} sentencia${executedCount === 1 ? '' : 's'}`;
    const timing = executionTimeMs === null ? '' : ` · ${executionTimeMs} ms`;

    if (hasResults) {
      const totalRows = results.reduce((sum, r) => sum + r.rows.length, 0);
      return `Ejecutado correctamente · ${statements} · ${totalRows} fila${
        totalRows === 1 ? '' : 's'
      }${timing}`;
    }

    return `Ejecutado correctamente · ${statements}${timing}`;
  })();

  return (
    <div
      ref={panelRef}
      style={{ height: isCollapsed ? 'auto' : height }}
      className={cn(
        'flex flex-col min-h-0 rounded-xl border overflow-hidden relative',
        status === 'error'
          ? 'border-error/40 bg-error/5'
          : 'border-outline-variant/30 bg-surface-container-low/60',
        className
      )}
      id="query-result-panel"
      role="status"
      aria-live="polite"
    >
      {/* Resize handle */}
      {!isCollapsed && status !== 'idle' && (
        <div
          onMouseDown={handleResizeStart}
          className="absolute top-0 left-0 right-0 h-1 cursor-row-resize hover:bg-primary/30 active:bg-primary/50 transition-colors z-20"
          title="Arrastrar para redimensionar"
        >
          <div className="absolute inset-x-0 -top-1 h-3" />
        </div>
      )}

      {/* Tabs - ahora en la parte superior */}
      {status === 'success' && hasResults && results.length > 1 && (
        <div className="flex items-center justify-between gap-1 px-2 py-1 border-b border-outline-variant/20 bg-surface-container-low/40 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1 flex-1 overflow-x-auto">
            {results.map((result, index) => {
              const tableName = result.table_name || extractTableName(result.statement) || `Resultado ${index + 1}`;
              const isActive = activeTabIndex === index;

              return (
                <button
                  key={index}
                  type="button"
                  onClick={() => setActiveTabIndex(index)}
                  className={cn(
                    'px-3 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap',
                    isActive
                      ? 'bg-surface-container-high text-on-surface'
                      : 'text-on-surface-variant hover:bg-surface-container/60 hover:text-on-surface'
                  )}
                >
                  {tableName}
                  <span className="ml-1.5 text-[10px] text-outline">
                    ({result.rows.length})
                  </span>
                </button>
              );
            })}
          </div>
          
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="p-1 rounded hover:bg-surface-container-high/60 text-outline hover:text-on-surface transition-colors shrink-0"
            title="Ocultar panel"
            aria-label="Ocultar panel"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Tabs simple cuando solo hay 1 resultado */}
      {status === 'success' && hasResults && results.length === 1 && (
        <div className="flex items-center justify-between gap-2 px-2 py-1 border-b border-outline-variant/20 bg-surface-container-low/40 shrink-0">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-on-surface-variant">
              {extractTableName(results[0].statement) || 'Resultados'}
            </span>
            <span className="text-[10px] text-outline">
              ({results[0].rows.length} {results[0].rows.length === 1 ? 'fila' : 'filas'})
            </span>
          </div>
          
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="p-1 rounded hover:bg-surface-container-high/60 text-outline hover:text-on-surface transition-colors shrink-0"
            title="Ocultar panel"
            aria-label="Ocultar panel"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Botón de cerrar cuando no hay resultados pero hay error o sin resultados */}
      {((status === 'error') || (status === 'success' && !hasResults)) && (
        <div className="flex items-center justify-end px-2 py-1 border-b border-outline-variant/20 bg-surface-container-low/40 shrink-0">
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="p-1 rounded hover:bg-surface-container-high/60 text-outline hover:text-on-surface transition-colors"
            title="Ocultar panel"
            aria-label="Ocultar panel"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        </div>
      )}

      {/* Error content */}
      {status === 'error' && error && (
        <pre
          className="p-3 overflow-auto font-mono text-[12px] leading-5 text-error whitespace-pre-wrap break-words"
          id="query-result-error"
        >
          {error}
        </pre>
      )}

      {/* Success content - tabla activa */}
      {status === 'success' && activeResult && (
        <div className="overflow-auto min-h-0 flex-1">
          <table className="w-full border-collapse text-[12px] font-mono" id="query-result-table">
            <thead className="sticky top-0 z-10">
              <tr className="bg-surface-container text-left text-on-surface-variant">
                <th className="px-3 py-1.5 font-medium border-b border-outline-variant/30 whitespace-nowrap text-outline">
                  #
                </th>
                {activeResult.columns.map((column) => (
                  <th
                    key={column}
                    className="px-3 py-1.5 font-medium border-b border-outline-variant/30 whitespace-nowrap"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {activeResult.rows.map((row, rowIndex) => (
                <tr key={`result-row-${rowIndex}`} className="hover:bg-surface-container/40 transition-colors">
                  <td className="px-3 py-1 text-outline tabular-nums">{rowIndex + 1}</td>
                  {activeResult.columns.map((column, columnIndex) => {
                    const value = row[columnIndex];
                    const isNull = value === null || value === undefined;

                    return (
                      <td
                        key={`${column}-${columnIndex}`}
                        className={cn(
                          'px-3 py-1 whitespace-nowrap max-w-[420px] truncate',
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
        </div>
      )}

      {/* Success sin resultados SELECT */}
      {status === 'success' && !hasResults && (
        <p className="px-3 py-2 text-[12px] font-mono text-on-surface-variant">
          {executedCount > 0 
            ? 'Las sentencias se ejecutaron correctamente pero no devolvieron filas.'
            : 'La sentencia no devolvió filas.'}
        </p>
      )}
    </div>
  );
}
