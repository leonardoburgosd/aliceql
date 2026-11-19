import type { MouseEvent as ReactMouseEvent } from 'react';
import {
  AlertCircle,
  ChevronDown,
  Code2,
  Columns,
  Database as DatabaseIcon,
  Key,
  Calendar,
  Link2,
  Loader2,
  Table as TableIcon,
} from 'lucide-react';
import { cn } from '../../../utils/cn';
import type { ColumnInfo, RoutineInfo, SchemaInfo } from '../../../types/database';

interface DatabaseTreeNodeProps {
  database: string;
  schemas: SchemaInfo[];
  isActive: boolean;
  isExpanded: boolean;
  isLoaded: boolean;
  isLoading: boolean;
  error: string | null;
  normalizedSearch: string;
  activeTableName: string;
  expandedSchemas: Record<string, boolean>;
  expandedTables: Record<string, boolean>;
  isRoutinesExpanded: boolean;
  onToggle: () => void;
  onRetry: () => void;
  onToggleSchema: (schemaKey: string) => void;
  onToggleTable: (tableKey: string) => void;
  onToggleRoutines: () => void;
  onOpenTable: (tableName: string) => void;
  onOpenRoutine: (routine: RoutineInfo) => void;
  onContextMenu: (event: ReactMouseEvent, tableName: string, routineName?: string) => void;
}

function ColumnGlyph({ column }: { column: ColumnInfo }) {
  const type = column.data_type.toLowerCase();
  const isDate = type.includes('date') || type.includes('time');
  const className = cn(
    'w-[14px] h-[14px] shrink-0',
    column.is_primary_key ? 'text-tertiary' : 'text-outline'
  );

  if (column.is_primary_key) {
    return <Key className={className} strokeWidth={1.75} />;
  }
  if (column.name.toLowerCase().endsWith('_id')) {
    return <Link2 className={className} strokeWidth={1.75} />;
  }
  if (isDate) {
    return <Calendar className={className} strokeWidth={1.75} />;
  }
  return <Columns className={className} strokeWidth={1.75} />;
}

function isStoredProcedure(routineType: string) {
  return routineType.toUpperCase().includes('PROCEDURE');
}

/**
 * Nodo de una base de datos del servidor: agrupa sus esquemas, tablas y
 * procedimientos. El esquema se carga bajo demanda la primera vez que se abre.
 */
