import {
  useState,
  useRef,
  useEffect,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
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

const RESULT_ROW_HEIGHT = 24;
const RESULT_OVERSCAN = 10;
// Se renderizan filas de sobra para cubrir la altura máxima del panel, de modo
// que redimensionarlo no obliga a recalcular ni volver a renderizar la tabla.
const RESULT_RENDER_ROWS = 40;

interface VirtualizedResultTableProps {
  result: QueryResultWithMeta;
}

/**
 * Tabla de resultados virtualizada: solo monta en el DOM las filas visibles
 * (más un pequeño margen). Con resultados de miles de filas esto evita que
 * cada re-render o cambio de altura tenga que recalcular toda la tabla.
 */
function VirtualizedResultTable({ result }: VirtualizedResultTableProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const pendingScrollTopRef = useRef(0);
  const frameRef = useRef<number | null>(null);
  const [scrollTop, setScrollTop] = useState(0);

  // Al cambiar de resultado volvemos al inicio de la tabla.
  useEffect(() => {
    const element = scrollRef.current;
    if (element) {
      element.scrollTop = 0;
    }
    setScrollTop(0);
  }, [result]);

  useEffect(
    () => () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }
    },
    []
  );

  const handleScroll = (event: React.UIEvent<HTMLDivElement>) => {
    pendingScrollTopRef.current = event.currentTarget.scrollTop;

    if (frameRef.current !== null) {
      return;
    }

    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = null;
      setScrollTop(pendingScrollTopRef.current);
    });
  };

  const totalRows = result.rows.length;
  const firstVisibleRow = Math.floor(scrollTop / RESULT_ROW_HEIGHT);
  const startIndex = Math.max(0, firstVisibleRow - RESULT_OVERSCAN);
  const endIndex = Math.min(
    totalRows,
    firstVisibleRow + RESULT_RENDER_ROWS + RESULT_OVERSCAN
  );
  const topSpacerHeight = startIndex * RESULT_ROW_HEIGHT;
  const bottomSpacerHeight = Math.max(0, (totalRows - endIndex) * RESULT_ROW_HEIGHT);
  const columnCount = result.columns.length + 1;

  return (
    <div ref={scrollRef} onScroll={handleScroll} className="absolute inset-0 overflow-auto">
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
          {topSpacerHeight > 0 && (
            <tr aria-hidden="true">
              <td colSpan={columnCount} style={{ height: topSpacerHeight, padding: 0 }} />
            </tr>
          )}
          {result.rows.slice(startIndex, endIndex).map((row, index) => {
            const rowIndex = startIndex + index;

            return (
              <tr
                key={`result-row-${rowIndex}`}
                className="hover:bg-surface-container/40 transition-colors"
                style={{ height: RESULT_ROW_HEIGHT }}
              >
                <td className="px-3 py-0 align-middle text-outline tabular-nums">
                  {rowIndex + 1}
                </td>
                {result.columns.map((column, columnIndex) => {
                  const value = row[columnIndex];
                  const isNull = value === null || value === undefined;

                  return (
                    <td
                      key={`${column}-${columnIndex}`}
                      className={cn(
                        'px-3 py-0 align-middle whitespace-nowrap max-w-[420px] truncate',
                        isNull ? 'text-outline italic' : 'text-on-surface'
                      )}
                      title={isNull ? 'NULL' : formatCell(value)}
                    >
                      {formatCell(value)}
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {bottomSpacerHeight > 0 && (
            <tr aria-hidden="true">
              <td colSpan={columnCount} style={{ height: bottomSpacerHeight, padding: 0 }} />
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export function QueryResultPanel({ feedback, className }: QueryResultPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [height, setHeight] = useState(300); // altura por defecto
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [isSplitView, setIsSplitView] = useState(false);
  const [leftPanelIndex, setLeftPanelIndex] = useState(0);
  const [rightPanelIndex, setRightPanelIndex] = useState(1);
  const [draggedTabIndex, setDraggedTabIndex] = useState<number | null>(null);
  const [dropZone, setDropZone] = useState<'left' | 'right' | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const suppressTabClickRef = useRef(false);
  const resizeCleanupRef = useRef<(() => void) | null>(null);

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

  // Limpia cualquier listener de arrastre si el componente se desmonta.
  useEffect(() => () => resizeCleanupRef.current?.(), []);

  const handleResizeStart = (e: ReactMouseEvent) => {
    e.preventDefault();

    const panel = panelRef.current;
    if (!panel) {
      return;
    }

    // Guardamos el borde inferior al iniciar: la altura del panel se calcula
    // respecto a ese punto y así evitamos leer el layout en cada movimiento.
    const rect = panel.getBoundingClientRect();
    const panelBottom = rect.bottom;
    let nextHeight = rect.height;
    let frame: number | null = null;

    // Durante el arrastre actualizamos el estilo directamente en el DOM.
    // Así evitamos re-renderizar la tabla completa (que puede tener miles de
    // filas) en cada mousemove, que es lo que provocaba el salto/lentitud.
    const applyHeight = () => {
      frame = null;
      panel.style.height = `${nextHeight}px`;
    };

    const handleMouseMove = (event: MouseEvent) => {
      const newHeight = panelBottom - event.clientY;
      nextHeight = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, newHeight));

      if (frame === null) {
        frame = requestAnimationFrame(applyHeight);
      }
    };

    const cleanup = () => {
      if (frame !== null) {
        cancelAnimationFrame(frame);
        frame = null;
      }
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      resizeCleanupRef.current = null;
    };

    const handleMouseUp = () => {
      cleanup();
      // Consolidamos la altura final en el estado de React una sola vez.
      panel.style.height = `${nextHeight}px`;
      setHeight(nextHeight);
    };

    resizeCleanupRef.current = cleanup;
    document.body.style.cursor = 'row-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const applySplit = (zone: 'left' | 'right', index: number) => {
    const otherIndex = results.findIndex((_, candidate) => candidate !== index);
    const fallback = index === 0 ? 1 : 0;

    setIsSplitView(true);

    if (zone === 'left') {
      setLeftPanelIndex(index);
      setRightPanelIndex(otherIndex >= 0 ? otherIndex : fallback);
    } else {
      setRightPanelIndex(index);
      setLeftPanelIndex(otherIndex >= 0 ? otherIndex : fallback);
    }
  };

  /**
   * Arrastre de pestañas con eventos de puntero: el drag & drop HTML no es
   * fiable dentro del webview de Tauri, así que se rastrea el puntero y se
   * resuelve el panel destino por la mitad del área de resultados.
   */
  const handleTabPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, index: number) => {
    if (results.length < 2 || event.button !== 0) {
      return;
    }

    const startX = event.clientX;
    const startY = event.clientY;
    let isDragging = false;

    const resolveZone = (clientX: number): 'left' | 'right' | null => {
      const rect = contentRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) {
        return null;
      }
      if (clientX < rect.left || clientX > rect.right) {
        return null;
      }
      return clientX < rect.left + rect.width / 2 ? 'left' : 'right';
    };

    const onPointerMove = (moveEvent: PointerEvent) => {
      if (!isDragging) {
        if (Math.hypot(moveEvent.clientX - startX, moveEvent.clientY - startY) < 6) {
          return;
        }
        isDragging = true;
        setDraggedTabIndex(index);
        document.body.style.userSelect = 'none';
        document.body.style.cursor = 'grabbing';
      }

      setDropZone(resolveZone(moveEvent.clientX));
    };

    const cleanup = () => {
      document.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointercancel', onPointerUp);
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
    };

    const onPointerUp = (upEvent: PointerEvent) => {
      cleanup();

      if (!isDragging) {
        return;
      }

      // El navegador emite un click después del arrastre: se descarta.
      suppressTabClickRef.current = true;

      const zone = resolveZone(upEvent.clientX);
      if (zone) {
        applySplit(zone, index);
      }

      setDraggedTabIndex(null);
      setDropZone(null);
    };

    document.addEventListener('pointermove', onPointerMove);
    document.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointercancel', onPointerUp);
  };

  const handleCloseSplitView = () => {
    setIsSplitView(false);
    setActiveTabIndex(leftPanelIndex);
  };

  const renderResultTable = (result: QueryResultWithMeta) => (
    <VirtualizedResultTable result={result} />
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
                  onPointerDown={(event) => handleTabPointerDown(event, index)}
                  onClick={() => {
                    if (suppressTabClickRef.current) {
                      suppressTabClickRef.current = false;
                      return;
                    }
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
            <div
              ref={contentRef}
              className="flex flex-1 min-h-0 overflow-hidden divide-x divide-outline-variant/20 relative"
            >
              {/* Drop zones overlay cuando se está arrastrando */}
              {draggedTabIndex !== null && (
                <>
                  <div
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
            <div ref={contentRef} className="flex-1 min-h-0 relative overflow-hidden">
              {/* Drop zones overlay cuando se está arrastrando en vista simple */}
              {draggedTabIndex !== null && results.length >= 2 && (
                <>
                  <div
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


