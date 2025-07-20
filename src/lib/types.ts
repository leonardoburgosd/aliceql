export interface Connection {
  id: string;
  name: string;
  type: 'postgresql' | 'sqlserver';
  host: string;
  port: number;
  user: string;
  password?: string;
  database: string;
  ollamaEnabled?: boolean;
  ollamaConfig?: {
    selectedModel?: string;
    lastSchemaUpdate?: Date;
    enableAI?: boolean;
    userId?: string;
    permissions?: string[];
    schemaFilterConfig?: {
      excludedTables?: string[];
      excludedColumns?: string[];
      sensitiveColumnPatterns?: RegExp[];
      includeSampleData?: boolean;
      maxTables?: number;
      includeStoredProcedures?: boolean;
      includeRelations?: boolean;
    };
  };
}

export interface Column {
  name: string;
  type: string;
  isPrimaryKey?: boolean;
  isForeignKey?: boolean;
}

export interface Relation {
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
}

export interface Table {
  name: string;
  schema: string;
  columns: Column[];
}

export interface StoredProcedure {
  name: string;
  schema: string;
  arguments?: string;
  returnType?: string;
  sourceCode?: string;
  createDate?: Date;
  modifyDate?: Date;
}

export interface DatabaseSchema {
  tables: Table[];
  relations: Relation[];
  procedures: StoredProcedure[];
}

// Ollama Types
export interface OllamaModel {
  name: string;
  size: number;
  digest: string;
  modified_at: string;
  details?: {
    format: string;
    family: string;
    families: string[];
    parameter_size: string;
    quantization_level: string;
  };
}

export interface OllamaConnection {
  isConnected: boolean;
  host: string;
  port: number;
  availableModels: OllamaModel[];
  selectedModel: string | null;
}

export interface QueryRequest {
  naturalLanguage: string;
  context: DatabaseSchema;
  connection: Connection;
  selectedModel: string;
}

export interface QueryResponse {
  generatedSQL: string;
  explanation: string;
  confidence: number;
  suggestions?: string[];
}

export interface QueryHistory {
  id: string;
  naturalLanguage: string;
  generatedSQL: string;
  finalSQL: string;
  wasModified: boolean;
  timestamp: Date;
  connectionId: string;
}

export interface OllamaConfig {
  host: string;
  port: number;
  timeout: number;
  defaultModel: string;
  autoConnect: boolean;
  enableHistory: boolean;
  maxHistoryItems: number;
}
