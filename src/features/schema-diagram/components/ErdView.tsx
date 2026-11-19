import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { Columns, Key, LayoutGrid, Link2, Network, PanelRight, RotateCcw, Table } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { useSchemaStore } from '../../schema-explorer/stores/useSchemaStore';
import type { TableInfo } from '../../../types/database';

interface ErdViewProps {
  tableNames: string[];
  onViewTable?: (tableName: string) => void;
  onEditTables?: () => void;
}

interface NodePosition {
  x: number;
  y: number;
}

interface DragState {
  name: string;
  pointerId: number;
  offsetX: number;
  offsetY: number;
}

interface NodeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface PanState {
  pointerId: number;
  startX: number;
  startY: number;
  scrollLeft: number;
  scrollTop: number;
}

interface Relationship {
  from: string; // tabla origen
  to: string; // tabla destino
  fromColumn: string; // columna con FK
  toColumn: string; // columna referenciada (normalmente PK)
}

const NODE_WIDTH = 240;
const NODE_GAP_X = 300;
const NODE_GAP_Y = 260;
const NODES_PER_ROW = 3;
const HEADER_HEIGHT = 36;
const ROW_HEIGHT = 24;
const MAX_VISIBLE_COLUMNS = 8;
const CANVAS_PADDING = 80;

function relationshipKey(rel: Relationship): string {
  return `${rel.from}->${rel.fromColumn}->${rel.to}`;
}

function defaultPosition(index: number): NodePosition {
  return {
    x: 40 + (index % NODES_PER_ROW) * NODE_GAP_X,
    y: 40 + Math.floor(index / NODES_PER_ROW) * NODE_GAP_Y,
  };
}

/**
 * Calcula un layout jerárquico automático basado en las relaciones entre tablas.
 * Las tablas sin dependencias (tablas padre) se colocan a la izquierda,
 * y las tablas dependientes se colocan a la derecha en capas sucesivas.
 */
function calculateHierarchicalLayout(
  tableNames: string[],
  relationships: Relationship[]
): Record<string, NodePosition> {
  // 1. Construir grafo de dependencias
  const incomingEdges = new Map<string, string[]>(); // tabla -> tablas que apuntan a ella
  const outgoingEdges = new Map<string, string[]>(); // tabla -> tablas a las que apunta
  
  tableNames.forEach(name => {
    incomingEdges.set(name, []);
    outgoingEdges.set(name, []);
  });
  
  relationships.forEach(rel => {
    outgoingEdges.get(rel.from)?.push(rel.to);
    incomingEdges.get(rel.to)?.push(rel.from);
  });
  
  // 2. Asignar tablas a capas (nivel de profundidad)
  const layers: string[][] = [];
  const assigned = new Set<string>();
  const tableLayer = new Map<string, number>();
  
  // Encontrar tablas raíz (sin foreign keys - no apuntan a nadie o solo se apuntan a sí mismas)
  const rootTables = tableNames.filter(name => {
    const outgoing = outgoingEdges.get(name) || [];
    return outgoing.length === 0 || outgoing.every(target => target === name);
  });
  
  if (rootTables.length === 0) {
    // Si no hay raíces claras, tomar las tablas con menos dependencias
    const sorted = [...tableNames].sort((a, b) => {
      const aOut = (outgoingEdges.get(a) || []).length;
      const bOut = (outgoingEdges.get(b) || []).length;
      return aOut - bOut;
    });
    rootTables.push(sorted[0]);
  }
  
  // BFS para asignar capas
  let currentLayer = [...rootTables];
  let layerIndex = 0;
  
  while (currentLayer.length > 0 && layerIndex < 10) { // límite de 10 capas para evitar loops
    layers[layerIndex] = [];
    
    currentLayer.forEach(tableName => {
      if (!assigned.has(tableName)) {
        layers[layerIndex].push(tableName);
        assigned.add(tableName);
        tableLayer.set(tableName, layerIndex);
      }
    });
    
    // Siguiente capa: tablas que dependen de las actuales
    const nextLayer = new Set<string>();
    currentLayer.forEach(tableName => {
      const incoming = incomingEdges.get(tableName) || [];
      incoming.forEach(depTable => {
        if (!assigned.has(depTable)) {
          nextLayer.add(depTable);
        }
      });
    });
    
    currentLayer = Array.from(nextLayer);
    layerIndex++;
  }
  
  // Agregar tablas no asignadas (desconectadas) a la última capa
  const unassigned = tableNames.filter(name => !assigned.has(name));
  if (unassigned.length > 0) {
    if (layers.length === 0) layers.push([]);
    layers[layers.length === 0 ? 0 : layers.length - 1].push(...unassigned);
    unassigned.forEach(name => tableLayer.set(name, layers.length - 1));
  }
  
  // 3. Calcular posiciones
  const positions: Record<string, NodePosition> = {};
  const layerGapX = 380; // espacio horizontal entre capas
  const nodeGapY = 280; // espacio vertical entre nodos
  
  layers.forEach((layer, layerIdx) => {
    const x = 40 + layerIdx * layerGapX;
    
    // Intentar centrar verticalmente la capa
    let startY = 40;
    
    if (layerIdx > 0 && layers[layerIdx - 1]) {
      // Alinear con la capa anterior aproximadamente
      const prevLayerMiddle = (layers[layerIdx - 1].length - 1) * nodeGapY / 2;
      const currentLayerMiddle = (layer.length - 1) * nodeGapY / 2;
      startY = 40 + prevLayerMiddle - currentLayerMiddle;
      startY = Math.max(40, startY); // no menos de 40
    }
    
    layer.forEach((tableName, idx) => {
      positions[tableName] = {
        x,
        y: startY + idx * nodeGapY,
      };
    });
  });
  
  return positions;
}

