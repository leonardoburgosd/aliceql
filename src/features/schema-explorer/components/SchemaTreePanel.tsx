import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Braces,
  Check,
  ChevronLeft,
  Code2,
  Database,
  Loader2,
  Menu,
  Network,
  Search,
  Table as TableIcon,
} from 'lucide-react';
import { cn } from '../../../utils/cn';
import { databaseService } from '../../../services/platform/databaseService';
import { useConnectionStore } from '../../connection/stores/useConnectionStore';
import { ErdTablePicker } from '../../schema-diagram';
import { ERD_DIAGRAM_TAB_ID, useWorkspaceStore } from '../../workspace';
import { useSchemaStore } from '../stores/useSchemaStore';
import { DatabaseTreeNode } from './DatabaseTreeNode';
import type { RoutineInfo } from '../../../types/database';

interface SchemaTreePanelProps {
  activeTableName: string;
  onOpenTable: (tableName: string) => void;
  onOpenErd?: (tableName: string) => void;
}

interface ContextMenuState {
  visible: boolean;
  x: number;
  y: number;
  tableName: string;
  routineName: string;
  databaseName: string;
}

export function SchemaTreePanel({ activeTableName, onOpenTable, onOpenErd }: SchemaTreePanelProps) {
  const schemas = useSchemaStore((state) => state.schemas);
  const isLoading = useSchemaStore((state) => state.isLoading);
  const error = useSchemaStore((state) => state.error);
  const fetchSchema = useSchemaStore((state) => state.fetchSchema);
  const databases = useSchemaStore((state) => state.databases);
  const schemasByDatabase = useSchemaStore((state) => state.schemasByDatabase);
  const activeDatabase = useSchemaStore((state) => state.activeDatabase);
  const loadingDatabases = useSchemaStore((state) => state.loadingDatabases);
  const databaseErrors = useSchemaStore((state) => state.databaseErrors);
  const loadDatabaseSchema = useSchemaStore((state) => state.loadDatabaseSchema);
  const selectDatabase = useSchemaStore((state) => state.selectDatabase);
  const activeConnection = useConnectionStore((state) => state.activeConnection);
  const selectConnection = useConnectionStore((state) => state.selectConnection);
  const saveConnection = useConnectionStore((state) => state.saveConnection);
  const openErdDiagram = useWorkspaceStore((state) => state.openErdDiagram);
  const openFields = useWorkspaceStore((state) => state.openFields);
  const openSqlTab = useWorkspaceStore((state) => state.openSqlTab);
  const updateTabQuery = useWorkspaceStore((state) => state.updateTabQuery);
  const diagramTableNames = useWorkspaceStore(
    (state) => state.tabs.find((tab) => tab.id === ERD_DIAGRAM_TAB_ID)?.tableNames
  );

  const [searchValue, setSearchValue] = useState('');
  const [isDiagramPickerOpen, setIsDiagramPickerOpen] = useState(false);
  const [expandedDatabases, setExpandedDatabases] = useState<Record<string, boolean>>({});
  const [isRoutinesGroupExpanded, setIsRoutinesGroupExpanded] = useState(false);
  const [expandedSchemas, setExpandedSchemas] = useState<Record<string, boolean>>({});
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});
  const [contextMenu, setContextMenu] = useState<ContextMenuState>({
    visible: false,
    x: 0,
    y: 0,
    tableName: '',
    routineName: '',
    databaseName: '',
  });
  const contextMenuRef = useRef<HTMLDivElement>(null);
  
  // Resizable and collapsible sidebar state
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [sidebarWidth, setSidebarWidth] = useState(256); // 16rem = 256px
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const MIN_WIDTH = 200;
  const MAX_WIDTH = 500;
  const COLLAPSED_WIDTH = 48;

  const normalizedSearch = searchValue.trim().toLowerCase();

  useEffect(() => {
    if (activeConnection && schemas.length === 0 && !isLoading && !error) {
      void fetchSchema(activeConnection);
    }
  }, [activeConnection, schemas.length, isLoading, error, fetchSchema]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (contextMenuRef.current && !contextMenuRef.current.contains(event.target as Node)) {
        setContextMenu((current) => ({ ...current, visible: false }));
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setContextMenu((current) => ({ ...current, visible: false }));
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    setContextMenu((current) => ({ ...current, visible: false }));
  }, [activeConnection?.id]);

  // Resize handler
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      
      const newWidth = e.clientX;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
        document.documentElement.style.setProperty('--app-sidebar-width', `${newWidth}px`);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    if (isResizing) {
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isResizing]);

  // Update CSS variable when collapsing/expanding
  useEffect(() => {
    const width = isCollapsed ? COLLAPSED_WIDTH : sidebarWidth;
    document.documentElement.style.setProperty('--app-sidebar-width', `${width}px`);
  }, [isCollapsed, sidebarWidth]);

  const handleToggleCollapse = () => {
    setIsCollapsed((prev) => !prev);
  };

  const handleResizeStart = (e: ReactMouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  const toggleSchema = (schemaName: string) => {
    setExpandedSchemas((current) => ({
      ...current,
      [schemaName]: !(current[schemaName] ?? true),
    }));
  };

  const toggleTable = (tableKey: string) => {
    setExpandedTables((current) => ({
      ...current,
      [tableKey]: !(current[tableKey] ?? false),
    }));
  };

  const openContextMenu = (
    event: ReactMouseEvent,
    tableName: string,
    routineName = '',
    databaseName = ''
  ) => {
    event.preventDefault();
    event.stopPropagation();
    setContextMenu({
      visible: true,
      x: event.clientX,
      y: event.clientY,
      tableName,
      routineName,
      databaseName,
    });
  };

  /**
   * Abre el código de una rutina. La definición no viene en el árbol de
   * esquemas (sería muy pesado cargar todas), así que se pide bajo demanda
   * al servidor la primera vez que se abre.
   */
  const openRoutineCode = async (routine: RoutineInfo) => {
    const title = `${routine.schema}.${routine.name}`;
    const cachedDefinition = routine.definition?.trim();

    if (cachedDefinition) {
      const tabId = openSqlTab(title, cachedDefinition);
      updateTabQuery(tabId, cachedDefinition);
      return;
    }

    if (!activeConnection) {
      const message = `-- No hay una conexión activa para cargar la definición de ${title}.`;
      const tabId = openSqlTab(title, message);
      updateTabQuery(tabId, message);
      return;
    }

    const loadingMessage = `-- Cargando la definición de ${title}...`;
    const tabId = openSqlTab(title, loadingMessage);
    updateTabQuery(tabId, loadingMessage);

    try {
      const fetched = await databaseService.getRoutineDefinition(
        activeConnection,
        routine.schema,
        routine.name
      );
      const definition = fetched?.trim();

      if (definition && definition.length > 0) {
        updateTabQuery(tabId, definition);
        return;
      }

      updateTabQuery(
        tabId,
        `-- El servidor no devolvió la definición de ${title}.\n-- Puede estar cifrada o el usuario no tiene permiso VIEW DEFINITION.`
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      updateTabQuery(tabId, `-- No se pudo cargar la definición de ${title}.\n-- ${message}`);
    }
  };

  const handleViewRoutineCode = () => {
    const key = contextMenu.routineName;

    if (key) {
      const routine = schemas
        .flatMap((schema) => schema.routines)
        .find((candidate) => `${candidate.schema}.${candidate.name}` === key);

      if (routine) {
        void openRoutineCode(routine);
      }
    }

    setContextMenu((current) => ({ ...current, visible: false }));
  };

  const handleOpenDiagram = () => {
    if (contextMenu.tableName === '') {
      setIsDiagramPickerOpen(true);
    } else if (onOpenErd && contextMenu.tableName) {
      onOpenErd(contextMenu.tableName);
    }
    setContextMenu((current) => ({ ...current, visible: false }));
  };

  const handleViewData = () => {
    if (contextMenu.tableName) {
      onOpenTable(contextMenu.tableName);
    }
    setContextMenu((current) => ({ ...current, visible: false }));
  };

  const handleViewFields = () => {
    if (contextMenu.tableName) {
      openFields(contextMenu.tableName);
    }
    setContextMenu((current) => ({ ...current, visible: false }));
  };

  /**
   * Cambia la base de datos activa de la conexión: las consultas y el ERD
   * trabajan siempre contra la base cuyas tablas se están abriendo.
   */
  const switchDatabase = (database: string) => {
    if (activeConnection && database !== activeConnection.database) {
      selectConnection({ ...activeConnection, database });
      selectDatabase(database);
    }
  };

  /**
   * «Establecer aquí»: deja la base seleccionada como destino de las consultas
   * nuevas (la conexión activa pasa a apuntar a esa base).
   */
  const handleSetDatabaseHere = () => {
    const database = contextMenu.databaseName;
    setContextMenu((current) => ({ ...current, visible: false }));

    if (!database || !activeConnection) {
      return;
    }

    selectDatabase(database);

    if (database !== activeConnection.database) {
      // Se guarda en la conexión para que la elección sobreviva al reinicio.
      saveConnection({ ...activeConnection, database });
    }

    if (!schemasByDatabase[database]) {
      void loadDatabaseSchema({ ...activeConnection, database }, database);
    }
  };

  /**
   * «Consultar»: abre una pestaña de consulta ligada a esa base de datos.
   * Sus sentencias y su autocompletado usan esa base, sin cambiar la sesión
   * ni el resto de pestañas.
   */
  const handleQueryDatabase = () => {
    const database = contextMenu.databaseName;
    setContextMenu((current) => ({ ...current, visible: false }));

    if (!database) {
      return;
    }

    openSqlTab(`Consulta · ${database}`, '', { database });

    if (!schemasByDatabase[database] && activeConnection) {
      void loadDatabaseSchema({ ...activeConnection, database }, database);
    }
  };

  return (
    <>
      <aside
        ref={sidebarRef}
        id="app-sidebar"
        style={{ width: isCollapsed ? COLLAPSED_WIDTH : sidebarWidth }}
        className={cn(
          'fixed left-0 top-8 bottom-7 bg-surface-container-low/95 backdrop-blur-xl z-30 flex flex-col gap-2 h-[calc(100vh-56px)] overflow-hidden transition-[width] duration-200',
          isCollapsed ? 'p-1.5' : 'p-3'
        )}
      >
        {!isCollapsed ? (
          <>
            <div className="min-w-0 flex items-center gap-1">
              <div className="relative flex-1 min-w-0">
                <Search
                  className="absolute left-2.5 top-1/2 -translate-y-1/2 text-outline w-4 h-4 pointer-events-none"
                  strokeWidth={1.75}
                />
                <input
                  id="tree-search"
                  type="text"
                  value={searchValue}
                  onChange={(event) => setSearchValue(event.target.value)}
                  placeholder="Buscar tablas..."
                  className="w-full pl-8 pr-2.5 py-1.5 h-[38px] bg-surface-container-highest text-on-surface placeholder:text-outline text-[12px] rounded-lg focus:outline-none focus:ring-1 focus:ring-primary border border-transparent"
                />
              </div>
              <button
                type="button"
                onClick={handleToggleCollapse}
                className="shrink-0 flex items-center justify-center h-[38px] w-[34px] rounded-lg hover:bg-surface-container-high/60 text-outline hover:text-on-surface transition-colors"
                title="Colapsar panel"
                aria-label="Colapsar panel"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={1.75} />
              </button>
            </div>

            <nav
              className="flex-1 flex flex-col gap-1 overflow-y-auto pr-1 text-[13px] text-on-surface-variant"
              id="tree-navigation"
            >
        {isLoading && (
          <div className="flex items-center gap-2 px-2 py-2 text-[12px] text-primary">
            <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
            <span>Cargando esquema...</span>
          </div>
        )}

        {!isLoading && error && (
          <div className="flex flex-col gap-2 px-2 py-2 text-[12px] text-error">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
              <span className="break-words">{error}</span>
            </div>
            {activeConnection && (
              <button
                type="button"
                onClick={() => void fetchSchema(activeConnection)}
                className="self-start px-2 py-1 rounded-md bg-surface-container-high text-on-surface text-[11px] hover:bg-surface-bright transition-colors"
              >
                Reintentar
              </button>
            )}
          </div>
        )}

        {!isLoading && !error && databases.length === 0 && (
          <p className="px-2 py-2 text-[12px] text-outline">
            El esquema está vacío o aún no hay una conexión activa.
          </p>
        )}

        {databases.map((database) => {
          const dbSchemas = schemasByDatabase[database] ?? [];
          const isDbLoaded = Boolean(schemasByDatabase[database]);
          const isDbActive = database === activeDatabase;
          const isDbExpanded = expandedDatabases[database] ?? isDbActive;
          const isDbLoading = loadingDatabases[database] ?? false;

          return (
            <DatabaseTreeNode
              key={database}
              database={database}
              schemas={dbSchemas}
              isActive={isDbActive}
              isExpanded={isDbExpanded}
              isLoaded={isDbLoaded}
              isLoading={isDbLoading}
              error={databaseErrors[database] || null}
              normalizedSearch={normalizedSearch}
              activeTableName={activeTableName}
              expandedSchemas={expandedSchemas}
              expandedTables={expandedTables}
              isRoutinesExpanded={isRoutinesGroupExpanded}
              onToggle={() => {
                const nextExpanded = !isDbExpanded;
                setExpandedDatabases((current) => ({ ...current, [database]: nextExpanded }));
                if (nextExpanded && !isDbLoaded && !isDbLoading && activeConnection) {
                  void loadDatabaseSchema(activeConnection, database);
                }
              }}
              onRetry={() => {
                if (activeConnection) {
                  void loadDatabaseSchema(activeConnection, database);
                }
              }}
              onToggleSchema={toggleSchema}
              onToggleTable={toggleTable}
              onToggleRoutines={() => setIsRoutinesGroupExpanded((current) => !current)}
              onOpenTable={(tableName) => {
                switchDatabase(database);
                onOpenTable(tableName);
              }}
              onOpenRoutine={(routine) => {
                switchDatabase(database);
                void openRoutineCode(routine);
              }}
              onContextMenu={(event, tableName, routineName) => {
                openContextMenu(event, tableName, routineName, database);
              }}
            />
          );
        })}
      </nav>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1 pt-0">
            <button
              type="button"
              onClick={handleToggleCollapse}
              className="flex items-center justify-center w-8 h-8 rounded hover:bg-surface-container-high/60 text-outline hover:text-on-surface transition-colors"
              title="Expandir panel"
              aria-label="Expandir panel"
            >
              <Menu className="w-5 h-5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={handleToggleCollapse}
              className="flex items-center justify-center w-8 h-8 rounded hover:bg-surface-container-high/60 text-outline hover:text-on-surface transition-colors"
              title="Expandir panel"
              aria-label="Expandir panel"
            >
              <TableIcon className="w-5 h-5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={handleToggleCollapse}
              className="flex items-center justify-center w-8 h-8 rounded hover:bg-surface-container-high/60 text-outline hover:text-on-surface transition-colors"
              title="Expandir panel"
              aria-label="Expandir panel"
            >
              <Code2 className="w-5 h-5" strokeWidth={1.75} />
            </button>
          </div>
        )}
        
        {/* Resize handle */}
        {!isCollapsed && (
          <div
            onMouseDown={handleResizeStart}
            className="absolute top-0 right-0 bottom-0 w-1 cursor-col-resize hover:bg-primary/30 active:bg-primary/50 transition-colors group"
            title="Arrastrar para redimensionar"
          >
            <div className="absolute inset-y-0 -right-1 w-3" />
          </div>
        )}
      </aside>

      {contextMenu.visible && createPortal(
        <div
          ref={contextMenuRef}
          className="fixed z-[100] min-w-[160px] bg-surface-container-high border border-outline-variant/40 rounded-lg shadow-2xl py-1 text-[12px] text-on-surface"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          {contextMenu.routineName !== '' && (
            <button
              type="button"
              onClick={handleViewRoutineCode}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-surface-bright text-left transition-colors"
            >
              <Code2 className="w-[14px] h-[14px] text-secondary" strokeWidth={1.75} />
              <span>Ver código</span>
            </button>
          )}

          {contextMenu.routineName === '' && contextMenu.tableName !== '' && (
            <>
              <button
                type="button"
                onClick={handleViewData}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-surface-bright text-left transition-colors"
              >
                <TableIcon className="w-[14px] h-[14px] text-tertiary" strokeWidth={1.75} />
                <span>Ver datos</span>
              </button>
              <button
                type="button"
                onClick={handleViewFields}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-surface-bright text-left transition-colors"
              >
                <Braces className="w-[14px] h-[14px] text-secondary" strokeWidth={1.75} />
                <span>Ver campos</span>
              </button>
              <div className="my-1 h-px bg-outline-variant/30" />
            </>
          )}
          {contextMenu.routineName === '' && contextMenu.tableName === '' && contextMenu.databaseName !== '' && (
            <>
              <button
                type="button"
                onClick={handleSetDatabaseHere}
                disabled={contextMenu.databaseName === activeConnection?.database}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-surface-bright text-left transition-colors disabled:opacity-60 disabled:cursor-default disabled:hover:bg-transparent"
                id="btn-set-database-here"
                data-database={contextMenu.databaseName}
              >
                {contextMenu.databaseName === activeConnection?.database ? (
                  <Check className="w-[14px] h-[14px] text-primary" strokeWidth={1.75} />
                ) : (
                  <Database className="w-[14px] h-[14px] text-secondary" strokeWidth={1.75} />
                )}
                <span>
                  {contextMenu.databaseName === activeConnection?.database
                    ? 'Base de datos activa'
                    : 'Establecer aquí'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleQueryDatabase}
                className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-surface-bright text-left transition-colors"
                id="btn-query-database"
                data-database={contextMenu.databaseName}
              >
                <Code2 className="w-[14px] h-[14px] text-tertiary" strokeWidth={1.75} />
                <span>Consultar</span>
              </button>
              <div className="my-1 h-px bg-outline-variant/30" />
            </>
          )}

          {contextMenu.routineName === '' && (
            <button
              type="button"
              onClick={handleOpenDiagram}
              className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-surface-bright text-left transition-colors"
            >
              <Network className="w-[14px] h-[14px] text-primary" strokeWidth={1.75} />
              <span>{contextMenu.tableName === '' ? 'Ver diagrama…' : 'Ver diagrama'}</span>
            </button>
          )}
        </div>,
        document.body
      )}

      {isDiagramPickerOpen && (
        <ErdTablePicker
          isOpen
          initialSelection={diagramTableNames ?? []}
          onClose={() => setIsDiagramPickerOpen(false)}
          onConfirm={(selectedTables) => {
            openErdDiagram(selectedTables);
            setIsDiagramPickerOpen(false);
          }}
        />
      )}
    </>
  );
}
