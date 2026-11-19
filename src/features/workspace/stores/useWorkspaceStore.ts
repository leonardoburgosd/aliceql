import { create } from 'zustand';

export type WorkspaceTabKind = 'table' | 'fields' | 'file' | 'query' | 'erd';

export interface WorkspaceTab {
  readonly id: string;
  readonly kind: WorkspaceTabKind;
  readonly title: string;
  readonly tableName?: string;
  readonly fileName?: string;
  readonly filePath?: string;
  readonly tableNames?: string[];
  query?: string;
  /** Base de datos contra la que se ejecuta la consulta (y su autocompletado). */
  readonly database?: string;
  /** La consulta actual fue generada por la IA (se advierte al ejecutar cambios). */
  aiGenerated?: boolean;
}

export interface QueryExecutionStatus {
  status: 'idle' | 'running' | 'success' | 'error';
  executionTimeMs: number;
  statementCount: number;
  totalRows: number;
}

export const ERD_DIAGRAM_TAB_ID = 'tab-erd-diagram';

export const DEFAULT_QUERY = `SELECT *
FROM dbo.Customer
WHERE is_active = true
LIMIT 50;`;

export const SQL_SERVER_DEFAULT_QUERY = `SELECT TOP 50 *
FROM dbo.Customer
WHERE is_active = 1;`;

interface WorkspaceState {
  tabs: WorkspaceTab[];
  activeTabId: string | null;
  selectedTableName: string;
  queryCounter: number;
  queryExecutionStatus: QueryExecutionStatus | null;

  resetWorkspace: () => void;
  openTable: (tableName: string) => void;
  openFields: (tableName: string) => void;
  openErd: (tableName: string) => void;
  openErdDiagram: (tableNames: string[]) => string;
  setErdTables: (id: string, tableNames: string[]) => void;
  openFile: (fileName: string) => void;
  openSqlTab: (title: string, query: string, options?: { database?: string }) => string;
  openSqlFileTab: (path: string, name: string, content: string) => string;
  updateTabFilePath: (id: string, path: string, name: string) => void;
  addQuery: () => string;
  closeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  updateTabQuery: (id: string, query: string) => void;
  setTabAiGenerated: (id: string, aiGenerated: boolean) => void;
  syncQueryDialect: (databaseEngine: string) => void;
  setQueryExecutionStatus: (status: QueryExecutionStatus | null) => void;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export const useWorkspaceStore = create<WorkspaceState>((set, get) => ({
  tabs: [],
  activeTabId: null,
  selectedTableName: '',
  queryCounter: 0,
  queryExecutionStatus: null,

  resetWorkspace: () => {
    const tab: WorkspaceTab = {
      id: `tab-query-${Date.now()}`,
      kind: 'query',
      title: 'Query 1',
      query: '',
    };

    set({
      tabs: [tab],
      activeTabId: tab.id,
      selectedTableName: '',
      queryCounter: 1,
      queryExecutionStatus: null,
    });
  },

  openTable: (tableName) => {
    const existing = get().tabs.find(
      (tab) => tab.kind === 'table' && tab.tableName === tableName
    );

    if (existing) {
      set({ activeTabId: existing.id, selectedTableName: tableName });
      return;
    }

    const newTab: WorkspaceTab = {
      id: `tab-table-${slugify(tableName)}-${Date.now()}`,
      kind: 'table',
      title: tableName,
      tableName,
    };

    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
      selectedTableName: tableName,
    }));
  },

