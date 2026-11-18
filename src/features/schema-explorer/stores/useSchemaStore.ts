import { create } from 'zustand';
import { SchemaInfo, ConnectionConfig } from '../../../types/database';
import { databaseService } from '../../../services/platform/databaseService';

interface SchemaState {
  /** Esquema de la base de datos activa (lo consumen el buscador, el ERD y los pickers) */
  schemas: SchemaInfo[];
  /** Esquema por base de datos del servidor */
  schemasByDatabase: Record<string, SchemaInfo[]>;
  /** Bases de datos disponibles en el servidor de la conexión activa */
  databases: string[];
  /** Base de datos que se está mostrando */
  activeDatabase: string | null;
  loadingDatabases: Record<string, boolean>;
  databaseErrors: Record<string, string>;
  isLoading: boolean;
  error: string | null;
  filterText: string;

  // Actions
  fetchSchema: (config: ConnectionConfig) => Promise<boolean>;
  loadDatabases: (config: ConnectionConfig) => Promise<void>;
  loadDatabaseSchema: (config: ConnectionConfig, database: string) => Promise<boolean>;
  selectDatabase: (database: string) => void;
  setFilterText: (text: string) => void;
  clearSchema: () => void;
}

export const useSchemaStore = create<SchemaState>((set, get) => ({
  schemas: [],
  schemasByDatabase: {},
  databases: [],
  activeDatabase: null,
  loadingDatabases: {},
  databaseErrors: {},
  isLoading: false,
  error: null,
  filterText: '',

  fetchSchema: async (config: ConnectionConfig) => {
    set({ isLoading: true, error: null });
    try {
      const data = await databaseService.getSchema(config);
      set((state) => ({
        schemas: data,
        schemasByDatabase: { ...state.schemasByDatabase, [config.database]: data },
        activeDatabase: config.database,
        isLoading: false,
        error: null,
      }));
      void get().loadDatabases(config);
      return true;
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      set({ schemas: [], isLoading: false, error: errorMsg });
      return false;
    }
  },

  /**
   * Obtiene la lista de bases de datos del servidor. Si no se pueden listar,
   * se mantiene al menos la base de la conexión para no dejar el árbol vacío.
   */
  loadDatabases: async (config: ConnectionConfig) => {
    try {
      const found = await databaseService.listDatabases(config);
      const databases = found.length > 0 ? found : [config.database];
      set({ databases });
    } catch {
      set({ databases: [config.database] });
    }
  },

  /** Carga (y cachea) el esquema de una base concreta, bajo demanda. */
  loadDatabaseSchema: async (config: ConnectionConfig, database: string) => {
    if (get().schemasByDatabase[database] || get().loadingDatabases[database]) {
      return true;
    }

    set((state) => ({
      loadingDatabases: { ...state.loadingDatabases, [database]: true },
      databaseErrors: { ...state.databaseErrors, [database]: '' },
    }));

    try {
      const data = await databaseService.getSchema({ ...config, database });
      const isActive = (get().activeDatabase ?? config.database) === database;

      set((state) => ({
        schemasByDatabase: { ...state.schemasByDatabase, [database]: data },
        loadingDatabases: { ...state.loadingDatabases, [database]: false },
        ...(isActive ? { schemas: data } : {}),
      }));
      return true;
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      set((state) => ({
        loadingDatabases: { ...state.loadingDatabases, [database]: false },
        databaseErrors: { ...state.databaseErrors, [database]: errorMsg },
      }));
      return false;
    }
  },

  selectDatabase: (database: string) =>
    set((state) => ({
      activeDatabase: database,
      schemas: state.schemasByDatabase[database] ?? [],
    })),

  setFilterText: (text: string) => set({ filterText: text }),

  clearSchema: () =>
    set({
      schemas: [],
      schemasByDatabase: {},
      databases: [],
      activeDatabase: null,
      loadingDatabases: {},
      databaseErrors: {},
      isLoading: false,
      error: null,
    }),
}));
