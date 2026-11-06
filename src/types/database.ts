export type DatabaseType = 'postgres' | 'sqlserver';

export interface ConnectionConfig {
  id: string;
  name: string;
  db_type: DatabaseType;
  host: string;
  port: number;
  user: string;
  password: string;
  database: string;
  ssl: boolean;
  trust_server_certificate: boolean;
}

export interface ForeignKeyInfo {
  column_name: string;
  referenced_table_schema: string;
  referenced_table_name: string;
  referenced_column_name: string;
}

export interface ColumnInfo {
  name: string;
  data_type: string;
  is_nullable: boolean;
  is_primary_key: boolean;
  is_identity?: boolean;
  is_computed?: boolean;
  default_value?: string | null;
}

export interface TableInfo {
  schema: string;
  name: string;
  is_view: boolean;
  columns: ColumnInfo[];
  foreign_keys: ForeignKeyInfo[];
}

export interface RoutineInfo {
  schema: string;
  name: string;
  routine_type: string;
  definition?: string | null;
}

export interface SchemaInfo {
  name: string;
  tables: TableInfo[];
  routines: RoutineInfo[];
}

export type DbValue = string | number | boolean | null | Record<string, unknown> | unknown[];

export interface QueryResult {
  columns: string[];
  rows: DbValue[][];
  rows_affected: number;
  execution_time_ms: number;
  table_name?: string | null;
}

export interface QueryResultWithMeta extends QueryResult {
  statement: string;
  statement_index: number;
}

export interface QueryTab {
  id: string;
  title: string;
  query: string;
  result?: QueryResult | null;
  error?: string | null;
  isRunning?: boolean;
}