  openFields: (tableName) => {
    const existing = get().tabs.find(
      (tab) => tab.kind === 'fields' && tab.tableName === tableName
    );

    if (existing) {
      set({ activeTabId: existing.id, selectedTableName: tableName });
      return;
    }

    const newTab: WorkspaceTab = {
      id: `tab-fields-${slugify(tableName)}-${Date.now()}`,
      kind: 'fields',
      title: `[Campos] ${tableName}`,
      tableName,
    };

    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
      selectedTableName: tableName,
    }));
  },

  openErd: (tableName) => {
    const existing = get().tabs.find(
      (tab) => tab.kind === 'erd' && tab.tableName === tableName
    );

    if (existing) {
      set({ activeTabId: existing.id, selectedTableName: tableName });
      return;
    }

    const newTab: WorkspaceTab = {
      id: `tab-erd-${slugify(tableName)}-${Date.now()}`,
      kind: 'erd',
      title: `[ERD] ${tableName}`,
      tableName,
      tableNames: [tableName],
    };

    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
      selectedTableName: tableName,
    }));
  },

  openErdDiagram: (tableNames) => {
    const existing = get().tabs.find((tab) => tab.id === ERD_DIAGRAM_TAB_ID);

    if (existing) {
      set((state) => ({
        tabs: state.tabs.map((tab) =>
          tab.id === ERD_DIAGRAM_TAB_ID ? { ...tab, tableNames } : tab
        ),
        activeTabId: ERD_DIAGRAM_TAB_ID,
        selectedTableName: tableNames[0] ?? '',
      }));
      return ERD_DIAGRAM_TAB_ID;
    }

    const newTab: WorkspaceTab = {
      id: ERD_DIAGRAM_TAB_ID,
      kind: 'erd',
      title: '[ERD] Diagrama',
      tableNames,
    };

    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
      selectedTableName: tableNames[0] ?? '',
    }));

    return newTab.id;
  },

  setErdTables: (id, tableNames) => {
    const title = tableNames.length === 1 ? `[ERD] ${tableNames[0]}` : '[ERD] Diagrama';

    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === id
          ? {
              ...tab,
              title,
              tableNames,
              tableName: tableNames.length === 1 ? tableNames[0] : undefined,
            }
          : tab
      ),
      selectedTableName: tableNames[0] ?? state.selectedTableName,
    }));
  },

  openFile: (fileName) => {
    const existing = get().tabs.find(
      (tab) => tab.kind === 'file' && tab.fileName === fileName
    );

    if (existing) {
      set({ activeTabId: existing.id });
      return;
    }

    const newTab: WorkspaceTab = {
      id: `tab-file-${slugify(fileName)}-${Date.now()}`,
      kind: 'file',
      title: fileName,
      fileName,
    };

    set((state) => ({ tabs: [...state.tabs, newTab], activeTabId: newTab.id }));
  },

  openSqlTab: (title, query, options) => {
    const database = options?.database;
    const existing = get().tabs.find(
      (tab) => tab.kind === 'query' && tab.title === title && tab.database === database
    );

    if (existing) {
      set({ activeTabId: existing.id });
      return existing.id;
    }

    const newTab: WorkspaceTab = {
      id: `tab-query-${Date.now()}`,
      kind: 'query',
      title,
      query,
      ...(database ? { database } : {}),
    };

    set((state) => ({ tabs: [...state.tabs, newTab], activeTabId: newTab.id }));

    return newTab.id;
  },

  openSqlFileTab: (path, name, content) => {
    const existing = get().tabs.find(
      (tab) => tab.kind === 'query' && tab.filePath === path
    );

    if (existing) {
      set({ activeTabId: existing.id });
      return existing.id;
    }

    const newTab: WorkspaceTab = {
      id: `tab-query-file-${Date.now()}`,
      kind: 'query',
      title: name,
      query: content,
      filePath: path,
    };

    set((state) => ({ tabs: [...state.tabs, newTab], activeTabId: newTab.id }));

    return newTab.id;
  },

  updateTabFilePath: (id, path, name) => {
    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.id === id ? { ...tab, filePath: path, title: name } : tab
      ),
    }));
  },

  addQuery: () => {
    const nextCounter = get().queryCounter + 1;
    const newTab: WorkspaceTab = {
      id: `tab-query-${Date.now()}`,
      kind: 'query',
      title: `Query ${nextCounter}`,
      query: 'SELECT *\nFROM \nWHERE ;',
    };

    set((state) => ({
      tabs: [...state.tabs, newTab],
      activeTabId: newTab.id,
      queryCounter: nextCounter,
    }));

    return newTab.id;
  },

  closeTab: (id) => {
    const { tabs, activeTabId } = get();
    const closingIndex = tabs.findIndex((tab) => tab.id === id);

    if (closingIndex === -1) {
      return;
    }

    const remaining = tabs.filter((tab) => tab.id !== id);
    let nextActiveId = activeTabId;

    if (activeTabId === id) {
      const nextTab = remaining[closingIndex] ?? remaining[closingIndex - 1] ?? null;
      nextActiveId = nextTab ? nextTab.id : null;
    }

    set({ tabs: remaining, activeTabId: nextActiveId });
  },

  setActiveTab: (id) => {
    const tab = get().tabs.find((item) => item.id === id);
    if (!tab) {
      return;
    }

    set({
      activeTabId: id,
      ...(tab.tableName ? { selectedTableName: tab.tableName } : {}),
    });
  },

  updateTabQuery: (id, query) => {
    set((state) => ({
      tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, query } : tab)),
    }));
  },

  setTabAiGenerated: (id, aiGenerated) => {
    set((state) => ({
      tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, aiGenerated } : tab)),
    }));
  },

  syncQueryDialect: (databaseEngine) => {
    const isSqlServer = databaseEngine.trim().toLowerCase().includes('sql server');
    const nextTemplate = isSqlServer ? SQL_SERVER_DEFAULT_QUERY : DEFAULT_QUERY;
    const templates = new Set([DEFAULT_QUERY, SQL_SERVER_DEFAULT_QUERY]);

    set((state) => ({
      tabs: state.tabs.map((tab) =>
        tab.kind === 'query' && tab.query !== undefined && templates.has(tab.query)
          ? { ...tab, query: nextTemplate }
          : tab
      ),
    }));
  },

  setQueryExecutionStatus: (status) => {
    set({ queryExecutionStatus: status });
  },
}));
