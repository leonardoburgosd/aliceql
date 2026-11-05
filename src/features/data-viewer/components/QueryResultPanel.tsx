import { useState, useRef, useEffect, type MouseEvent as ReactMouseEvent, type DragEvent } from 'react';
import { ChevronDown, X, Columns } from 'lucide-react';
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
  const [isSplitView, setIsSplitView] = useState(false);
  const [leftPanelIndex, setLeftPanelIndex] = useState(0);
  const [rightPanelIndex, setRightPanelIndex] = useState(1);
  const [draggedTabIndex, setDraggedTabIndex] = useState<number | null>(null);
  const [dropZone, setDropZone] = useState<'left' | 'right' | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  
  const MIN_HEIGHT = 150;
  const MAX_HEIGHT = 600;

  useEffect(() => {
    if (feedback.status === 'success' && feedback.results.length > 0) {
      setIsCollapsed(false);
      setActiveTabIndex(0);
      setIsSplitView(false);
      setLeftPanelIndex(0);
      setRightPanelIndex(1);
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

  const handleDragStart = (e: DragEvent<HTMLButtonElement>, index: number) => {
    setDraggedTabIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', index.toString());
  };

  const handleDragEnd = () => {
    setDraggedTabIndex(null);
    setDropZone(null);
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>, zone: 'left' | 'right') => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'move';
    if (dropZone !== zone) {
      setDropZone(zone);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    // Solo limpiar si realmente salimos del drop zone
    const relatedTarget = e.relatedTarget as HTMLElement;
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      setDropZone(null);
    }
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>, zone: 'left' | 'right') => {
    e.preventDefault();
    e.stopPropagation();
    
    if (draggedTabIndex === null) {
      return;
    }

    // Activar split view
    setIsSplitView(true);
    
    if (zone === 'left') {
      setLeftPanelIndex(draggedTabIndex);
      // Asegurarnos de que el panel derecho tenga un índice diferente
      const rightIndex = draggedTabIndex === 0 ? 1 : 0;
      setRightPanelIndex(rightIndex);
    } else {
      setRightPanelIndex(draggedTabIndex);
      // Asegurarnos de que el panel izquierdo tenga un índice diferente
      const leftIndex = draggedTabIndex === 0 ? 1 : 0;
      setLeftPanelIndex(leftIndex);
    }
    
    setDraggedTabIndex(null);
    setDropZone(null);
  };

  const handleCloseSplitView = () => {
    setIsSplitView(false);
    setActiveTabIndex(leftPanelIndex);
  };

  const renderResultTable = (result: QueryResultWithMeta) => (
    <div className="absolute inset-0 overflow-auto">
      <table className="w-full border-collapse text-[12px] font-mono" id="query-result-table">
        <thead className="sticky top-0 z-10">
          <tr className="bg-surface-container text-left text-on-surface-variant">
            <th className="px-3 py-1.5 font-medium border-b border-outline-variant/30 whitespace-nowrap text-outline">
              #
            </th>
            {result.columns.map((column) => (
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
          {result.rows.map((row, rowIndex) => (
            <tr key={`result-row-${rowIndex}`} className="hover:bg-surface-container/40 transition-colors">
              <td className="px-3 py-1 text-outline tabular-nums">{rowIndex + 1}</td>
              {result.columns.map((column, columnIndex) => {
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
  );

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

  const { status, error, results, executedCount } = feedback;
  const hasResults = results.length > 0;
  const activeResult = hasResults ? results[activeTabIndex] : null;

  return (
    <div
      ref={panelRef}
      style={{ height: isCollapsed ? 'auto' : height }}
      className={cn(
        'flex flex-col overflow-hidden rounded-xl border relative',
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
      {!isCollapsed && (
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
              const isActive = !isSplitView && activeTabIndex === index;
              const isInSplitView = isSplitView && (leftPanelIndex === index || rightPanelIndex === index);

              return (
                <button
                  key={index}
                  type="button"
                  draggable={results.length >= 2}
                  onDragStart={(e) => handleDragStart(e, index)}
                  onDragEnd={handleDragEnd}
                  onClick={() => {
                    if (!isSplitView) {
                      setActiveTabIndex(index);
                    }
                  }}
                  className={cn(
                    'px-3 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap cursor-move',
                    isActive || isInSplitView
                      ? 'bg-surface-container-high text-on-surface'
                      : 'text-on-surface-variant hover:bg-surface-container/60 hover:text-on-surface',
                    draggedTabIndex === index && 'opacity-50'
                  )}
                  title="Arrastra para dividir vista"
                >
                  {tableName}
                  <span className="ml-1.5 text-[10px] text-outline">
                    ({result.rows.length})
                  </span>
                </button>
              );
            })}
          </div>
          
          <div className="flex items-center gap-1 shrink-0">
            {isSplitView && (
              <button
                type="button"
                onClick={handleCloseSplitView}
                className="p-1 rounded hover:bg-surface-container-high/60 text-outline hover:text-on-surface transition-colors"
                title="Cerrar vista dividida"
                aria-label="Cerrar vista dividida"
              >
                <Columns className="w-4 h-4" strokeWidth={1.75} />
              </button>
            )}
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
        <div className="flex-1 min-h-0 overflow-auto">
          <pre
            className="p-3 font-mono text-[12px] leading-5 text-error whitespace-pre-wrap break-words"
            id="query-result-error"
          >
            {error}
          </pre>
        </div>
      )}

      {/* Success content - vista dividida o simple */}
      {status === 'success' && activeResult && (
        <>
          {isSplitView && results.length >= 2 ? (
            <div className="flex flex-1 min-h-0 overflow-hidden divide-x divide-outline-variant/20 relative">
              {/* Drop zones overlay cuando se está arrastrando */}
              {draggedTabIndex !== null && (
                <>
                  <div
                    onDragOver={(e) => handleDragOver(e, 'left')}
                    onDragLeave={(e) => handleDragLeave(e)}
                    onDrop={(e) => handleDrop(e, 'left')}
                    className={cn(
                      'absolute left-0 top-0 bottom-0 w-1/2 z-10 pointer-events-auto transition-all',
                      dropZone === 'left' 
                        ? 'bg-primary/20 border-4 border-primary' 
                        : 'bg-surface-container/10 border-2 border-outline-variant/30 border-dashed'
                    )}
                  >
                    <div className="flex items-center justify-center h-full">
                      <div className={cn(
                        'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                        dropZone === 'left'
                          ? 'bg-primary text-on-primary scale-110'
                          : 'bg-surface-container text-on-surface-variant'
                      )}>
                        {dropZone === 'left' ? 'Soltar aquí' : 'Panel Izquierdo'}
                      </div>
                    </div>
                  </div>
                  <div
                    onDragOver={(e) => handleDragOver(e, 'right')}
                    onDragLeave={(e) => handleDragLeave(e)}
                    onDrop={(e) => handleDrop(e, 'right')}
                    className={cn(
                      'absolute right-0 top-0 bottom-0 w-1/2 z-10 pointer-events-auto transition-all',
                      dropZone === 'right' 
                        ? 'bg-primary/20 border-4 border-primary' 
                        : 'bg-surface-container/10 border-2 border-outline-variant/30 border-dashed'
                    )}
                  >
                    <div className="flex items-center justify-center h-full">
                      <div className={cn(
                        'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                        dropZone === 'right'
                          ? 'bg-primary text-on-primary scale-110'
                          : 'bg-surface-container text-on-surface-variant'
                      )}>
                        {dropZone === 'right' ? 'Soltar aquí' : 'Panel Derecho'}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {/* Panel izquierdo */}
              <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
                <div className="px-2 py-1 bg-surface-container-low/60 border-b border-outline-variant/20 text-[11px] font-medium text-on-surface-variant shrink-0">
                  {results[leftPanelIndex].table_name || 
                   extractTableName(results[leftPanelIndex].statement) || 
                   `Resultado ${leftPanelIndex + 1}`}
                  <span className="ml-1.5 text-[10px] text-outline">
                    ({results[leftPanelIndex].rows.length})
                  </span>
                </div>
                <div className="flex-1 min-h-0 relative">
                  {renderResultTable(results[leftPanelIndex])}
                </div>
              </div>

              {/* Panel derecho */}
              <div className="flex-1 flex flex-col min-h-0 min-w-0 overflow-hidden">
                <div className="px-2 py-1 bg-surface-container-low/60 border-b border-outline-variant/20 text-[11px] font-medium text-on-surface-variant shrink-0">
                  {results[rightPanelIndex].table_name || 
                   extractTableName(results[rightPanelIndex].statement) || 
                   `Resultado ${rightPanelIndex + 1}`}
                  <span className="ml-1.5 text-[10px] text-outline">
                    ({results[rightPanelIndex].rows.length})
                  </span>
                </div>
                <div className="flex-1 min-h-0 relative">
                  {renderResultTable(results[rightPanelIndex])}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex-1 min-h-0 relative overflow-hidden">
              {/* Drop zones overlay cuando se está arrastrando en vista simple */}
              {draggedTabIndex !== null && results.length >= 2 && (
                <>
                  <div
                    onDragOver={(e) => handleDragOver(e, 'left')}
                    onDragLeave={(e) => handleDragLeave(e)}
                    onDrop={(e) => handleDrop(e, 'left')}
                    className={cn(
                      'absolute left-0 top-0 bottom-0 w-1/2 z-10 pointer-events-auto transition-all',
                      dropZone === 'left' 
                        ? 'bg-primary/20 border-4 border-primary' 
                        : 'bg-surface-container/10 border-2 border-outline-variant/30 border-dashed'
                    )}
                  >
                    <div className="flex items-center justify-center h-full">
                      <div className={cn(
                        'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                        dropZone === 'left'
                          ? 'bg-primary text-on-primary scale-110'
                          : 'bg-surface-container text-on-surface-variant'
                      )}>
                        {dropZone === 'left' ? 'Soltar aquí' : 'Panel Izquierdo'}
                      </div>
                    </div>
                  </div>
                  <div
                    onDragOver={(e) => handleDragOver(e, 'right')}
                    onDragLeave={(e) => handleDragLeave(e)}
                    onDrop={(e) => handleDrop(e, 'right')}
                    className={cn(
                      'absolute right-0 top-0 bottom-0 w-1/2 z-10 pointer-events-auto transition-all',
                      dropZone === 'right' 
                        ? 'bg-primary/20 border-4 border-primary' 
                        : 'bg-surface-container/10 border-2 border-outline-variant/30 border-dashed'
                    )}
                  >
                    <div className="flex items-center justify-center h-full">
                      <div className={cn(
                        'px-4 py-2 rounded-lg text-sm font-medium transition-all',
                        dropZone === 'right'
                          ? 'bg-primary text-on-primary scale-110'
                          : 'bg-surface-container text-on-surface-variant'
                      )}>
                        {dropZone === 'right' ? 'Soltar aquí' : 'Panel Derecho'}
                      </div>
                    </div>
                  </div>
                </>
              )}
              {renderResultTable(activeResult)}
            </div>
          )}
        </>
      )}

      {/* Success sin resultados SELECT */}
      {status === 'success' && !hasResults && (
        <div className="flex-1 min-h-0 overflow-auto">
          <p className="px-3 py-2 text-[12px] font-mono text-on-surface-variant">
            {executedCount > 0 
              ? 'Las sentencias se ejecutaron correctamente pero no devolvieron filas.'
              : 'La sentencia no devolvió filas.'}
          </p>
        </div>
      )}
    </div>
  );
}


