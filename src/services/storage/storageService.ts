import { ConnectionConfig } from '../../types/database';

const CONNECTIONS_STORAGE_KEY = 'aliceql_saved_connections_v3';
const ACTIVE_CONNECTION_ID_KEY = 'aliceql_active_conn_id_v3';

export interface IStorageService {
  getConnections(): ConnectionConfig[];
  saveConnections(connections: ConnectionConfig[]): void;
  getActiveConnectionId(): string | null;
  setActiveConnectionId(id: string | null): void;
}

export class LocalStorageService implements IStorageService {
  getConnections(): ConnectionConfig[] {
    try {
      const raw = localStorage.getItem(CONNECTIONS_STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      // Descarta conexiones de ejemplo persistidas por versiones anteriores.
      return parsed.filter(
        (item): item is ConnectionConfig =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as ConnectionConfig).id === 'string' &&
          !(item as ConnectionConfig).id.startsWith('sample-')
      );
    } catch {
      return [];
    }
  }

  saveConnections(connections: ConnectionConfig[]): void {
    try {
      localStorage.setItem(CONNECTIONS_STORAGE_KEY, JSON.stringify(connections));
    } catch (err) {
      console.error('Error al guardar conexiones en localStorage:', err);
    }
  }

  getActiveConnectionId(): string | null {
    return localStorage.getItem(ACTIVE_CONNECTION_ID_KEY);
  }

  setActiveConnectionId(id: string | null): void {
    if (id) {
      localStorage.setItem(ACTIVE_CONNECTION_ID_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_CONNECTION_ID_KEY);
    }
  }
}

export const storageService: IStorageService = new LocalStorageService();

