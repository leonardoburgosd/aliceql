import { invoke } from '@tauri-apps/api/core';
import type { ConnectionConfig } from '../../types/database';
import type {
  McpAuditEntry,
  McpCreatedToken,
  McpSettings,
  McpSettingsInput,
  McpStatus,
  McpTokenView,
} from '../../types/mcp';

function normalizeError(error: unknown): Error {
  if (typeof error === 'string') return new Error(error);
  if (error instanceof Error) return error;
  return new Error('Error inesperado de comunicación con Tauri');
}

export const mcpService = {
  getStatus(): Promise<McpStatus> {
    return invoke<McpStatus>('mcp_status').catch((error) => {
      throw normalizeError(error);
    });
  },

  getSettings(): Promise<McpSettings> {
    return invoke<McpSettings>('mcp_get_settings').catch((error) => {
      throw normalizeError(error);
    });
  },

  bootstrap(connections: ConnectionConfig[]): Promise<McpStatus> {
    return invoke<McpStatus>('mcp_bootstrap', { connections }).catch((error) => {
      throw normalizeError(error);
    });
  },

  syncConnections(connections: ConnectionConfig[]): Promise<McpStatus> {
    return invoke<McpStatus>('mcp_sync_connections', { connections }).catch((error) => {
      throw normalizeError(error);
    });
  },

  saveSettings(settings: McpSettingsInput, connections: ConnectionConfig[]): Promise<McpStatus> {
    return invoke<McpStatus>('mcp_save_settings', { settings, connections }).catch((error) => {
      throw normalizeError(error);
    });
  },

  start(connections: ConnectionConfig[]): Promise<McpStatus> {
    return invoke<McpStatus>('mcp_start', { connections }).catch((error) => {
      throw normalizeError(error);
    });
  },

  stop(): Promise<McpStatus> {
    return invoke<McpStatus>('mcp_stop').catch((error) => {
      throw normalizeError(error);
    });
  },

  createToken(
    name: string,
    allowWrite: boolean,
    connectionIds: string[]
  ): Promise<McpCreatedToken> {
    return invoke<McpCreatedToken>('mcp_create_token', {
      name,
      allowWrite,
      connectionIds,
    }).catch((error) => {
      throw normalizeError(error);
    });
  },

  updateToken(
    id: string,
    patch: {
      name?: string;
      enabled?: boolean;
      allowWrite?: boolean;
      connectionIds?: string[];
    }
  ): Promise<McpTokenView> {
    return invoke<McpTokenView>('mcp_update_token', { id, ...patch }).catch((error) => {
      throw normalizeError(error);
    });
  },

  deleteToken(id: string): Promise<void> {
    return invoke<void>('mcp_delete_token', { id }).catch((error) => {
      throw normalizeError(error);
    });
  },

  auditLog(limit = 50): Promise<McpAuditEntry[]> {
    return invoke<McpAuditEntry[]>('mcp_audit_log', { limit }).catch((error) => {
      throw normalizeError(error);
    });
  },

  clearAudit(): Promise<void> {
    return invoke<void>('mcp_clear_audit').catch((error) => {
      throw normalizeError(error);
    });
  },
};