export function DatabaseTreeNode({
  database,
  schemas,
  isActive,
  isExpanded,
  isLoaded,
  isLoading,
  error,
  normalizedSearch,
  activeTableName,
  expandedSchemas,
  expandedTables,
  isRoutinesExpanded,
  onToggle,
  onRetry,
  onToggleSchema,
  onToggleTable,
  onToggleRoutines,
  onOpenTable,
  onOpenRoutine,
  onContextMenu,
}: DatabaseTreeNodeProps) {
  const totalTables = schemas.reduce((sum, schema) => sum + schema.tables.length, 0);
  const totalRoutines = schemas.reduce(
    (sum, schema) =>
      sum + schema.routines.filter((routine) => isStoredProcedure(routine.routine_type)).length,
    0
  );

  return (
    <div className="tree-node flex flex-col">
      <button
        type="button"
        onClick={onToggle}
        onContextMenu={(event) => onContextMenu(event, '')}
        className={cn(
          'tree-header flex items-center gap-1.5 py-1 px-2 font-medium cursor-pointer rounded-lg transition-colors w-full text-left',
          isActive
            ? 'text-primary hover:bg-surface-container/60'
            : 'text-on-surface hover:bg-surface-container/60'
        )}
        title={`Base de datos ${database}`}
        data-database={database}
      >
        <ChevronDown
          className={cn(
            'w-4 h-4 text-on-surface-variant transition-transform duration-200 shrink-0',
            !isExpanded && '-rotate-90'
          )}
          strokeWidth={1.75}
        />
        <DatabaseIcon className="w-3.5 h-3.5 shrink-0 text-primary" strokeWidth={1.75} />
        <span className="font-medium text-[13px] truncate min-w-0">{database}</span>
        <span className="ml-auto text-[10px] text-outline font-mono shrink-0">
          {isLoaded ? totalTables : ''}
        </span>
      </button>

      {isExpanded && (
        <div className="tree-children ml-3 pl-3 border-l border-outline-variant/30 flex flex-col gap-1 mt-1">
          {isLoading && (
            <div className="flex items-center gap-2 px-2 py-1 text-[11px] text-primary">
              <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
              <span>Cargando esquema...</span>
            </div>
          )}

          {!isLoading && error && (
            <div className="flex flex-col gap-1 px-2 py-1 text-[11px] text-error">
              <div className="flex items-start gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" strokeWidth={1.75} />
                <span className="break-words">{error}</span>
              </div>
              <button
                type="button"
                onClick={onRetry}
                className="self-start px-2 py-0.5 rounded-md bg-surface-container-high text-on-surface hover:bg-surface-bright transition-colors"
              >
                Reintentar
              </button>
            </div>
          )}

          {!isLoading && !error && schemas.length === 0 && (
            <span className="px-2 py-1 text-[11px] text-outline">Sin tablas</span>
          )}

          {!isLoading &&
            !error &&
            schemas.map((schema) => {
              const tables = schema.tables.filter((table) => {
                if (normalizedSearch.length === 0) {
                  return true;
                }
                return (
                  table.name.toLowerCase().includes(normalizedSearch) ||
                  table.columns.some((column) =>
                    column.name.toLowerCase().includes(normalizedSearch)
                  )
                );
              });

              if (tables.length === 0) {
                return null;
              }

              const schemaKey = `${database}.${schema.name}`;
              const isSchemaExpanded = expandedSchemas[schemaKey] ?? true;

              return (
                <div key={schemaKey} className="tree-node flex flex-col">
                  <button
                    type="button"
                    onClick={() => onToggleSchema(schemaKey)}
                    onContextMenu={(event) => onContextMenu(event, '')}
                    className="tree-header flex items-center gap-1.5 py-1 px-1.5 text-on-surface font-medium cursor-pointer hover:bg-surface-container/60 rounded-lg transition-colors w-full text-left"
                    data-schema={schemaKey}
                  >
                    <ChevronDown
                      className={cn(
                        'w-4 h-4 text-on-surface-variant transition-transform duration-200 shrink-0',
                        !isSchemaExpanded && '-rotate-90'
                      )}
                      strokeWidth={1.75}
                    />
                    <span className="text-[13px]">{schema.name}</span>
                    <span className="ml-auto text-[10px] text-outline font-mono">
                      {tables.length}
                    </span>
                  </button>

                  {isSchemaExpanded && (
                    <div className="tree-children ml-3 pl-3 border-l border-outline-variant/30 flex flex-col gap-0.5 mt-0.5">
                      {tables.map((table) => {
                        const tableName = `${table.schema}.${table.name}`;
                        const isTableExpanded = expandedTables[tableName] ?? false;
                        const visibleColumns =
                          normalizedSearch.length > 0 &&
                          !table.name.toLowerCase().includes(normalizedSearch)
                            ? table.columns.filter((column) =>
                                column.name.toLowerCase().includes(normalizedSearch)
                              )
                            : table.columns;

                        return (
                          <div key={tableName} className="tree-node flex flex-col">
                            <div
                              className={cn(
                                'tree-item flex items-center gap-1 rounded-lg transition-colors',
                                activeTableName === tableName
                                  ? 'bg-surface-container-high/90 text-white'
                                  : 'text-on-surface-variant hover:bg-surface-container/60'
                              )}
                              onContextMenu={(event) => onContextMenu(event, tableName)}
                            >
                              <button
                                type="button"
                                onClick={() => onToggleTable(tableName)}
                                aria-label={`Expandir columnas de ${tableName}`}
                                className="p-1 shrink-0"
                              >
                                <ChevronDown
                                  className={cn(
                                    'w-3.5 h-3.5 text-on-surface-variant transition-transform duration-200',
                                    !isTableExpanded && '-rotate-90'
                                  )}
                                  strokeWidth={1.75}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenTable(tableName)}
                                title={tableName}
                                className="flex items-center gap-2 py-1 pr-2 flex-1 min-w-0 text-left"
                                data-table={tableName}
                                data-type="table"
                              >
                                <TableIcon
                                  className={cn(
                                    'w-[15px] h-[15px] shrink-0',
                                    table.is_view ? 'text-secondary' : 'text-tertiary'
                                  )}
                                  strokeWidth={1.75}
                                />
                                <span className="text-[12.5px] font-mono truncate">
                                  {table.name}
                                </span>
                                {activeTableName === tableName && (
                                  <span className="ml-auto text-[9px] text-outline font-mono shrink-0">
                                    abierta
                                  </span>
                                )}
                              </button>
                            </div>

                            {isTableExpanded && (
                              <div className="tree-children ml-4 pl-3 border-l border-outline-variant/30 flex flex-col gap-0.5 mt-0.5 mb-1">
                                {visibleColumns.length === 0 && (
                                  <span className="px-2 py-0.5 text-[11px] text-outline">
                                    Sin columnas
                                  </span>
                                )}
                                {visibleColumns.map((column) => (
                                  <div
                                    key={column.name}
                                    className="tree-item flex items-center gap-2 py-0.5 px-2 rounded-lg text-on-surface-variant"
                                    data-type="column"
                                    title={`${column.name} ${column.data_type}${
                                      column.is_nullable ? ' NULL' : ' NOT NULL'
                                    }`}
                                  >
                                    <ColumnGlyph column={column} />
                                    <span className="text-[12px] font-mono truncate">
                                      {column.name}
                                    </span>
                                    <span className="ml-auto text-[10px] text-outline font-mono shrink-0">
                                      {column.data_type}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

          {!isLoading && !error && totalRoutines > 0 && (
            <div className="tree-node flex flex-col">
              <button
                type="button"
                onClick={onToggleRoutines}
                className="tree-header flex items-center gap-1.5 py-1 px-1.5 text-on-surface font-medium cursor-pointer hover:bg-surface-container/60 rounded-lg transition-colors w-full text-left"
              >
                <ChevronDown
                  className={cn(
                    'w-4 h-4 text-on-surface-variant transition-transform duration-200 shrink-0',
                    !isRoutinesExpanded && '-rotate-90'
                  )}
                  strokeWidth={1.75}
                />
                <span className="font-medium text-[13px] truncate">Procedimientos Almacenados</span>
                <span className="ml-auto text-[10px] text-outline font-mono">{totalRoutines}</span>
              </button>

              {isRoutinesExpanded && (
                <div className="tree-children ml-3 pl-3 border-l border-outline-variant/30 flex flex-col gap-0.5 mt-1">
                  {schemas.flatMap((schema) =>
                    schema.routines
                      .filter(
                        (routine) =>
                          isStoredProcedure(routine.routine_type) &&
                          (normalizedSearch.length === 0 ||
                            routine.name.toLowerCase().includes(normalizedSearch))
                      )
                      .map((routine) => (
                        <div
                          key={`${database}.${schema.name}.${routine.name}`}
                          className="tree-item flex items-center gap-2 py-1 px-2 rounded-lg text-on-surface-variant hover:bg-surface-container/60 hover:text-on-surface cursor-pointer transition-colors select-none"
                          role="button"
                          tabIndex={0}
                          title={`${routine.schema}.${routine.name} · ${routine.routine_type}`}
                          data-routine={`${routine.schema}.${routine.name}`}
                          onContextMenu={(event) =>
                            onContextMenu(event, '', `${routine.schema}.${routine.name}`)
                          }
                          onClick={() => onOpenRoutine(routine)}
                        >
                          <Code2
                            className="w-[14px] h-[14px] text-secondary shrink-0"
                            strokeWidth={1.75}
                          />
                          <span className="text-[12px] font-mono truncate">{routine.name}</span>
                        </div>
                      ))
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