function nodeHeight(table: TableInfo | undefined): number {
  if (!table) {
    return HEADER_HEIGHT + 24;
  }

  const visibleRows = Math.min(table.columns.length, MAX_VISIBLE_COLUMNS);
  const overflowRow = table.columns.length > MAX_VISIBLE_COLUMNS ? 20 : 0;

  return HEADER_HEIGHT + visibleRows * ROW_HEIGHT + overflowRow + 8;
}

/**
 * Obtiene las relaciones reales de las tablas basándose en las foreign keys
 */
function getRelationshipsFromForeignKeys(
  tableNames: string[],
  tableIndex: Map<string, TableInfo>
): Relationship[] {
  const relationships: Relationship[] = [];

  tableNames.forEach((tableName) => {
    const table = tableIndex.get(tableName);
    if (!table) return;

    // Las vistas (o esquemas cacheados antiguos) pueden no traer claves foráneas.
    (table.foreign_keys ?? []).forEach((fk) => {
      // Construir el nombre completo de la tabla referenciada
      const referencedTableName = `${fk.referenced_table_schema}.${fk.referenced_table_name}`;
      
      // Verificar que la tabla referenciada esté en el diagrama
      if (tableNames.includes(referencedTableName)) {
        relationships.push({
          from: tableName,
          to: referencedTableName,
          fromColumn: fk.column_name,
          toColumn: fk.referenced_column_name,
        });
      }
    });
  });

  return relationships;
}

const EDGE_CURVE_MIN = 28;
const EDGE_CURVE_MAX = 120;
const EDGE_CURVE_RATIO = 0.42;

function rectCenter(rect: NodeRect): NodePosition {
  return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
}

/**
 * Traza la curva de una relación usando los lados que se miran entre sí.
 * Así la flecha sale y entra perpendicular a cada nodo (no se cruza con las
 * tarjetas ni queda torcida) aunque las tablas estén en diagonal o superpuestas.
 */
function relationshipPath(from: NodeRect, to: NodeRect): string {
  const fromCenter = rectCenter(from);
  const toCenter = rectCenter(to);
  const dx = toCenter.x - fromCenter.x;
  const dy = toCenter.y - fromCenter.y;

  // Auto-relación (FK a la misma tabla): lazada por la derecha del nodo.
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) {
    const loopX = from.x + from.width + 32;
    const topY = from.y + from.height * 0.32;
    const bottomY = from.y + from.height * 0.68;

    return `M ${from.x + from.width} ${topY} C ${loopX} ${topY} ${loopX} ${bottomY} ${
      from.x + from.width
    } ${bottomY}`;
  }

  // Se prefieren los lados horizontales salvo que la separación vertical domine.
  const horizontal = Math.abs(dx) >= Math.abs(dy) * 0.75;
  const forward = horizontal ? dx >= 0 : dy >= 0;

  const start = horizontal
    ? { x: forward ? from.x + from.width : from.x, y: fromCenter.y }
    : { x: fromCenter.x, y: forward ? from.y + from.height : from.y };
  const end = horizontal
    ? { x: forward ? to.x : to.x + to.width, y: toCenter.y }
    : { x: toCenter.x, y: forward ? to.y : to.y + to.height };

  // Dirección de salida del nodo origen.
  const normalX = horizontal ? (forward ? 1 : -1) : 0;
  const normalY = horizontal ? 0 : forward ? 1 : -1;

  const distance = Math.hypot(end.x - start.x, end.y - start.y);
  const curve = Math.min(Math.max(distance * EDGE_CURVE_RATIO, EDGE_CURVE_MIN), EDGE_CURVE_MAX);

  const startX = start.x;
  const startY = start.y;
  // La punta del marcador queda justo sobre el borde del nodo destino.
  const endX = end.x;
  const endY = end.y;

  return `M ${startX} ${startY} C ${startX + normalX * curve} ${startY + normalY * curve} ${
    endX - normalX * curve
  } ${endY - normalY * curve} ${endX} ${endY}`;
}

