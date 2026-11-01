import { create } from 'zustand';
import { SchemaInfo, ConnectionConfig } from '../../../types/database';
import { databaseService } from '../../../services/platform/databaseService';

interface SchemaState {
  schemas: SchemaInfo[];
  isLoading: boolean;
  error: string | null;
  filterText: string;

  // Actions
  fetchSchema: (config: ConnectionConfig) => Promise<void>;
  setFilterText: (text: string) => void;
  clearSchema: () => void;
}

export const useSchemaStore = create<SchemaState>((set) => ({
  schemas: [],
  isLoading: false,
  error: null,
  filterText: '',

  fetchSchema: async (config: ConnectionConfig) => {
    set({ isLoading: true, error: null });
    try {
      const data = await databaseService.getSchema(config);
      set({ schemas: data, isLoading: false, error: null });
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      set({ schemas: [], isLoading: false, error: errorMsg });
    }
  },

  setFilterText: (text: string) => set({ filterText: text }),

  clearSchema: () => set({ schemas: [], isLoading: false, error: null }),
}));

