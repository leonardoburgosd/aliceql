"use client"

import React, { useState, useEffect, useRef } from 'react';
import { Separator } from '@/components/ui/separator';
import type { Table, Relation } from '@/lib/types';
import { KeyRound, Columns, Grid, Edit, MoreVertical, AlertCircle, Loader2, ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { useDatabaseSchema } from '@/hooks/use-database-schema';
import { useLocalStorage } from '@/hooks/use-local-storage';
import type { Connection } from '@/lib/types';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

interface TablePosition extends Table {
  x: number;
  y: number;
  width?: number; // Ancho personalizable para cada tabla
}

export function DatabaseDiagram() {
  const [tablePositions, setTablePositions] = useState<TablePosition[]>([]);
  const [dragging, setDragging] = useState<{ id: string; offsetX: number; offsetY: number } | null>(null);
  const [resizing, setResizing] = useState<{ id: string; startX: number; startWidth: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const [isPanning, setIsPanning] = useState(false);
  const [lastPanPoint, setLastPanPoint] = useState({ x: 0, y: 0 });

  // Estado para controlar qué tablas están colapsadas - TODAS INICIAN COLAPSADAS
  const [collapsedTables, setCollapsedTables] = useState<Set<string>>(new Set());

  // Obtener datos reales de la base de datos
  const { tables: realTables, relations: realRelations, loading, error } = useDatabaseSchema();
  const [connections] = useLocalStorage<Connection[]>('connections', []);
  const [activeConnectionId] = useLocalStorage<string | null>('activeConnectionId', null);

  // Inicializar todas las tablas como colapsadas cuando se cargan
  React.useEffect(() => {
    if (realTables.length > 0) {
      const allTableNames = new Set(realTables.map(table => table.name));
      setCollapsedTables(allTableNames);
    }
  }, [realTables]);

  // Función optimizada para generar relaciones (sin logs pesados)
  const generateRelationsFromForeignKeys = React.useCallback((tables: typeof realTables) => {
    const generatedRelations: any[] = [];

    tables.forEach(table => {
      table.columns.forEach(column => {
        if (column.isForeignKey) {
          let targetTable = '';
          let targetColumn = 'id';

          // Convenciones comunes para nombres de FK
          if (column.name.toLowerCase().endsWith('id')) {
            const baseName = column.name.toLowerCase().replace(/id$/, '');
            const possibleTables = [
              baseName,
              baseName + 's',
              baseName + 'es',
              baseName.replace(/y$/, 'ies'),
            ];

            for (const possibleTable of possibleTables) {
              const foundTable = tables.find(t =>
                t.name.toLowerCase() === possibleTable.toLowerCase()
              );
              if (foundTable) {
                targetTable = foundTable.name;
                break;
              }
            }
          } else if (column.name.toLowerCase().includes('_id')) {
            const baseName = column.name.toLowerCase().replace('_id', '');
            const possibleTables = [
              baseName,
              baseName + 's',
              baseName + 'es',
              baseName.replace(/y$/, 'ies'),
            ];

            for (const possibleTable of possibleTables) {
              const foundTable = tables.find(t =>
                t.name.toLowerCase() === possibleTable.toLowerCase()
              );
              if (foundTable) {
                targetTable = foundTable.name;
                break;
              }
            }
          }

          if (targetTable) {
            generatedRelations.push({
              fromTable: table.name,
              fromColumn: column.name,
              toTable: targetTable,
              toColumn: targetColumn,
              type: 'foreign_key'
            });
          }
        }
      });
    });

    return generatedRelations;
  }, []);

  // Memoizar las relaciones efectivas para evitar recálculos
  const effectiveRelations = React.useMemo(() => {
    return realRelations.length > 0
      ? realRelations
      : generateRelationsFromForeignKeys(realTables);
  }, [realTables, realRelations, generateRelationsFromForeignKeys]);

  // Debug: Log de información sobre relaciones (solo cuando cambian los datos)
  React.useEffect(() => {
    if (realTables.length > 0) {
      console.log('=== DEBUG RELACIONES ===');
      console.log('Tablas totales:', realTables.length);
      console.log('Relaciones del API:', realRelations.length);
      console.log('Relaciones efectivas:', effectiveRelations.length);
    }
  }, [realTables.length, realRelations.length, effectiveRelations.length]);

  // Función optimizada para toggle del colapso de una tabla
  const toggleTableCollapse = React.useCallback((tableName: string) => {
    setCollapsedTables(prev => {
      const newSet = new Set(prev);
      if (newSet.has(tableName)) {
        newSet.delete(tableName);
      } else {
        newSet.add(tableName);
      }
      return newSet;
    });
  }, []);

  // Función para truncar nombres largos
  const truncateTableName = (schema: string, name: string, maxLength: number = 25) => {
    const fullName = `${schema}.${name}`;
    if (fullName.length <= maxLength) return fullName;

    // Si el nombre completo es muy largo, mostrar solo el nombre de la tabla
    if (name.length <= maxLength - 3) {
      return `...${name}`;
    }

    // Si incluso el nombre de la tabla es muy largo, truncarlo
    return `...${name.substring(0, maxLength - 6)}...`;
  };

  // Efecto para posicionar las tablas cuando se cargan los datos reales
  useEffect(() => {
    if (realTables.length > 0) {
      const initialPositions = realTables.map((table, index) => ({
        ...table,
        x: (index % 4) * 320 + 50, // 4 columnas en lugar de 3 para mejor distribución
        y: Math.floor(index / 4) * 280 + 50, // Altura reducida para mejor ajuste
        width: 300, // Ancho inicial por defecto
      }));
      setTablePositions(initialPositions);
    }
  }, [realTables]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === ' ' && !e.repeat) {
        e.preventDefault();
        setIsSpacePressed(true);
      }
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === ' ') {
        e.preventDefault();
        setIsSpacePressed(false);
        setIsPanning(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Event listeners globales para el redimensionamiento (optimizado)
  useEffect(() => {
    let animationFrameId: number;

    const handleGlobalMouseMove = (e: MouseEvent) => {
      if (resizing) {
        e.preventDefault();

        // Cancelar frame anterior si existe
        if (animationFrameId) {
          cancelAnimationFrame(animationFrameId);
        }

        // Usar requestAnimationFrame para suavizar
        animationFrameId = requestAnimationFrame(() => {
          const deltaX = e.clientX - resizing.startX;
          const newWidth = Math.max(200, Math.min(600, resizing.startWidth + deltaX));

          setTablePositions(prevTables =>
            prevTables.map(t =>
              t.name === resizing.id ? { ...t, width: newWidth } : t
            )
          );
        });
      }
    };

    const handleGlobalMouseUp = () => {
      if (resizing) {
        setResizing(null);
        if (animationFrameId) {
          cancelAnimationFrame(animationFrameId);
        }
      }
    };

    if (resizing) {
      document.addEventListener('mousemove', handleGlobalMouseMove, { passive: false });
      document.addEventListener('mouseup', handleGlobalMouseUp);
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
    }

    return () => {
      document.removeEventListener('mousemove', handleGlobalMouseMove);
      document.removeEventListener('mouseup', handleGlobalMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
      }
    };
  }, [resizing]);

  const handleTableMouseDown = (e: React.MouseEvent<HTMLDivElement>, tableId: string) => {
    if (isSpacePressed) return;

    const table = tablePositions.find(t => t.name === tableId);
    if (!table) return;

    const targetElement = e.target as HTMLElement;
    const isHeader = targetElement.closest('[data-drag-handle="true"]');
    if (!isHeader) return;

    e.preventDefault();
    const containerRect = containerRef.current?.getBoundingClientRect();
    if (!containerRect) return;

    setDragging({
      id: tableId,
      offsetX: e.clientX - containerRect.left - table.x,
      offsetY: e.clientY - containerRect.top - table.y,
    });
  };

  // Función para manejar el inicio del redimensionamiento
  const handleResizeMouseDown = (e: React.MouseEvent<HTMLDivElement>, tableId: string) => {
    e.preventDefault();
    e.stopPropagation();

    const table = tablePositions.find(t => t.name === tableId);
    if (!table) return;

    setResizing({
      id: tableId,
      startX: e.clientX,
      startWidth: table.width || 300,
    });
  };

  // Throttle para optimizar el rendimiento durante drag
  const throttleRef = useRef<number | null>(null);

  // Optimizar handleMouseMove con throttling agresivo
  const handleMouseMove = React.useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (isPanning && containerRef.current) {
      e.preventDefault();
      const dx = e.clientX - lastPanPoint.x;
      const dy = e.clientY - lastPanPoint.y;
      containerRef.current.scrollLeft -= dx;
      containerRef.current.scrollTop -= dy;
      setLastPanPoint({ x: e.clientX, y: e.clientY });
      return;
    }

    // Throttle para drag y resize - solo actualizar cada 16ms (60fps)
    if (throttleRef.current) return;

    throttleRef.current = requestAnimationFrame(() => {
      throttleRef.current = null;

      // Manejar redimensionamiento (optimizado)
      if (resizing) {
        e.preventDefault();
        const deltaX = e.clientX - resizing.startX;
        const newWidth = Math.max(200, Math.min(600, resizing.startWidth + deltaX));

        setTablePositions(prevTables =>
          prevTables.map(t =>
            t.name === resizing.id ? { ...t, width: newWidth } : t
          )
        );
        return;
      }

      // Manejar arrastre de tabla (optimizado)
      if (dragging && containerRef.current) {
        e.preventDefault();

        const containerRect = containerRef.current.getBoundingClientRect();
        const newX = e.clientX - containerRect.left - dragging.offsetX;
        const newY = e.clientY - containerRect.top - dragging.offsetY;

        setTablePositions(prevTables =>
          prevTables.map(t =>
            t.name === dragging.id ? { ...t, x: newX, y: newY } : t
          )
        );
      }
    });
  }, [isPanning, resizing, dragging, lastPanPoint]);

  const handleMouseUp = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragging(null);
    setResizing(null);
    setIsPanning(false);
  };

  const handleContainerMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (isSpacePressed && e.target === containerRef.current) {
      e.preventDefault();
      setIsPanning(true);
      setLastPanPoint({ x: e.clientX, y: e.clientY });
    }
  };

  const getTableBBox = (tableName: string) => {
    const table = tablePositions.find(t => t.name === tableName);
    if (!table) return null;
    const element = document.getElementById(`table-${tableName}`);
    const width = table.width || 300;
    if (!element) return { x: table.x, y: table.y, width, height: 200 }; // Fallback
    return { x: table.x, y: table.y, width, height: element.offsetHeight };
  }

  // Función para calcular puntos de conexión entre tablas
  const calculateConnectionPoints = (fromBBox: any, toBBox: any, rel: Relation) => {
    // Encontrar las columnas específicas
    const fromTable = tablePositions.find(t => t.name === rel.fromTable);
    const toTable = tablePositions.find(t => t.name === rel.toTable);

    if (!fromTable || !toTable) return null;

    // Verificar si las tablas están colapsadas
    const fromTableCollapsed = collapsedTables.has(fromTable.name);
    const toTableCollapsed = collapsedTables.has(toTable.name);

    let fromY, toY;

    if (fromTableCollapsed) {
      // Si la tabla origen está colapsada, conectar desde el centro del header
      fromY = fromBBox.y + 25; // Centro del header
    } else {
      // Encontrar índice de la columna origen
      const fromColIndex = fromTable.columns.findIndex(c => c.name === rel.fromColumn);
      const headerHeight = 52; // Altura del header mejorado
      const rowHeight = 36; // Altura de cada fila de columna
      fromY = fromBBox.y + headerHeight + (fromColIndex >= 0 ? (fromColIndex + 0.5) * rowHeight : 0);
    }

    if (toTableCollapsed) {
      // Si la tabla destino está colapsada, conectar al centro del header
      toY = toBBox.y + 25; // Centro del header
    } else {
      // Encontrar índice de la columna destino
      const toColIndex = toTable.columns.findIndex(c => c.name === rel.toColumn);
      const headerHeight = 52; // Altura del header mejorado
      const rowHeight = 36; // Altura de cada fila de columna
      toY = toBBox.y + headerHeight + (toColIndex >= 0 ? (toColIndex + 0.5) * rowHeight : 0);
    }

    // Determinar de qué lado conectar basado en posiciones relativas
    const centerFromX = fromBBox.x + fromBBox.width / 2;
    const centerToX = toBBox.x + toBBox.width / 2;

    let fromX, toX;

    if (centerFromX < centerToX) {
      // Tabla origen está a la izquierda
      fromX = fromBBox.x + fromBBox.width;
      toX = toBBox.x;
    } else {
      // Tabla origen está a la derecha
      fromX = fromBBox.x;
      toX = toBBox.x + toBBox.width;
    }

    return {
      fromX,
      fromY,
      toX,
      toY,
      fromIsLeft: centerFromX < centerToX,
      relation: rel
    };
  };

  // Obtener la conexión activa
  const activeConnection = connections.find(c => c.id === activeConnectionId);

  // Estados de carga y error
  if (loading) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-[#181818]">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground">Cargando esquema de base de datos...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-[#181818]">
        <div className="flex flex-col items-center gap-4 text-center max-w-md">
          <AlertCircle className="h-8 w-8 text-destructive" />
          <div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Error de conexión</h3>
            <p className="text-muted-foreground mb-4">{error}</p>
            {activeConnection && (
              <div className="text-xs text-muted-foreground space-y-1 bg-muted p-3 rounded">
                <p><strong>Host:</strong> {activeConnection.host}:{activeConnection.port}</p>
                <p><strong>Database:</strong> {activeConnection.database}</p>
                <p><strong>User:</strong> {activeConnection.user}</p>
              </div>
            )}
          </div>
          <Button onClick={() => window.location.reload()} variant="outline">
            Reintentar
          </Button>
        </div>
      </div>
    );
  }

  if (!activeConnection) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-[#181818]">
        <div className="flex flex-col items-center gap-4 text-center">
          <AlertCircle className="h-8 w-8 text-muted-foreground" />
          <div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Sin conexión activa</h3>
            <p className="text-muted-foreground">Selecciona una conexión de base de datos para ver el diagrama.</p>
          </div>
        </div>
      </div>
    );
  }

  if (realTables.length === 0) {
    return (
      <div className="w-full h-screen flex items-center justify-center bg-[#181818]">
        <div className="flex flex-col items-center gap-4 text-center">
          <Grid className="h-8 w-8 text-muted-foreground" />
          <div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Sin tablas</h3>
            <p className="text-muted-foreground">La base de datos no contiene tablas para mostrar en el diagrama.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div
        ref={containerRef}
        className={cn(
          "w-full h-screen overflow-auto bg-[#181818]",
          isSpacePressed && !isPanning && "cursor-grab",
          isPanning && "cursor-grabbing"
        )}
        onMouseDown={handleContainerMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
      >
        {/* Grid pattern background */}
        <div className="absolute inset-0 w-full h-full"
          style={{
            backgroundImage: 'radial-gradient(#333 1px, transparent 0)',
            backgroundSize: '30px 30px',
            backgroundPosition: '-15px -15px',
            minHeight: '100%',
            height: '100%'
          }}
        />

        {/* Relationship lines - Solo renderizar si no estamos arrastrando para mejor rendimiento */}
        {!dragging && !resizing && (
          <svg className="absolute top-0 left-0 w-full h-full pointer-events-none" style={{ minWidth: '3000px', minHeight: '3000px' }}>
            {/* Definir marcadores para las flechas */}
            <defs>
              <marker
                id="arrowhead-one-to-many"
                markerWidth="12"
                markerHeight="8"
                refX="11"
                refY="4"
                orient="auto"
              >
                <g>
                  <line x1="0" y1="0" x2="0" y2="8" stroke="#60a5fa" strokeWidth="2" />
                  <line x1="4" y1="2" x2="8" y2="4" stroke="#60a5fa" strokeWidth="2" />
                  <line x1="4" y1="6" x2="8" y2="4" stroke="#60a5fa" strokeWidth="2" />
                </g>
              </marker>
            </defs>

            {effectiveRelations.map((rel, index) => {
              const fromBBox = getTableBBox(rel.fromTable);
              const toBBox = getTableBBox(rel.toTable);

              if (!fromBBox || !toBBox) return null;

              const connection = calculateConnectionPoints(fromBBox, toBBox, rel);
              if (!connection) return null;

              const { fromX, fromY, toX, toY, fromIsLeft, relation } = connection;

              // Control points for the curve - simplificado
              const dx = Math.abs(toX - fromX);
              const controlPointOffset = Math.min(80, dx * 0.4);

              const cp1x = fromIsLeft ? fromX + controlPointOffset : fromX - controlPointOffset;
              const cp2x = fromIsLeft ? toX - controlPointOffset : toX + controlPointOffset;

              return (
                <g key={index}>
                  {/* Línea principal de la relación - simplificada */}
                  <path
                    d={`M ${fromX} ${fromY} C ${cp1x} ${fromY}, ${cp2x} ${toY}, ${toX} ${toY}`}
                    stroke="#60a5fa"
                    strokeWidth="2"
                    fill="none"
                    markerEnd="url(#arrowhead-one-to-many)"
                  />

                  {/* Punto de origen simplificado */}
                  <circle
                    cx={fromX}
                    cy={fromY}
                    r="2"
                    fill="#60a5fa"
                  />

                  {/* Tooltip */}
                  <title>
                    {`${relation.fromTable}.${relation.fromColumn} → ${relation.toTable}.${relation.toColumn}`}
                  </title>
                </g>
              );
            })}
          </svg>
        )}

        {/* Panel de Debug Visual - Solo mostrar si hay problemas */}
        {effectiveRelations.length === 0 && (
          <foreignObject x="20" y="20" width="300" height="100">
            <div className="bg-black/80 text-white p-3 rounded text-xs font-mono">
              <div className="text-red-400 font-bold mb-2">❌ Sin relaciones</div>
              <div>📊 Tablas: {realTables.length}</div>
              <div>🔗 Relaciones API: {realRelations.length}</div>
            </div>
          </foreignObject>
        )}

        {/* Contador simple de relaciones */}
        {effectiveRelations.length > 0 && (
          <svg className="absolute top-0 left-0 pointer-events-none">
            <text x="30" y="40" fill="#60a5fa" fontSize="14" fontFamily="monospace">
              {effectiveRelations.length} relación{effectiveRelations.length !== 1 ? 'es' : ''}
            </text>
          </svg>
        )}

        {/* Tables */}
        {tablePositions.map(table => {
          const isCollapsed = collapsedTables.has(table.name);
          const fullTableName = `${table.schema}.${table.name}`;
          const displayName = truncateTableName(table.schema, table.name);
          const isNameTruncated = displayName !== fullTableName;

          return (
            <div
              id={`table-${table.name}`}
              key={table.name}
              className="absolute select-none border border-[#333] bg-[#1f1f1f] shadow-lg rounded-md overflow-hidden"
              style={{
                left: table.x,
                top: table.y,
                width: `${table.width || 300}px`, // Usar ancho dinámico
              }}
              onMouseDown={(e) => handleTableMouseDown(e, table.name)}
            >
              {/* Table Header */}
              <div
                data-drag-handle="true"
                className={cn(
                  "p-3 flex items-center justify-between cursor-grab border-b border-[#333] bg-[#252525]",
                  { 'cursor-grabbing': dragging?.id === table.name }
                )}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <Grid className="w-4 h-4 text-blue-400 flex-shrink-0" />
                  {isNameTruncated ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="text-sm font-medium text-gray-200 truncate cursor-help">
                          {displayName}
                        </span>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-xs">
                        <p className="font-mono text-xs">{fullTableName}</p>
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    <span className="text-sm font-medium text-gray-200 truncate">
                      {displayName}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1 flex-shrink-0">
                  <span className="text-xs text-gray-400 font-medium">
                    {table.columns.length} {table.columns.length === 1 ? 'column' : 'columns'}
                  </span>

                  {/* Botón de colapso/expansión */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="w-6 h-6 text-gray-400 hover:text-gray-200 hover:bg-[#333]"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTableCollapse(table.name);
                    }}
                    title={isCollapsed ? "Expandir tabla" : "Colapsar tabla"}
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </Button>

                  <Button variant="ghost" size="icon" className="w-6 h-6 text-gray-400 hover:text-gray-200 hover:bg-[#333]">
                    <Edit className="w-3.5 h-3.5" />
                  </Button>
                  <Button variant="ghost" size="icon" className="w-6 h-6 text-gray-400 hover:text-gray-200 hover:bg-[#333]">
                    <MoreVertical className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </div>

              {/* Table Columns - Solo se muestra si no está colapsada */}
              {!isCollapsed && (
                <div className="p-0 bg-[#1f1f1f]">
                  <ul className="divide-y divide-[#333]">
                    {table.columns.map(col => (
                      <li key={col.name} className="flex items-center px-3 py-2 hover:bg-[#252525] transition-colors">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <div className="flex-shrink-0">
                            {col.isPrimaryKey && (
                              <Tooltip>
                                <TooltipTrigger>
                                  <KeyRound className="w-4 h-4 text-yellow-500" />
                                </TooltipTrigger>
                                <TooltipContent side="top">
                                  <p>Primary Key</p>
                                </TooltipContent>
                              </Tooltip>
                            )}
                            {col.isForeignKey && !col.isPrimaryKey && (
                              <Tooltip>
                                <TooltipTrigger>
                                  <KeyRound className="w-4 h-4 text-blue-400" />
                                </TooltipTrigger>
                                <TooltipContent side="top">
                                  <p>Foreign Key</p>
                                </TooltipContent>
                              </Tooltip>
                            )}
                            {!col.isPrimaryKey && !col.isForeignKey && (
                              <Columns className="w-4 h-4 text-gray-400" />
                            )}
                          </div>
                          <span className="text-sm text-gray-300 truncate font-medium">
                            {col.name}
                          </span>
                        </div>
                        <span className="ml-2 text-xs text-gray-500 font-mono uppercase bg-[#333] px-2 py-1 rounded">
                          {col.type}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Handle de redimensionamiento */}
              <div
                className="absolute top-0 right-0 w-1 h-full cursor-col-resize bg-transparent hover:bg-blue-500/50 transition-colors group"
                onMouseDown={(e) => handleResizeMouseDown(e, table.name)}
                title="Redimensionar tabla"
              >
                {/* Indicador visual del handle */}
                <div className="absolute right-0 top-1/2 transform -translate-y-1/2 w-1 h-8 bg-gray-600 rounded-l opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
            </div>
          );
        })}
      </div>
    </TooltipProvider>
  );
}