export function ErdView({ tableNames, onViewTable, onEditTables }: ErdViewProps) {
  const schemas = useSchemaStore((state) => state.schemas);
  const [positions, setPositions] = useState<Record<string, NodePosition>>({});
  const [draggingName, setDraggingName] = useState<string | null>(null);
  const [focusedName, setFocusedName] = useState<string | null>(null);
  const [isInspectorCollapsed, setIsInspectorCollapsed] = useState(true);
  const [zoom, setZoom] = useState(1); // Estado de zoom
  const [activeRelationship, setActiveRelationship] = useState<string | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const dragStateRef = useRef<DragState | null>(null);
  const panStateRef = useRef<PanState | null>(null);
  const originRef = useRef<NodePosition>({ x: 0, y: 0 });

  const tableIndex = useMemo(() => {
    const index = new Map<string, TableInfo>();
    schemas.forEach((schema) => {
      schema.tables.forEach((table) => {
        index.set(`${table.schema}.${table.name}`, table);
      });
    });
    return index;
  }, [schemas]);

  const relationships = useMemo(() => {
    return getRelationshipsFromForeignKeys(tableNames, tableIndex);
  }, [tableNames, tableIndex]);

  const selectionKey = tableNames.join('|');

  // Tablas que participan en la relación seleccionada (para resaltarlas)
  const highlightedTables = useMemo(() => {
    if (!activeRelationship) {
      return new Set<string>();
    }

    const active = relationships.find((rel) => relationshipKey(rel) === activeRelationship);
    return active ? new Set([active.from, active.to]) : new Set<string>();
  }, [activeRelationship, relationships]);

  useEffect(() => {
    dragStateRef.current = null;
    setDraggingName(null);
    setFocusedName(null);
    setActiveRelationship(null);
    
    // Calcular layout automático cuando cambien las tablas o relaciones
    if (tableNames.length > 0 && relationships.length > 0) {
      const autoLayout = calculateHierarchicalLayout(tableNames, relationships);
      setPositions(autoLayout);
    } else {
      setPositions({});
    }
  }, [selectionKey, relationships, tableNames]);

  const getPosition = (name: string, index: number): NodePosition => {
    // Si ya hay una posición manual (después de arrastrar), usarla
    if (positions[name]) {
      return positions[name];
    }
    // Si hay layout automático para otras tablas, usar default simple
    if (Object.keys(positions).length > 0) {
      return defaultPosition(index);
    }
    // Fallback al default
    return defaultPosition(index);
  };

  const getBounds = (name: string, index: number, table: TableInfo | undefined) => {
    const position = getPosition(name, index);
    return { ...position, width: NODE_WIDTH, height: nodeHeight(table) };
  };

  /**
   * Límites del mundo: las posiciones son absolutas y pueden ser negativas, así
   * que el lienzo se dimensiona con el rectángulo que ocupan todos los nodos.
   */
  const worldBounds = useMemo(() => {
    let minX = 0;
    let minY = 0;
    let maxX = 0;
    let maxY = 0;

    tableNames.forEach((name, index) => {
      const table = tableIndex.get(name);

      if (!table) {
        return;
      }

      const position = positions[name] ?? defaultPosition(index);
      minX = Math.min(minX, position.x);
      minY = Math.min(minY, position.y);
      maxX = Math.max(maxX, position.x + NODE_WIDTH);
      maxY = Math.max(maxY, position.y + nodeHeight(table));
    });

    return { minX, minY, maxX, maxY };
  }, [positions, tableIndex, tableNames]);

  // Al crecer el lienzo hacia arriba o a la izquierda, se compensa el scroll para
  // que los nodos no salten de sitio mientras se arrastran.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const previous = originRef.current;

    if (previous.x !== worldBounds.minX || previous.y !== worldBounds.minY) {
      canvas.scrollLeft += previous.x - worldBounds.minX;
      canvas.scrollTop += previous.y - worldBounds.minY;
      originRef.current = { x: worldBounds.minX, y: worldBounds.minY };
    }
  }, [worldBounds.minX, worldBounds.minY]);

  const startDrag = (name: string) => (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }

    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    const canvasRect = canvas.getBoundingClientRect();
    const position = getPosition(name, tableNames.indexOf(name));
    const contentLeft = position.x - worldBounds.minX + CANVAS_PADDING;
    const contentTop = position.y - worldBounds.minY + CANVAS_PADDING;
    const pointerX = event.clientX - canvasRect.left + canvas.scrollLeft;
    const pointerY = event.clientY - canvasRect.top + canvas.scrollTop;

    event.preventDefault();
    event.stopPropagation();
    dragStateRef.current = {
      name,
      pointerId: event.pointerId,
      offsetX: pointerX - contentLeft,
      offsetY: pointerY - contentTop,
    };

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic or already-ended pointers.
    }

    setDraggingName(name);
  };

  const moveDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    const canvas = canvasRef.current;

    if (!drag || !canvas || drag.pointerId !== event.pointerId) {
      return;
    }

    const canvasRect = canvas.getBoundingClientRect();
    const pointerX = event.clientX - canvasRect.left + canvas.scrollLeft;
    const pointerY = event.clientY - canvasRect.top + canvas.scrollTop;
    const x = pointerX - drag.offsetX + worldBounds.minX - CANVAS_PADDING;
    const y = pointerY - drag.offsetY + worldBounds.minY - CANVAS_PADDING;

    setPositions((current) => {
      const previous = current[drag.name];

      if (previous && previous.x === x && previous.y === y) {
        return current;
      }

      return { ...current, [drag.name]: { x, y } };
    });
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;

    if (!drag || drag.pointerId !== event.pointerId) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    dragStateRef.current = null;
    setDraggingName(null);
  };

  const resetPositions = () => {
    dragStateRef.current = null;
    panStateRef.current = null;
    setDraggingName(null);
    
    // Recalcular layout automático
    if (tableNames.length > 0 && relationships.length > 0) {
      const autoLayout = calculateHierarchicalLayout(tableNames, relationships);
      setPositions(autoLayout);
    } else {
      setPositions({});
    }
    
    originRef.current = { x: 0, y: 0 };

    if (canvasRef.current) {
      canvasRef.current.scrollLeft = 0;
      canvasRef.current.scrollTop = 0;
    }
  };

  // Manejador de zoom con Ctrl + rueda del mouse
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleWheel = (e: WheelEvent) => {
      // Solo hacer zoom si se presiona Ctrl
      if (!e.ctrlKey) return;

      e.preventDefault();

      // Calcular el nuevo nivel de zoom
      const delta = e.deltaY > 0 ? -0.1 : 0.1;
      const newZoom = Math.min(Math.max(0.3, zoom + delta), 2); // límites: 0.3 a 2

      // Obtener la posición del mouse relativa al canvas
      const rect = canvas.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      // Calcular la posición del contenido antes del zoom
      const contentX = (canvas.scrollLeft + mouseX) / zoom;
      const contentY = (canvas.scrollTop + mouseY) / zoom;

      // Aplicar el nuevo zoom
      setZoom(newZoom);

      // Ajustar el scroll para mantener el punto bajo el mouse
      requestAnimationFrame(() => {
        canvas.scrollLeft = contentX * newZoom - mouseX;
        canvas.scrollTop = contentY * newZoom - mouseY;
      });
    };

    canvas.addEventListener('wheel', handleWheel, { passive: false });

    return () => {
      canvas.removeEventListener('wheel', handleWheel);
    };
  }, [zoom]);

  const startPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) {
      return;
    }

    const target = event.target as HTMLElement;

    if (target.closest('[data-table]')) {
      return;
    }

    const canvas = canvasRef.current;

    if (!canvas) {
      return;
    }

    panStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      scrollLeft: canvas.scrollLeft,
      scrollTop: canvas.scrollTop,
    };

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic or already-ended pointers.
    }
  };

  const movePan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panStateRef.current;
    const canvas = canvasRef.current;

    if (!pan || !canvas || pan.pointerId !== event.pointerId) {
      return;
    }

    canvas.scrollLeft = pan.scrollLeft - (event.clientX - pan.startX);
    canvas.scrollTop = pan.scrollTop - (event.clientY - pan.startY);
  };

  const endPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panStateRef.current;

    if (!pan || pan.pointerId !== event.pointerId) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    panStateRef.current = null;
  };

  const focusedTableName =
    focusedName && tableNames.includes(focusedName) ? focusedName : tableNames[0] ?? null;
  const focusedTable = focusedTableName ? tableIndex.get(focusedTableName) : undefined;
  const primaryKeys = focusedTable?.columns.filter((column) => column.is_primary_key) ?? [];
  const nullableColumns = focusedTable?.columns.filter((column) => column.is_nullable) ?? [];
  const missingTables = tableNames.filter((name) => !tableIndex.has(name));
  const baseWidth = worldBounds.maxX - worldBounds.minX + CANVAS_PADDING * 2;
  const baseHeight = worldBounds.maxY - worldBounds.minY + CANVAS_PADDING * 2;
  const canvasContentWidth = baseWidth * zoom;
  const canvasContentHeight = baseHeight * zoom;

  return (
    <div className="flex-1 flex flex-col min-h-0" id="view-tab-erd">
      <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20 mb-3 shrink-0 gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
            <Network className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-white truncate">Diagrama ERD</h2>
            <p className="text-[11px] font-mono text-outline truncate">
              {tableNames.length === 0
                ? 'Sin tablas seleccionadas'
                : `${tableNames.length} tabla${tableNames.length === 1 ? '' : 's'} en el diagrama`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {onEditTables && (
            <button
              type="button"
              onClick={onEditTables}
              id="btn-erd-pick-tables"
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright border border-outline-variant/30 text-on-surface text-[12px] font-medium transition-colors"
            >
              <LayoutGrid className="w-4 h-4 text-primary" strokeWidth={1.75} />
              <span>Tablas</span>
            </button>
          )}

          <div className="flex items-center bg-surface-container-high rounded-lg p-0.5 border border-outline-variant/30">
            <button
              type="button"
              className="p-1 text-on-surface-variant hover:text-white rounded"
              title="Restaurar disposición"
              aria-label="Restaurar disposición"
              onClick={resetPositions}
            >
              <RotateCcw className="w-4 h-4" strokeWidth={1.75} />
            </button>
            <div className="w-px h-4 bg-outline-variant/30 mx-1" />
            <button
              type="button"
              className="px-2 py-1 text-on-surface hover:bg-surface-bright rounded text-[11px] font-mono transition-colors min-w-[48px] text-center"
              title="Resetear zoom (100%)"
              aria-label="Resetear zoom"
              onClick={() => setZoom(1)}
            >
              {Math.round(zoom * 100)}%
            </button>
            <div className="w-px h-4 bg-outline-variant/30 mx-1" />
            <button
              type="button"
              className="flex items-center gap-1.5 px-2 py-1 text-on-surface hover:bg-surface-bright rounded text-[12px] font-medium transition-colors"
              id="btn-toggle-inspector"
              onClick={() => setIsInspectorCollapsed((current) => !current)}
            >
              <PanelRight className="w-4 h-4 text-outline" strokeWidth={1.75} />
              <span>Detalles</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex-1 flex gap-4 overflow-hidden min-h-0">
        <div
          ref={canvasRef}
          className="flex-1 rounded-xl border border-outline-variant/30 bg-surface-container-lowest/80 relative overflow-auto select-none canvas-dot-grid cursor-grab active:cursor-grabbing touch-none"
          id="erd-canvas-area"
          onPointerDown={startPan}
          onPointerMove={movePan}
          onPointerUp={endPan}
          onPointerCancel={endPan}
        >
          {tableNames.length === 0 && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-on-surface-variant">
              <LayoutGrid className="w-10 h-10 text-outline/50" strokeWidth={1.5} />
              <p className="text-[13px]">Selecciona las tablas que quieres ver en el diagrama.</p>
              {onEditTables && (
                <button
                  type="button"
                  onClick={onEditTables}
                  className="px-3 py-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright border border-outline-variant/40 text-on-surface text-[12px] font-medium transition-colors"
                >
                  Elegir tablas
                </button>
              )}
            </div>
          )}

          {tableNames.length > 0 && missingTables.length === tableNames.length && (
            <div className="absolute inset-0 flex items-center justify-center text-[13px] text-on-surface-variant px-6 text-center">
              No se encontraron estas tablas en el esquema actual ({missingTables.join(', ')}).
            </div>
          )}

          {/* Wrapper para el contenido con zoom */}
          <div
            style={{
              width: canvasContentWidth,
              height: canvasContentHeight,
              position: 'relative',
            }}
          >
            <div
              className="relative"
              style={{
                width: baseWidth,
                height: baseHeight,
                transform: `scale(${zoom})`,
                transformOrigin: '0 0',
              }}
            >
            {/* SVG para dibujar las relaciones */}
            <svg
              className="absolute inset-0 pointer-events-none z-10"
              style={{
                width: baseWidth,
                height: baseHeight,
              }}
            >
              <defs>
                {/* userSpaceOnUse mantiene el tamaño de la punta aunque cambie
                    el grosor del trazo al resaltar la relación. */}
                <marker
                  id="arrowhead"
                  viewBox="0 0 10 10"
                  markerWidth="8"
                  markerHeight="8"
                  refX="9"
                  refY="5"
                  orient="auto"
                  markerUnits="userSpaceOnUse"
                >
                  <path d="M 1 1 L 9 5 L 1 9 Z" fill="#8083ff" />
                </marker>
              </defs>
              
              {relationships.map((rel, index) => {
                const fromIndex = tableNames.indexOf(rel.from);
                const toIndex = tableNames.indexOf(rel.to);
                
                if (fromIndex === -1 || toIndex === -1) return null;
                
                const fromTable = tableIndex.get(rel.from);
                const toTable = tableIndex.get(rel.to);
                
                if (!fromTable || !toTable) return null;
                
                const fromBounds = getBounds(rel.from, fromIndex, fromTable);
                const toBounds = getBounds(rel.to, toIndex, toTable);
                
                const fromRect: NodeRect = {
                  x: fromBounds.x - worldBounds.minX + CANVAS_PADDING,
                  y: fromBounds.y - worldBounds.minY + CANVAS_PADDING,
                  width: NODE_WIDTH,
                  height: fromBounds.height,
                };
                const toRect: NodeRect = {
                  x: toBounds.x - worldBounds.minX + CANVAS_PADDING,
                  y: toBounds.y - worldBounds.minY + CANVAS_PADDING,
                  width: NODE_WIDTH,
                  height: toBounds.height,
                };

                const pathD = relationshipPath(fromRect, toRect);
                const key = relationshipKey(rel);
                const isActive = activeRelationship === key;
                
                return (
                  <g key={`${key}-${index}`}>
                    {/* Zona de clic ampliada (trazo invisible) */}
                    <path
                      d={pathD}
                      stroke="transparent"
                      strokeWidth="16"
                      fill="none"
                      pointerEvents="stroke"
                      className="cursor-pointer"
                      onPointerDown={(event) => event.stopPropagation()}
                      onClick={(event) => {
                        event.stopPropagation();
                        setActiveRelationship((current) => (current === key ? null : key));
                      }}
                    />
                    <path
                      d={pathD}
                      stroke="#8083ff"
                      strokeWidth={isActive ? 2.5 : 2}
                      fill="none"
                      opacity={isActive ? 1 : 0.6}
                      strokeDasharray={isActive ? '7 6' : undefined}
                      markerEnd="url(#arrowhead)"
                      className="transition-[opacity,stroke-width] duration-150"
                      pointerEvents="none"
                    />
                  </g>
                );
              })}
            </svg>

            {tableNames.map((tableName, index) => {
              const table = tableIndex.get(tableName);

              if (!table) {
                return null;
              }

              const bounds = getBounds(tableName, index, table);
              const visibleColumns = table.columns.slice(0, MAX_VISIBLE_COLUMNS);
              const hiddenColumns = table.columns.length - visibleColumns.length;
              const isFocused = focusedTableName === tableName;

              return (
                <div
                  key={tableName}
                  className={cn(
                    'erd-node-card absolute z-20 w-60 touch-none select-none',
                    draggingName === tableName ? 'z-30 cursor-grabbing shadow-2xl' : 'cursor-grab',
                    'bg-surface-container-high/95 rounded-xl shadow-xl overflow-hidden border',
                    isFocused ? 'border-primary/70' : 'border-outline-variant/40',
                    highlightedTables.has(tableName) &&
                      'border-primary/80 ring-1 ring-primary/50 shadow-[0_0_26px_rgba(128,131,255,0.32)]'
                  )}
                  // Se mueve con transform (no left/top) para no forzar layout en cada
                  // frame del arrastre; las flechas dependen de las mismas coordenadas.
                  style={{
                    left: 0,
                    top: 0,
                    transform: `translate3d(${bounds.x - worldBounds.minX + CANVAS_PADDING}px, ${
                      bounds.y - worldBounds.minY + CANVAS_PADDING
                    }px, 0)`,
                    willChange: draggingName === tableName ? 'transform' : undefined,
                  }}
                  onPointerDown={(event) => {
                    setFocusedName(tableName);
                    startDrag(tableName)(event);
                  }}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  onLostPointerCapture={endDrag}
                  data-table={tableName}
                >
                  <div
                    className={cn(
                      'flex items-center justify-between px-3 border-b',
                      isFocused
                        ? 'bg-primary/10 border-primary/30'
                        : 'bg-surface-container-highest/60 border-outline-variant/30'
                    )}
                    style={{ height: HEADER_HEIGHT }}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Table
                        className={cn(
                          'w-[15px] h-[15px] shrink-0',
                          table.is_view ? 'text-secondary' : 'text-primary'
                        )}
                        strokeWidth={1.75}
                      />
                      <span
                        className={cn(
                          'font-mono text-[12px] font-semibold truncate',
                          isFocused ? 'text-primary' : 'text-white'
                        )}
                        title={`${table.schema}.${table.name}`}
                      >
                        {table.schema}.{table.name}
                      </span>
                    </div>
                    <span className="text-[9px] px-1 rounded bg-surface-container text-on-surface-variant shrink-0">
                      {table.is_view ? 'VIEW' : 'TABLE'}
                    </span>
                  </div>

                  <div className="divide-y divide-outline-variant/20 font-mono text-[11px]">
                    {visibleColumns.length === 0 && (
                      <div className="px-3 py-1.5 text-outline text-[10px]">Sin columnas</div>
                    )}
                    {(() => {
                      // Obtener los nombres de columnas que son FK
                      const fkColumnNames = new Set(
                        table.foreign_keys.map(fk => fk.column_name.toLowerCase())
                      );
                      
                      // Separar columnas: PK primero, luego FK, luego el resto
                      const pkColumns = visibleColumns.filter(col => col.is_primary_key);
                      const fkColumns = visibleColumns.filter(
                        col => !col.is_primary_key && fkColumnNames.has(col.name.toLowerCase())
                      );
                      const regularColumns = visibleColumns.filter(
                        col => !col.is_primary_key && !fkColumnNames.has(col.name.toLowerCase())
                      );
                      
                      const orderedColumns = [...pkColumns, ...fkColumns, ...regularColumns];
                      
                      return orderedColumns.map((column) => {
                        const isForeignKey = fkColumnNames.has(column.name.toLowerCase());
                        
                        return (
                          <div
                            key={column.name}
                            className={cn(
                              'flex items-center justify-between gap-2 px-3',
                              column.is_primary_key
                                ? 'text-tertiary'
                                : isForeignKey
                                  ? 'text-secondary'
                                  : 'text-on-surface'
                            )}
                            style={{ height: ROW_HEIGHT }}
                          >
                            <span className="truncate">{column.name}</span>
                            <div className="flex items-center gap-1 shrink-0">
                              {column.is_primary_key && (
                                <span className="text-[9px] px-1 rounded bg-tertiary/20 text-tertiary">
                                  PK
                                </span>
                              )}
                              {isForeignKey && !column.is_primary_key && (
                                <span className="text-[9px] px-1 rounded bg-secondary/20 text-secondary">
                                  FK
                                </span>
                              )}
                              <span className="text-[9px] text-outline">{column.data_type}</span>
                            </div>
                          </div>
                        );
                      });
                    })()}
                    {hiddenColumns > 0 && (
                      <div className="px-3 py-1 text-[10px] text-outline">
                        +{hiddenColumns} columna{hiddenColumns === 1 ? '' : 's'} más
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        </div>

        <aside
          className={cn(
            'shrink-0 bg-surface-container-low/95 border border-outline-variant/30 rounded-xl flex flex-col justify-between overflow-hidden shadow-lg transition-all duration-200',
            isInspectorCollapsed
              ? 'w-0 min-w-0 max-w-0 p-0 border-0 opacity-0 pointer-events-none'
              : 'w-64 p-3.5'
          )}
          id="erd-inspector-panel"
        >
          {focusedTable && focusedTableName ? (
            <div className="flex flex-col gap-3 font-mono min-h-0 flex-1">
              <h4 className="text-[13px] font-semibold text-white border-b border-outline-variant/20 pb-2 truncate shrink-0">
                {focusedTableName}
              </h4>

              <div className="space-y-2 shrink-0">
                <div className="flex justify-between text-[11.5px]">
                  <span className="text-outline">Tipo</span>
                  <span className="text-white font-medium">
                    {focusedTable.is_view ? 'Vista' : 'Tabla'}
                  </span>
                </div>
                <div className="flex justify-between text-[11.5px]">
                  <span className="text-outline">Columnas</span>
                  <span className="text-white font-medium">{focusedTable.columns.length}</span>
                </div>
                <div className="flex justify-between gap-2 text-[11.5px]">
                  <span className="text-outline shrink-0">Clave primaria</span>
                  <span className="text-tertiary font-medium text-right truncate">
                    {primaryKeys.length > 0
                      ? primaryKeys.map((column) => column.name).join(', ')
                      : '—'}
                  </span>
                </div>
                <div className="flex justify-between text-[11.5px]">
                  <span className="text-outline">Nullable</span>
                  <span className="text-white font-medium">{nullableColumns.length}</span>
                </div>
              </div>

              <div className="flex flex-col min-h-0 flex-1 border-t border-outline-variant/20 pt-2">
                <span className="text-[10px] uppercase tracking-wide text-outline pb-1.5 shrink-0">
                  Campos ({focusedTable.columns.length})
                </span>
                <div
                  className="flex-1 min-h-0 overflow-y-auto pr-1 flex flex-col gap-0.5"
                  id="erd-inspector-fields"
                >
                  {(() => {
                    // Obtener los nombres de columnas que son FK
                    const fkColumnNames = new Set(
                      focusedTable.foreign_keys.map(fk => fk.column_name.toLowerCase())
                    );
                    
                    // Separar columnas: PK primero, luego FK, luego el resto
                    const pkColumns = focusedTable.columns.filter(col => col.is_primary_key);
                    const fkColumns = focusedTable.columns.filter(
                      col => !col.is_primary_key && fkColumnNames.has(col.name.toLowerCase())
                    );
                    const regularColumns = focusedTable.columns.filter(
                      col => !col.is_primary_key && !fkColumnNames.has(col.name.toLowerCase())
                    );
                    
                    const orderedColumns = [...pkColumns, ...fkColumns, ...regularColumns];
                    
                    return orderedColumns.map((column) => {
                      const isForeignKey = fkColumnNames.has(column.name.toLowerCase());
                      const kind = column.is_primary_key ? 'primary' : isForeignKey ? 'foreign' : 'column';
                      const Icon = kind === 'primary' ? Key : kind === 'foreign' ? Link2 : Columns;
                      const iconColor =
                        kind === 'primary'
                          ? 'text-tertiary'
                          : kind === 'foreign'
                            ? 'text-secondary'
                            : 'text-outline';
                      const nameColor =
                        kind === 'primary'
                          ? 'text-tertiary'
                          : kind === 'foreign'
                            ? 'text-secondary'
                            : 'text-on-surface';
                      const label =
                        kind === 'primary'
                          ? 'Clave primaria'
                          : kind === 'foreign'
                            ? 'Clave foránea'
                            : 'Campo';

                      return (
                        <div
                          key={column.name}
                          className="flex items-center gap-1.5 py-0.5 rounded hover:bg-surface-container/50 px-1"
                          data-field={column.name}
                          data-field-kind={kind}
                          title={`${label} · ${column.data_type}${column.is_nullable ? ' · nullable' : ''}`}
                        >
                          <Icon className={cn('w-3 h-3 shrink-0', iconColor)} strokeWidth={2} />
                          <span className={cn('text-[11.5px] truncate', nameColor)}>{column.name}</span>
                          <span className="ml-auto text-[9.5px] text-outline shrink-0">
                            {column.data_type}
                          </span>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            </div>
          ) : (
            <p className="text-[11.5px] text-outline font-mono">Selecciona un nodo del diagrama.</p>
          )}

          {onViewTable && (
            <button
              type="button"
              disabled={!focusedTableName}
              className="w-full flex items-center justify-center gap-2 py-1.5 px-3 rounded-lg bg-surface-container-high hover:bg-surface-bright border border-outline-variant/40 text-on-surface text-[12px] font-medium transition-colors disabled:opacity-50"
              id="erd-action-view-data"
              onClick={() => {
                if (focusedTableName) {
                  onViewTable(focusedTableName);
                }
              }}
            >
              <Table className="w-[15px] h-[15px] text-tertiary" strokeWidth={1.75} />
              <span>Ver datos de tabla</span>
            </button>
          )}
        </aside>
      </div>
    </div>
  );
}
