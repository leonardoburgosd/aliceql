import { OllamaService } from '../ollama-service';
import { SchemaContextProvider } from '../schema-context-provider';
import { SQLValidator } from '../sql-validator';
import { QueryHistoryAnalyzer } from '../query-history-analyzer';
import type { Connection, DatabaseSchema, QueryRequest, QueryHistory } from '../types';

// Mock the ollama package
jest.mock('ollama', () => ({
  Ollama: jest.fn().mockImplementation(() => ({
    list: jest.fn(),
    generate: jest.fn(),
  })),
}));

// Mock the database-connections module
jest.mock('../database-connections', () => ({
  executePostgresQuery: jest.fn(),
  executeSqlServerQuery: jest.fn(),
}));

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

describe('Ollama Integration Tests', () => {
  let ollamaService: OllamaService;
  let schemaContextProvider: SchemaContextProvider;
  let mockConnection: Connection;
  let mockSchema: DatabaseSchema;
  let mockOllama: any;
  let mockDbConnections: any;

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

    mockSchema = {
      tables: [
        {
          name: 'users',
          schema: 'public',
          columns: [
            { name: 'id', type: 'integer', isPrimaryKey: true },
            { name: 'name', type: 'varchar' },
            { name: 'email', type: 'varchar' },
            { name: 'created_at', type: 'timestamp' },
          ],
        },
        {
          name: 'orders',
          schema: 'public',
          columns: [
            { name: 'id', type: 'integer', isPrimaryKey: true },
            { name: 'user_id', type: 'integer', isForeignKey: true },
            { name: 'total', type: 'decimal' },
            { name: 'status', type: 'varchar' },
            { name: 'created_at', type: 'timestamp' },
          ],
        },
      ],
      relations: [
        {
          fromTable: 'orders',
          fromColumn: 'user_id',
          toTable: 'users',
          toColumn: 'id',
        },
      ],
      procedures: [],
    };

    ollamaService = new OllamaService();
    schemaContextProvider = new SchemaContextProvider(mockConnection);
    mockOllama = (ollamaService as any).ollama;
    mockDbConnections = require('../database-connections');

    // Mock database connections to return schema
    mockDbConnections.executePostgresQuery.mockImplementation((conn, query) => {
      if (query.includes('information_schema.tables')) {
        return {
          rows: [
            { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
            { table_name: 'users', table_schema: 'public', column_name: 'name', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
            { table_name: 'users', table_schema: 'public', column_name: 'email', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
            { table_name: 'users', table_schema: 'public', column_name: 'created_at', data_type: 'timestamp', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
            { table_name: 'orders', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
            { table_name: 'orders', table_schema: 'public', column_name: 'user_id', data_type: 'integer', is_nullable: 'YES', is_primary_key: false, is_foreign_key: true },
            { table_name: 'orders', table_schema: 'public', column_name: 'total', data_type: 'decimal', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
            { table_name: 'orders', table_schema: 'public', column_name: 'status', data_type: 'varchar', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
            { table_name: 'orders', table_schema: 'public', column_name: 'created_at', data_type: 'timestamp', is_nullable: 'YES', is_primary_key: false, is_foreign_key: false },
          ],
        };
      } else if (query.includes('information_schema.table_constraints')) {
        return {
          rows: [
            { from_table: 'orders', from_column: 'user_id', to_table: 'users', to_column: 'id' },
          ],
        };
      } else {
        return { rows: [] };
      }
    });

    // Mock Ollama list to return models
    mockOllama.list.mockResolvedValue({
      models: [
        {
          name: 'llama3',
          size: 1000000,
          digest: 'abc123',
          modified_at: new Date(),
          details: {
            format: 'gguf',
            family: 'llama',
            families: ['llama'],
            parameter_size: '7B',
            quantization_level: 'Q4_0',
          },
        },
      ],
    });

    // Mock Ollama generate to return SQL
    mockOllama.generate.mockResolvedValue({
      response: JSON.stringify({
        sql: 'SELECT * FROM users WHERE created_at > NOW() - INTERVAL \'7 days\'',
        explanation: 'This query selects all users who registered in the last 7 days',
        confidence: 90,
      }),
    });
  });

  describe('End-to-End Query Generation Flow', () => {
    it('should generate SQL from natural language query', async () => {
      // Step 1: Connect to Ollama
      await ollamaService.checkConnection();
      expect(ollamaService.getConnectionStatus()).toBe(true);

      // Step 2: Select a model
      await ollamaService.selectModel('llama3');
      expect(ollamaService.getSelectedModel()).toBe('llama3');

      // Step 3: Get schema context
      const schemaContext = await schemaContextProvider.getContextForQuery('Show me users who registered in the last week');
      expect(schemaContext.relevantTables.length).toBeGreaterThan(0);
      expect(schemaContext.formattedForPrompt).toContain('users');

      // Step 4: Generate SQL query
      const request: QueryRequest = {
        naturalLanguage: 'Show me users who registered in the last week',
        context: schemaContext.schema,
        connection: mockConnection,
        selectedModel: 'llama3',
      };

      const result = await ollamaService.generateQuery(request);
      
      expect(result.generatedSQL).toBe('SELECT * FROM users WHERE created_at > NOW() - INTERVAL \'7 days\'');
      expect(result.explanation).toBe('This query selects all users who registered in the last 7 days');
      expect(result.confidence).toBe(90);

      // Verify that the correct prompt was sent to Ollama
      const generateCall = mockOllama.generate.mock.calls[1][0]; // First call was for model selection
      expect(generateCall.prompt).toContain('DATABASE SCHEMA:');
      expect(generateCall.prompt).toContain('users');
      expect(generateCall.prompt).toContain('NATURAL LANGUAGE QUERY: Show me users who registered in the last week');
    });

    it('should handle query history for improved results', async () => {
      // Setup query history
      const queryHistory: QueryHistory[] = [
        {
          id: '1',
          naturalLanguage: 'Show me all users',
          generatedSQL: 'SELECT * FROM users',
          finalSQL: 'SELECT id, name, email FROM users',
          wasModified: true,
          timestamp: new Date(),
          connectionId: 'test-connection',
        },
      ];

      // Mock QueryHistoryAnalyzer
      jest.spyOn(QueryHistoryAnalyzer, 'analyzeModifications').mockReturnValue({
        patterns: [
          { type: 'column_selection', description: 'User prefers specific columns instead of SELECT *', confidence: 0.9 },
        ],
        suggestions: ['Consider selecting specific columns instead of using SELECT *'],
      });

      jest.spyOn(QueryHistoryAnalyzer, 'extractContextForPrompt').mockReturnValue(
        'Example 1: Natural Language: Show me all users\nGenerated: SELECT * FROM users\nModified: SELECT id, name, email FROM users'
      );

      // Connect and select model
      await ollamaService.checkConnection();
      await ollamaService.selectModel('llama3');

      // Get schema context
      const schemaContext = await schemaContextProvider.getContextForQuery('Show me active users');

      // Generate SQL query with history
      const request: QueryRequest = {
        naturalLanguage: 'Show me active users',
        context: schemaContext.schema,
        connection: mockConnection,
        selectedModel: 'llama3',
      };

      // Mock Ollama to return improved SQL based on history
      mockOllama.generate.mockResolvedValueOnce({
        response: JSON.stringify({
          sql: 'SELECT id, name, email FROM users WHERE active = true',
          explanation: 'This query selects active users with specific columns based on your preferences',
          confidence: 95,
          suggestions: ['You can add ORDER BY name to sort the results'],
        }),
      });

      const result = await ollamaService.generateQuery(request, queryHistory);
      
      expect(result.generatedSQL).toBe('SELECT id, name, email FROM users WHERE active = true');
      expect(result.explanation).toContain('based on your preferences');
      expect(result.suggestions).toContain('You can add ORDER BY name to sort the results');

      // Verify that history context was included in the prompt
      const generateCall = mockOllama.generate.mock.calls[1][0];
      expect(generateCall.prompt).toContain('Example 1:');
      expect(generateCall.prompt).toContain('USER MODIFICATION PATTERNS:');
    });

    it('should handle errors gracefully', async () => {
      // Connect and select model
      await ollamaService.checkConnection();
      await ollamaService.selectModel('llama3');

      // Get schema context
      const schemaContext = await schemaContextProvider.getContextForQuery('Show me users');

      // Mock Ollama to return invalid SQL
      mockOllama.generate.mockResolvedValueOnce({
        response: JSON.stringify({
          sql: 'SELECT * FROM users; DROP TABLE users;',
          explanation: 'This query selects users and then drops the table',
          confidence: 50,
        }),
      });

      // Generate SQL query
      const request: QueryRequest = {
        naturalLanguage: 'Show me users',
        context: schemaContext.schema,
        connection: mockConnection,
        selectedModel: 'llama3',
      };

      // Mock SQLValidator to reject dangerous SQL
      jest.spyOn(SQLValidator, 'validateSQL').mockReturnValueOnce({
        isValid: false,
        sanitizedSQL: 'SELECT * FROM users',
        errors: ['SQL contains dangerous operations'],
        warnings: [],
        securityIssues: [
          {
            type: 'dangerous_operation',
            description: 'SQL contains multiple statements with dangerous operations',
            severity: 'critical',
          },
        ],
      });

      // Should throw error for dangerous SQL
      await expect(ollamaService.generateQuery(request)).rejects.toThrow();

      // Mock connection failure
      mockOllama.generate.mockRejectedValueOnce(new Error('Connection failed'));

      // Should handle connection errors
      await expect(ollamaService.generateQuery(request)).rejects.toThrow();
    });
  });

  describe('Performance Tests', () => {
    it('should handle large schemas efficiently', async () => {
      // Create a large schema with many tables
      const largeMockSchema: DatabaseSchema = {
        tables: Array(50).fill(0).map((_, i) => ({
          name: `table_${i}`,
          schema: 'public',
          columns: Array(20).fill(0).map((_, j) => ({
            name: `column_${j}`,
            type: j % 5 === 0 ? 'integer' : 'varchar',
            isPrimaryKey: j === 0,
            isForeignKey: j === 1,
          })),
        })),
        relations: Array(30).fill(0).map((_, i) => ({
          fromTable: `table_${i}`,
          fromColumn: 'column_1',
          toTable: `table_${(i + 1) % 50}`,
          toColumn: 'column_0',
        })),
        procedures: [],
      };

      // Mock SchemaContextProvider to return large schema
      jest.spyOn(schemaContextProvider as any, 'fetchSchemaFromDatabase').mockResolvedValue(largeMockSchema);

      // Connect and select model
      await ollamaService.checkConnection();
      await ollamaService.selectModel('llama3');

      // Measure time to get context for query with large schema
      const startTime = Date.now();
      const schemaContext = await schemaContextProvider.getContextForQuery('Show me data from table_10');
      const contextTime = Date.now() - startTime;

      // Verify that relevant tables were filtered correctly
      expect(schemaContext.relevantTables.length).toBeLessThan(largeMockSchema.tables.length);
      expect(schemaContext.relevantTables.some(t => t.name === 'table_10')).toBe(true);

      // Generate SQL query
      const request: QueryRequest = {
        naturalLanguage: 'Show me data from table_10',
        context: schemaContext.schema,
        connection: mockConnection,
        selectedModel: 'llama3',
      };

      const queryStartTime = Date.now();
      await ollamaService.generateQuery(request);
      const queryTime = Date.now() - queryStartTime;

      // Log performance metrics
      console.log(`Context generation time: ${contextTime}ms`);
      console.log(`Query generation time: ${queryTime}ms`);

      // No specific assertions for timing as it depends on the environment,
      // but this test helps identify performance bottlenecks
    });
  });

  describe('Error Recovery Tests', () => {
    it('should recover from temporary errors with retries', async () => {
      // Connect and select model
      await ollamaService.checkConnection();
      await ollamaService.selectModel('llama3');

      // Get schema context
      const schemaContext = await schemaContextProvider.getContextForQuery('Show me users');

      // Mock Ollama to fail once then succeed
      mockOllama.generate
        .mockRejectedValueOnce(new Error('Temporary error'))
        .mockResolvedValueOnce({
          response: JSON.stringify({
            sql: 'SELECT * FROM users',
            explanation: 'This query selects all users',
            confidence: 90,
          }),
        });

      // Generate SQL query with retry logic
      const request: QueryRequest = {
        naturalLanguage: 'Show me users',
        context: schemaContext.schema,
        connection: mockConnection,
        selectedModel: 'llama3',
      };

      // Custom retry function
      const generateWithRetry = async (maxRetries = 3) => {
        let retries = 0;
        while (retries < maxRetries) {
          try {
            return await ollamaService.generateQuery(request);
          } catch (error) {
            retries++;
            if (retries >= maxRetries) throw error;
            await new Promise(resolve => setTimeout(resolve, 100)); // Wait before retry
          }
        }
      };

      const result = await generateWithRetry();
      
      expect(result.generatedSQL).toBe('SELECT * FROM users');
      expect(mockOllama.generate).toHaveBeenCalledTimes(2);
    });

    it('should fall back to cached schema when database is unavailable', async () => {
      // First call succeeds and populates cache
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({
        rows: [
          { table_name: 'users', table_schema: 'public', column_name: 'id', data_type: 'integer', is_nullable: 'NO', is_primary_key: true, is_foreign_key: false },
        ],
      });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });
      mockDbConnections.executePostgresQuery.mockResolvedValueOnce({ rows: [] });

      // Get schema first time to populate cache
      await schemaContextProvider.getSchema();

      // Second call fails but should use cache
      mockDbConnections.executePostgresQuery.mockRejectedValueOnce(new Error('Database unavailable'));

      // Should not throw error because it uses cache
      const schema = await schemaContextProvider.getSchema();
      
      expect(schema.tables.length).toBeGreaterThan(0);
      expect(schema.tables[0].name).toBe('users');
    });
  });
});