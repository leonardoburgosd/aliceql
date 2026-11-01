import { create } from 'zustand';
import { QueryTab, QueryResult } from '../../../types/database';

interface QueryTabsState {
  tabs: QueryTab[];
  activeTabId: string;

  // Actions
  addTab: (query?: string, title?: string) => string;
  closeTab: (id: string) => void;
  setActiveTabId: (id: string) => void;
  updateTabQuery: (id: string, query: string) => void;
  setTabRunning: (id: string, isRunning: boolean) => void;
  setTabResult: (id: string, result: QueryResult) => void;
  setTabError: (id: string, error: string) => void;
}

const DEFAULT_WELCOME_QUERY = `-- Escribe tu consulta SQL aquí
-- Presiona Ctrl+Enter o F5 para ejecutar

SELECT 1 AS status, '¡Bienvenido a Data Weaver!' AS mensaje;
`;

export const useQueryTabsStore = create<QueryTabsState>((set, get) => ({
  tabs: [
    {
      id: 'tab-1',
      title: 'Consulta 1',
      query: DEFAULT_WELCOME_QUERY,
    },
  ],
  activeTabId: 'tab-1',

  addTab: (query = '', title = '') => {
    const { tabs } = get();
    const newId = `tab-${Date.now()}`;
    const newTab: QueryTab = {
      id: newId,
      title: title || `Consulta ${tabs.length + 1}`,
      query: query || '-- Nueva consulta SQL\nSELECT * FROM ...;\n',
    };

    set({
      tabs: [...tabs, newTab],
      activeTabId: newId,
    });
    return newId;
  },

  closeTab: (id: string) => {
    const { tabs, activeTabId } = get();
    if (tabs.length === 1) return; // Keep at least one tab

    const updated = tabs.filter((t) => t.id !== id);
    let nextActive = activeTabId;
    if (activeTabId === id) {
      nextActive = updated[updated.length - 1].id;
    }

    set({
      tabs: updated,
      activeTabId: nextActive,
    });
  },

  setActiveTabId: (id: string) => set({ activeTabId: id }),

  updateTabQuery: (id: string, query: string) => {
    set((state) => ({
      tabs: state.tabs.map((t) => (t.id === id ? { ...t, query } : t)),
    }));
  },

  setTabRunning: (id: string, isRunning: boolean) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, isRunning, error: isRunning ? null : t.error } : t
      ),
    }));
  },

  setTabResult: (id: string, result: QueryResult) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, isRunning: false, result, error: null } : t
      ),
    }));
  },

  setTabError: (id: string, error: string) => {
    set((state) => ({
      tabs: state.tabs.map((t) =>
        t.id === id ? { ...t, isRunning: false, error, result: null } : t
      ),
    }));
  },
}));

