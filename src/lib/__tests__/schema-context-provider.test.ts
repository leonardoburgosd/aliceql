import { SchemaContextProvider } from '../schema-context-provider';
import { SchemaFilter } from '../schema-filter';
import type { Connection, DatabaseSchema } from '../types';

// Mock the database-connections module
jest.mock('../database-connections', () => ({
  executePostgresQuery: jest.fn(),
  executeSqlServerQuery: jest.fn(),
}));

// Mock the schema-filter module
jest.mock('../schema-filter', () => {
  return {
    SchemaFilter: jest.fn().mockImplementation(() => ({
      filterSchema: jest.fn((schema) => schema),
      updateConfig: jest.fn(),
    })),
  };
});

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => {
      store[key] = value.toString();
    },
    removeItem: (key: string) => {
      delete store[key];
    },
    clear: () => {
      store = {};
    },
  };
})();

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
});

describe('SchemaContextProvider', () => {
  let provider: SchemaContextProvider;
  let mockConnection: Connection;
  let mockDbConnections: any;
  let mockSchemaFilter: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();

    mockConnection = {
      id: 'test-connection',
      name: 'Test Connection',
      type: 'postgresql',
      host: 'localhost',
      port: 5432,
      user: 'user',
      database: 'testdb',
    };

    mockDbConnections = require('../database-connections');
    mockSchemaFilter = require('../schema-filter').SchemaFilter;

    provider = new SchemaContextProvider(mockConnection);
  });

  describe('getSchema', () => {
    it('should fetch schema from database on first call', async () => {
      const mockTables = [
        { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        { table_name: 'users', table_schema: 'public', column_name: 'name', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
      ];

      const mockRelations = [
        { from_table: 'orders', from_column: 'user_id', to_table: 'users', to_column: 'id' },
      ];

      const mockProcedures = [
        { name: 'get_user', schema: 'public', source_code: 'SELECT * FROM users' },
      ];

      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockTables });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockRelations });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockProcedures });

      const schema = await provider.getSchema();

      expect(mockDbConnections.executePostgresQuery).toHaveBeenCalledTimes(3);
      expect(schema.tables.length).toBe(1);
      expect(schema.tables[0].name).toBe('users');
      expect(schema.tables[0].columns.length).toBe(2);
      expect(schema.relations.length).toBe(1);
      expect(schema.procedures.length).toBe(1);
    });

    it('should use cached schema on subsequent calls', async () => {
      const mockTables = [
        { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
      ];

      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockTables });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });

      // First call should fetch from database
      await provider.getSchema();
      expect(mockDbConnections.executePostgresQuery).toHaveBeenCalledTimes(3);

      mockDbConnections.executePostgresQuery.mockClear();

      // Second call should use cache
      await provider.getSchema();
      expect(mockDbConnections.executePostgresQuery).not.toHaveBeenCalled();
    });

    it('should handle SQL Server connections', async () => {
      const sqlServerConnection = {
        ...mockConnection,
        type: 'sqlserver',
      };

      provider = new SchemaContextProvider(sqlServerConnection);

      const mockTables = [
        { table_name: 'users', table_schema: 'dbo', column_name: 'id', data_type: 'int', is_nullable: 'NO', is_primary_key: 1, is_foreign_key: 0 },
      ];

      mockDbConnections.executeSqlServerQuery.mockResolvedValueOnce({ rows: mockTables });
      mockDbConnections.executeSqlServerQuery.mockResolvedValueOnce({ rows: [] });
      mockDbConnections.executeSqlServerQuery.mockResolvedValueOnce({ rows: [] });

      const schema = await provider.getSchema();

      expect(mockDbConnections.executeSqlServerQuery).toHaveBeenCalledTimes(3);
      expect(schema.tables.length).toBe(1);
      expect(schema.tables[0].name).toBe('users');
    });

    it('should use fallback cache when database query fails', async () => {
      // First successful call to populate cache
      const mockTables = [
        { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
      ];

      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockTables });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });

      await provider.getSchema();

      // Second call with database error
      mockDbConnections.executePostgresQuery.mockRejectedValueOnce(new Error('Database error'));

      const schema = await provider.getSchema();

      expect(schema.tables.length).toBe(1);
      expect(schema.tables[0].name).toBe('users');
    });
  });

  describe('refreshSchema', () => {
    it('should clear cache and fetch fresh schema', async () => {
      const mockTables = [
        { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
      ];

      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockTables });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });

      // First call to populate cache
      await provider.getSchema();

      mockDbConnections.executePostgresQuery.mockClear();

      // Updated data for second call
      const updatedMockTables = [
        { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        { table_name: 'users', table_schema: 'public', column_name: 'email', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
      ];

      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: updatedMockTables });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });

      // Refresh should clear cache and fetch fresh data
      await provider.refreshSchema();

      expect(mockDbConnections.executePostgresQuery).toHaveBeenCalledTimes(3);
      
      const schema = await provider.getSchema();
      expect(schema.tables[0].columns.length).toBe(2);
    });
  });

  describe('buildContextString', () => {
    it('should format schema for prompts', async () => {
      const mockTables = [
        { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        { table_name: 'users', table_schema: 'public', column_name: 'name', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
      ];

      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockTables });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });

      const contextString = await provider.buildContextString();

      expect(contextString).toContain('Database Schema:');
      expect(contextString).toContain('public.users:');
      expect(contextString).toContain('id: integer (PK)');
      expect(contextString).toContain('name: varchar');
    });
  });

  describe('getRelevantTables', () => {
    it('should identify tables mentioned in natural language query', async () => {
      const mockTables = [
        { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        { table_name: 'users', table_schema: 'public', column_name: 'name', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
        { table_name: 'products', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        { table_name: 'products', table_schema: 'public', column_name: 'name', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
      ];

      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockTables });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });

      const relevantTables = await provider.getRelevantTables('Show me all users');

      expect(relevantTables.length).toBe(1);
      expect(relevantTables[0].name).toBe('users');
    });

    it('should identify tables based on column names', async () => {
      const mockTables = [
        { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        { table_name: 'users', table_schema: 'public', column_name: 'email', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
        { table_name: 'products', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        { table_name: 'products', table_schema: 'public', column_name: 'price', data_type: 'decimal', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
      ];

      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockTables });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });

      const relevantTables = await provider.getRelevantTables('Show me products with price greater than 100');

      expect(relevantTables.length).toBe(1);
      expect(relevantTables[0].name).toBe('products');
    });
  });

  describe('getContextForQuery', () => {
    it('should provide filtered schema context for a query', async () => {
      const mockTables = [
        { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        { table_name: 'users', table_schema: 'public', column_name: 'name', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
        { table_name: 'products', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        { table_name: 'products', table_schema: 'public', column_name: 'name', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
      ];

      const mockRelations = [
        { from_table: 'orders', from_column: 'user_id', to_table: 'users', to_column: 'id' },
      ];

      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockTables });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockRelations });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });

      const schemaContext = await provider.getContextForQuery('Show me all users');

      expect(schemaContext.schema.tables.length).toBe(1);
      expect(schemaContext.schema.tables[0].name).toBe('users');
      expect(schemaContext.formattedForPrompt).toContain('public.users:');
      expect(schemaContext.relevantTables.length).toBe(1);
    });

    it('should apply schema filtering', async () => {
      const mockTables = [
        { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        { table_name: 'users', table_schema: 'public', column_name: 'password', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
      ];

      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: mockTables });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });

      // Mock the SchemaFilter to actually modify the schema
      const mockFilteredSchema = {
        tables: [
          {
            name: 'users',
            schema: 'public',
            columns: [
              { name: 'id', type: 'integer', isPrimaryKey: true },
              { name: 'password', type: 'sensitive_data' }, // Filtered
            ],
          },
        ],
        relations: [],
        procedures: [],
      };

      (SchemaFilter as jest.Mock).mockImplementation(() => ({
        filterSchema: jest.fn().mockReturnValue(mockFilteredSchema),
        updateConfig: jest.fn(),
      }));

      provider = new SchemaContextProvider(mockConnection);
      const schemaContext = await provider.getContextForQuery('Show me all users');

      expect(schemaContext.schema.tables[0].columns[1].type).toBe('sensitive_data');
    });
  });
});