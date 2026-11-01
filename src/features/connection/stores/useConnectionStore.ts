import { create } from 'zustand';
import { ConnectionConfig } from '../../../types/database';
import { storageService } from '../../../services/storage/storageService';
import { databaseService } from '../../../services/platform/databaseService';

interface ConnectionState {
  connections: ConnectionConfig[];
  activeConnection: ConnectionConfig | null;
  isTesting: boolean;
  testResult: { success: boolean; message: string } | null;

  // Actions
  initializeConnections: () => void;
  selectConnection: (conn: ConnectionConfig) => void;
  saveConnection: (conn: ConnectionConfig) => void;
  deleteConnection: (id: string) => void;
  testConnection: (conn: ConnectionConfig) => Promise<boolean>;
  clearTestResult: () => void;
}

export const useConnectionStore = create<ConnectionState>((set, get) => ({
  connections: [],
  activeConnection: null,
  isTesting: false,
  testResult: null,

  initializeConnections: () => {
    const saved = storageService.getConnections();
    const activeId = storageService.getActiveConnectionId();
    let active = saved.find((c) => c.id === activeId) || null;

    if (!active && saved.length > 0) {
      active = saved[0];
      storageService.setActiveConnectionId(active.id);
    }

    set({ connections: saved, activeConnection: active });
  },

  selectConnection: (conn: ConnectionConfig) => {
    storageService.setActiveConnectionId(conn.id);
    set({ activeConnection: conn });
  },

  saveConnection: (conn: ConnectionConfig) => {
    const { connections } = get();
    let updated: ConnectionConfig[];

    if (connections.some((c) => c.id === conn.id)) {
      updated = connections.map((c) => (c.id === conn.id ? conn : c));
    } else {
      updated = [...connections, conn];
    }

    storageService.saveConnections(updated);
    storageService.setActiveConnectionId(conn.id);
    set({ connections: updated, activeConnection: conn });
  },

  deleteConnection: (id: string) => {
    const { connections, activeConnection } = get();
    const updated = connections.filter((c) => c.id !== id);
    storageService.saveConnections(updated);

    let nextActive = activeConnection;
    if (activeConnection?.id === id) {
      nextActive = updated.length > 0 ? updated[0] : null;
      storageService.setActiveConnectionId(nextActive ? nextActive.id : null);
    }

    set({ connections: updated, activeConnection: nextActive });
  },

  testConnection: async (conn: ConnectionConfig) => {
    set({ isTesting: true, testResult: null });
    try {
      const msg = await databaseService.testConnection(conn);
      set({
        isTesting: false,
        testResult: { success: true, message: msg || '¡Conexión establecida correctamente!' },
      });
      return true;
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      set({
        isTesting: false,
        testResult: { success: false, message: errorMsg },
      });
      return false;
    }
  },

  clearTestResult: () => set({ testResult: null }),
}));

