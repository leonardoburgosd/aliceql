import { create } from 'zustand';
import { mcpService } from '../../../services/platform/mcpService';
import { useConnectionStore } from '../../connection/stores/useConnectionStore';
import type {
  McpAuditEntry,
  McpSettings,
  McpSettingsInput,
  McpStatus,
  McpTokenView,
} from '../../../types/mcp';

function toMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  return 'Error inesperado al comunicarse con el servidor MCP.';
}

let hasBootstrapped = false;

interface TokenPatch {
  name?: string;
  enabled?: boolean;
  allowWrite?: boolean;
  connectionIds?: string[];
}

interface McpStoreState {
  status: McpStatus | null;
  settings: McpSettings | null;
  audit: McpAuditEntry[];
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;
  createdToken: string | null;

  bootstrap: () => Promise<void>;
  refresh: () => Promise<void>;
  saveSettings: (input: McpSettingsInput) => Promise<void>;
  createToken: (
    name: string,
    allowWrite: boolean,
    connectionIds: string[]
  ) => Promise<boolean>;
  updateToken: (id: string, patch: TokenPatch) => Promise<void>;
  deleteToken: (id: string) => Promise<void>;
  refreshAudit: () => Promise<void>;
  clearAudit: () => Promise<void>;
  clearCreatedToken: () => void;
  clearError: () => void;
}

function connectionsSnapshot() {
  return useConnectionStore.getState().connections;
}

export const useMcpStore = create<McpStoreState>((set, get) => ({
  status: null,
  settings: null,
  audit: [],
  isLoading: false,
  isSaving: false,
  error: null,
  createdToken: null,

  bootstrap: async () => {
    if (hasBootstrapped) {
      return;
    }
    hasBootstrapped = true;

    try {
      const [status, settings] = await Promise.all([
        mcpService.getStatus(),
        mcpService.getSettings(),
      ]);
      set({ status, settings });

      // Si el servidor estaba activo, se arranca con las conexiones actuales.
      const nextStatus = await mcpService.bootstrap(connectionsSnapshot());
      set({ status: nextStatus });
    } catch (error) {
      set({ error: toMessage(error) });
    }
  },

  refresh: async () => {
    set({ isLoading: true, error: null });
    try {
      const [status, settings, audit] = await Promise.all([
        mcpService.getStatus(),
        mcpService.getSettings(),
        mcpService.auditLog(30),
      ]);
      set({ status, settings, audit });
    } catch (error) {
      set({ error: toMessage(error) });
    } finally {
      set({ isLoading: false });
    }
  },

  saveSettings: async (input) => {
    set({ isSaving: true, error: null });
    try {
      const status = await mcpService.saveSettings(input, connectionsSnapshot());
      const settings = await mcpService.getSettings();
      set({ status, settings });
    } catch (error) {
      set({ error: toMessage(error) });
      throw error;
    } finally {
      set({ isSaving: false });
    }
  },

  createToken: async (name, allowWrite, connectionIds) => {
    set({ isSaving: true, error: null });
    try {
      const created = await mcpService.createToken(name, allowWrite, connectionIds);
      const settings = await mcpService.getSettings();
      set({ settings, createdToken: created.token });
      return true;
    } catch (error) {
      set({ error: toMessage(error) });
      return false;
    } finally {
      set({ isSaving: false });
    }
  },

  updateToken: async (id, patch) => {
    set({ error: null });
    try {
      const updated = await mcpService.updateToken(id, patch);
      const settings = get().settings;
      if (settings) {
        set({
          settings: {
            ...settings,
            tokens: settings.tokens.map((token) => (token.id === id ? updated : token)),
          },
        });
      }
    } catch (error) {
      set({ error: toMessage(error) });
    }
  },

  deleteToken: async (id) => {
    set({ error: null });
    try {
      await mcpService.deleteToken(id);
      const settings = get().settings;
      if (settings) {
        set({
          settings: {
            ...settings,
            tokens: settings.tokens.filter((token) => token.id !== id),
          },
        });
      }
    } catch (error) {
      set({ error: toMessage(error) });
    }
  },

  refreshAudit: async () => {
    try {
      const audit = await mcpService.auditLog(30);
      set({ audit });
    } catch (error) {
      set({ error: toMessage(error) });
    }
  },

  clearAudit: async () => {
    try {
      await mcpService.clearAudit();
      set({ audit: [] });
    } catch (error) {
      set({ error: toMessage(error) });
    }
  },

  clearCreatedToken: () => set({ createdToken: null }),
  clearError: () => set({ error: null }),
}));

export function scopeLabel(token: McpTokenView): string {
  if (token.connectionIds.length === 0) {
    return 'Todas las conexiones';
  }
  return token.connectionIds.length === 1
    ? '1 conexión'
    : `${token.connectionIds.length} conexiones`;
}
