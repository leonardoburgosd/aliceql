import { ConnectionConfig } from '../../types/database';

const CONNECTIONS_STORAGE_KEY = 'aliceql_saved_connections_v2';
const ACTIVE_CONNECTION_ID_KEY = 'aliceql_active_conn_id_v2';

export const DEFAULT_SAMPLE_CONNECTIONS: ConnectionConfig[] = [
  {
    id: 'sample-pg',
    name: 'PostgreSQL Local',
    db_type: 'postgres',
    host: 'localhost',
    port: 5432,
    user: 'postgres',
    password: '',
    database: 'postgres',
    ssl: false,
    trust_server_certificate: true,
  },
  {
    id: 'sample-sqlserver',
    name: 'SQL Server Local',
    db_type: 'sqlserver',
    host: 'localhost',
    port: 1433,
    user: 'sa',
    password: '',
    database: 'master',
    ssl: false,
    trust_server_certificate: true,
  },
];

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
        this.saveConnections(DEFAULT_SAMPLE_CONNECTIONS);
        return DEFAULT_SAMPLE_CONNECTIONS;
      }
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_SAMPLE_CONNECTIONS;
    } catch {
      return DEFAULT_SAMPLE_CONNECTIONS;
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

