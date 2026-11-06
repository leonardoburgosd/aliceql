import { invoke } from '@tauri-apps/api/core';
import { ConnectionConfig, QueryResult, SchemaInfo } from '../../types/database';

export interface IDatabaseService {
  testConnection(config: ConnectionConfig): Promise<string>;
  listDatabases(config: ConnectionConfig): Promise<string[]>;
  getSchema(config: ConnectionConfig): Promise<SchemaInfo[]>;
  executeQuery(config: ConnectionConfig, sql: string): Promise<QueryResult>;
  getRoutineDefinition(
    config: ConnectionConfig,
    schema: string,
    name: string
  ): Promise<string | null>;
}

export class TauriDatabaseService implements IDatabaseService {
  async testConnection(config: ConnectionConfig): Promise<string> {
    try {
      return await invoke<string>('test_connection', { config });
    } catch (err: unknown) {
      throw this.normalizeError(err);
    }
  }

  async listDatabases(config: ConnectionConfig): Promise<string[]> {
    try {
      return await invoke<string[]>('list_databases', { config });
    } catch (err: unknown) {
      throw this.normalizeError(err);
    }
  }

  async getSchema(config: ConnectionConfig): Promise<SchemaInfo[]> {
    try {
      return await invoke<SchemaInfo[]>('get_schema', { config });
    } catch (err: unknown) {
      throw this.normalizeError(err);
    }
  }

  async executeQuery(config: ConnectionConfig, sql: string): Promise<QueryResult> {
    try {
      return await invoke<QueryResult>('execute_query', { config, sql });
    } catch (err: unknown) {
      throw this.normalizeError(err);
    }
  }

  async getRoutineDefinition(
    config: ConnectionConfig,
    schema: string,
    name: string
  ): Promise<string | null> {
    try {
      return await invoke<string | null>('get_routine_definition', {
        config,
        schema,
        name,
      });
    } catch (err: unknown) {
      throw this.normalizeError(err);
    }
  }

  private normalizeError(err: unknown): Error {
    if (typeof err === 'string') return new Error(err);
    if (err instanceof Error) return err;
    return new Error('Error inesperado de comunicación con Tauri');
  }
}

export const databaseService: IDatabaseService = new TauriDatabaseService();

