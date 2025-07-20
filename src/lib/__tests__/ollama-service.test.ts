import { OllamaService, OllamaConnectionError, OllamaModelError, OllamaGenerationError } from '../ollama-service';
import { DatabaseSchema, QueryRequest, QueryHistory } from '../types';
import { SQLValidator } from '../sql-validator';
import { QueryHistoryAnalyzer } from '../query-history-analyzer';

// Mock the ollama package
jest.mock('ollama', () => ({
  Ollama: jest.fn().mockImplementation(() => ({
    list: jest.fn(),
    generate: jest.fn(),
  })),
}));

// Mock the ollama-config module
jest.mock('../ollama-config', () => ({
  getOllamaConfig: jest.fn().mockReturnValue({
    host: 'localhost',
    port: 11434,
    timeout: 30000,
    defaultModel: 'llama3',
    autoConnect: true,
    enableHistory: true,
    maxHistoryItems: 100,
  }),
}));

// Mock the SQLValidator
jest.mock('../sql-validator', () => ({
  SQLValidator: {
    validateSQL: jest.fn().mockReturnValue({
      isValid: true,
      sanitizedSQL: 'SELECT * FROM users',
      errors: [],
      warnings: [],
      securityIssues: [],
    }),
  },
}));

// Mock the QueryHistoryAnalyzer
jest.mock('../query-history-analyzer', () => ({
  QueryHistoryAnalyzer: {
    analyzeModifications: jest.fn().mockReturnValue({
      patterns: [],
      suggestions: [],
    }),
    extractContextForPrompt: jest.fn().mockReturnValue(null),
  },
}));

describe('OllamaService', () => {
  let service: OllamaService;
  let mockOllama: any;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new OllamaService();
    mockOllama = (service as any).ollama;
  });

  describe('checkConnection', () => {
    it('should return true when connection is successful', async () => {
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

      const result = await service.checkConnection();
      expect(result).toBe(true);
      expect(service.getConnectionStatus()).toBe(true);
      expect(service.getCachedModels().length).toBe(1);
      expect(service.getCachedModels()[0].name).toBe('llama3');
    });

    it('should throw OllamaConnectionError when connection fails', async () => {
      mockOllama.list.mockRejectedValue(new Error('Connection failed'));

      await expect(service.checkConnection()).rejects.toThrow(OllamaConnectionError);
      expect(service.getConnectionStatus()).toBe(false);
      expect(service.getCachedModels().length).toBe(0);
    });
  });

  describe('getAvailableModels', () => {
    it('should return available models', async () => {
      mockOllama.list.mockResolvedValue({
        models: [
          { name: 'llama3', size: 1000000, digest: 'abc123', modified_at: new Date() },
          { name: 'mistral', size: 2000000, digest: 'def456', modified_at: new Date() },
        ],
      });

      const models = await service.getAvailableModels();
      
      expect(models.length).toBe(2);
      expect(models[0].name).toBe('llama3');
      expect(models[1].name).toBe('mistral');
    });

    it('should throw OllamaConnectionError when fetching models fails', async () => {
      mockOllama.list.mockRejectedValue(new Error('Connection failed'));

      await expect(service.getAvailableModels()).rejects.toThrow(OllamaConnectionError);
    });
  });

  describe('getConnectionInfo', () => {
    it('should return connection information', async () => {
      mockOllama.list.mockResolvedValue({
        models: [{ name: 'llama3', size: 1000000, digest: 'abc123', modified_at: new Date() }],
      });
      
      await service.checkConnection();
      await service.selectModel('llama3');
      
      const info = service.getConnectionInfo();
      
      expect(info.isConnected).toBe(true);
      expect(info.host).toBe('localhost');
      expect(info.port).toBe(11434);
      expect(info.availableModels.length).toBe(1);
      expect(info.selectedModel).toBe('llama3');
    });
  });

  describe('selectModel', () => {
    beforeEach(async () => {
      mockOllama.list.mockResolvedValue({
        models: [{ name: 'llama3', size: 1000000, digest: 'abc123', modified_at: new Date() }],
      });
      mockOllama.generate.mockResolvedValue({ response: 'test' });
      await service.checkConnection();
    });

    it('should select a valid model', async () => {
      await service.selectModel('llama3');
      expect(service.getSelectedModel()).toBe('llama3');
    });

    it('should throw OllamaModelError for invalid model', async () => {
      await expect(service.selectModel('invalid-model')).rejects.toThrow(OllamaModelError);
    });

    it('should throw OllamaModelError when model test fails', async () => {
      mockOllama.generate.mockRejectedValue(new Error('Model test failed'));
      
      await expect(service.selectModel('llama3')).rejects.toThrow(OllamaModelError);
      expect(service.getSelectedModel()).toBeNull();
    });
  });

  describe('generateQuery', () => {
    const mockSchema: DatabaseSchema = {
      tables: [
        {
          name: 'users',
          schema: 'public',
          columns: [
            { name: 'id', type: 'integer', isPrimaryKey: true },
            { name: 'name', type: 'varchar' },
            { name: 'email', type: 'varchar' },
          ],
        },
      ],
      relations: [],
      procedures: [],
    };

    const mockRequest: QueryRequest = {
      naturalLanguage: 'Get all users',
      context: mockSchema,
      connection: {
        id: '1',
        name: 'test',
        type: 'postgresql',
        host: 'localhost',
        port: 5432,
        user: 'test',
        database: 'test',
      },
      selectedModel: 'llama3',
    };

    beforeEach(async () => {
      mockOllama.list.mockResolvedValue({
        models: [{ name: 'llama3', size: 1000000, digest: 'abc123', modified_at: new Date() }],
      });
      mockOllama.generate.mockResolvedValue({ response: 'test' });
      await service.checkConnection();
      await service.selectModel('llama3');
    });

    it('should generate SQL query successfully', async () => {
      mockOllama.generate.mockResolvedValue({
        response: JSON.stringify({
          sql: 'SELECT * FROM users',
          explanation: 'This query selects all users',
          confidence: 90,
        }),
      });

      const result = await service.generateQuery(mockRequest);
      
      expect(result.generatedSQL).toBe('SELECT * FROM users');
      expect(result.explanation).toBe('This query selects all users');
      expect(result.confidence).toBe(90);
    });

    it('should throw OllamaModelError when no model is selected', async () => {
      const serviceWithoutModel = new OllamaService();
      await expect(serviceWithoutModel.generateQuery(mockRequest)).rejects.toThrow(OllamaModelError);
    });

    it('should throw OllamaConnectionError when not connected', async () => {
      const serviceNotConnected = new OllamaService();
      serviceNotConnected['selectedModel'] = 'llama3'; // Set model but not connection
      
      await expect(serviceNotConnected.generateQuery(mockRequest)).rejects.toThrow(OllamaConnectionError);
    });

    it('should handle malformed JSON response', async () => {
      mockOllama.generate.mockResolvedValue({
        response: 'SELECT * FROM users',
      });

      const result = await service.generateQuery(mockRequest);
      expect(result.generatedSQL).toBe('SELECT * FROM users');
      expect(result.confidence).toBe(30);
    });

    it('should include query history context when provided', async () => {
      const mockHistory: QueryHistory[] = [
        {
          id: '1',
          naturalLanguage: 'Show all users',
          generatedSQL: 'SELECT * FROM users',
          finalSQL: 'SELECT id, name, email FROM users',
          wasModified: true,
          timestamp: new Date(),
          connectionId: '1',
        },
      ];

      mockOllama.generate.mockResolvedValue({
        response: JSON.stringify({
          sql: 'SELECT id, name, email FROM users',
          explanation: 'This query selects all users',
          confidence: 90,
        }),
      });

      await service.generateQuery(mockRequest, mockHistory);
      
      // Verify that QueryHistoryAnalyzer was called
      expect(QueryHistoryAnalyzer.analyzeModifications).toHaveBeenCalledWith(mockHistory);
      expect(QueryHistoryAnalyzer.extractContextForPrompt).toHaveBeenCalledWith(
        mockRequest.naturalLanguage,
        mockHistory
      );
    });

    it('should use advanced configuration when provided', async () => {
      const advancedConfig = {
        temperature: 0.5,
        topP: 0.8,
        topK: 50,
        repeatPenalty: 1.1,
        presencePenalty: 0.5,
        frequencyPenalty: 0.5,
        seed: 42,
        numPredict: 100,
        numCtx: 2048,
        debugMode: true,
      };

      mockOllama.generate.mockResolvedValue({
        response: JSON.stringify({
          sql: 'SELECT * FROM users',
          explanation: 'This query selects all users',
          confidence: 90,
        }),
      });

      await service.generateQuery(mockRequest, [], undefined, advancedConfig);
      
      // Verify that generate was called with the right options
      expect(mockOllama.generate).toHaveBeenCalledWith(
        expect.objectContaining({
          options: expect.objectContaining({
            temperature: 0.5,
            top_p: 0.8,
            top_k: 50,
            repeat_penalty: 1.1,
            presence_penalty: 0.5,
            frequency_penalty: 0.5,
            seed: 42,
            num_predict: 100,
            num_ctx: 2048,
          }),
        })
      );
    });
  });

  describe('streamQuery', () => {
    const mockSchema: DatabaseSchema = {
      tables: [
        {
          name: 'users',
          schema: 'public',
          columns: [
            { name: 'id', type: 'integer', isPrimaryKey: true },
            { name: 'name', type: 'varchar' },
          ],
        },
      ],
      relations: [],
      procedures: [],
    };

    const mockRequest: QueryRequest = {
      naturalLanguage: 'Get all users',
      context: mockSchema,
      connection: {
        id: '1',
        name: 'test',
        type: 'postgresql',
        host: 'localhost',
        port: 5432,
        user: 'test',
        database: 'test',
      },
      selectedModel: 'llama3',
    };

    beforeEach(async () => {
      mockOllama.list.mockResolvedValue({
        models: [{ name: 'llama3', size: 1000000, digest: 'abc123', modified_at: new Date() }],
      });
      await service.checkConnection();
      await service.selectModel('llama3');
    });

    it('should stream query results', async () => {
      mockOllama.generate.mockResolvedValue({
        [Symbol.asyncIterator]: () => {
          const chunks = [
            { response: 'SELECT ' },
            { response: '* ' },
            { response: 'FROM ' },
            { response: 'users' },
          ];
          let index = 0;
          return {
            next: async () => {
              if (index < chunks.length) {
                return { done: false, value: chunks[index++] };
              } else {
                return { done: true, value: undefined };
              }
            },
          };
        },
      });

      const stream = service.streamQuery(mockRequest);
      const chunks = [];
      
      for await (const chunk of stream) {
        chunks.push(chunk);
      }
      
      expect(chunks).toEqual(['SELECT ', '* ', 'FROM ', 'users']);
    });

    it('should throw OllamaModelError when no model is selected', async () => {
      const serviceWithoutModel = new OllamaService();
      
      await expect(async () => {
        const stream = serviceWithoutModel.streamQuery(mockRequest);
        for await (const _ of stream) {
          // Just iterate to trigger the error
        }
      }).rejects.toThrow(OllamaModelError);
    });

    it('should throw OllamaConnectionError when not connected', async () => {
      const serviceNotConnected = new OllamaService();
      serviceNotConnected['selectedModel'] = 'llama3'; // Set model but not connection
      
      await expect(async () => {
        const stream = serviceNotConnected.streamQuery(mockRequest);
        for await (const _ of stream) {
          // Just iterate to trigger the error
        }
      }).rejects.toThrow(OllamaConnectionError);
    });

    it('should throw OllamaGenerationError when streaming fails', async () => {
      mockOllama.generate.mockRejectedValue(new Error('Streaming failed'));
      
      await expect(async () => {
        const stream = service.streamQuery(mockRequest);
        for await (const _ of stream) {
          // Just iterate to trigger the error
        }
      }).rejects.toThrow(OllamaGenerationError);
    });
  });

  describe('SQL validation', () => {
    it('should reject dangerous SQL patterns', async () => {
      const mockRequest: QueryRequest = {
        naturalLanguage: 'Drop all tables',
        context: { tables: [], relations: [], procedures: [] },
        connection: {
          id: '1',
          name: 'test',
          type: 'postgresql',
          host: 'localhost',
          port: 5432,
          user: 'test',
          database: 'test',
        },
        selectedModel: 'llama3',
      };

      mockOllama.list.mockResolvedValue({
        models: [{ name: 'llama3', size: 1000000, digest: 'abc123', modified_at: new Date() }],
      });
      mockOllama.generate.mockResolvedValue({ response: 'test' });
      await service.checkConnection();
      await service.selectModel('llama3');

      // Mock SQLValidator to reject the query
      (SQLValidator.validateSQL as jest.Mock).mockReturnValueOnce({
        isValid: false,
        sanitizedSQL: 'SELECT * FROM users',
        errors: ['SQL contains critical security issues'],
        warnings: [],
        securityIssues: [
          {
            type: 'dangerous_operation',
            description: 'SQL contains multiple statements with dangerous operations',
            severity: 'critical',
          },
        ],
      });

      mockOllama.generate.mockResolvedValue({
        response: JSON.stringify({
          sql: 'SELECT * FROM users; DROP TABLE users;',
          explanation: 'Dangerous query',
          confidence: 50,
        }),
      });

      await expect(service.generateQuery(mockRequest)).rejects.toThrow(OllamaGenerationError);
    });

    it('should reject SQL with syntax errors', async () => {
      const mockRequest: QueryRequest = {
        naturalLanguage: 'Get users with syntax error',
        context: { tables: [], relations: [], procedures: [] },
        connection: {
          id: '1',
          name: 'test',
          type: 'postgresql',
          host: 'localhost',
          port: 5432,
          user: 'test',
          database: 'test',
        },
        selectedModel: 'llama3',
      };

      // Mock SQLValidator to find syntax errors
      (SQLValidator.validateSQL as jest.Mock).mockReturnValueOnce({
        isValid: false,
        sanitizedSQL: 'SELECT FROM users WHERE',
        errors: ['Syntax error in SQL query'],
        warnings: [],
        securityIssues: [],
      });

      mockOllama.generate.mockResolvedValue({
        response: JSON.stringify({
          sql: 'SELECT FROM users WHERE',
          explanation: 'Query with syntax error',
          confidence: 50,
        }),
      });

      await expect(service.generateQuery(mockRequest)).rejects.toThrow(OllamaGenerationError);
    });
  });

  describe('private methods', () => {
    it('should build prompt correctly', async () => {
      const schema: DatabaseSchema = {
        tables: [
          {
            name: 'users',
            schema: 'public',
            columns: [
              { name: 'id', type: 'integer', isPrimaryKey: true },
              { name: 'name', type: 'varchar' },
            ],
          },
        ],
        relations: [],
        procedures: [],
      };

      // Access private method using type assertion
      const buildPrompt = (service as any).buildPrompt.bind(service);
      const prompt = buildPrompt('Get all users', schema);
      
      expect(prompt).toContain('DATABASE SCHEMA:');
      expect(prompt).toContain('NATURAL LANGUAGE QUERY: Get all users');
      expect(prompt).toContain('RESPONSE FORMAT');
    });

    it('should identify relevant tables correctly', async () => {
      const schema: DatabaseSchema = {
        tables: [
          {
            name: 'users',
            schema: 'public',
            columns: [
              { name: 'id', type: 'integer', isPrimaryKey: true },
              { name: 'name', type: 'varchar' },
            ],
          },
          {
            name: 'products',
            schema: 'public',
            columns: [
              { name: 'id', type: 'integer', isPrimaryKey: true },
              { name: 'name', type: 'varchar' },
            ],
          },
        ],
        relations: [],
        procedures: [],
      };

      // Access private method using type assertion
      const identifyRelevantTables = (service as any).identifyRelevantTables.bind(service);
      const relevantTables = identifyRelevantTables('Get all users', schema);
      
      expect(relevantTables.length).toBe(1);
      expect(relevantTables[0].name).toBe('users');
    });

    it('should format schema for prompt correctly', async () => {
      const schema: DatabaseSchema = {
        tables: [
          {
            name: 'users',
            schema: 'public',
            columns: [
              { name: 'id', type: 'integer', isPrimaryKey: true },
              { name: 'name', type: 'varchar' },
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

      // Access private method using type assertion
      const formatSchemaForPrompt = (service as any).formatSchemaForPrompt.bind(service);
      const formattedSchema = formatSchemaForPrompt(schema);
      
      expect(formattedSchema).toContain('Table: public.users');
      expect(formattedSchema).toContain('id: integer (PK)');
      expect(formattedSchema).toContain('name: varchar');
      expect(formattedSchema).toContain('Relations:');
      expect(formattedSchema).toContain('orders.user_id -> users.id');
    });

    it('should parse response correctly', async () => {
      // Access private method using type assertion
      const parseResponse = (service as any).parseResponse.bind(service);
      
      // Test with valid JSON
      const validResponse = parseResponse(JSON.stringify({
        sql: 'SELECT * FROM users',
        explanation: 'This query selects all users',
        confidence: 90,
      }));
      
      expect(validResponse.generatedSQL).toBe('SELECT * FROM users');
      expect(validResponse.explanation).toBe('This query selects all users');
      expect(validResponse.confidence).toBe(90);
      
      // Test with non-JSON response
      const nonJsonResponse = parseResponse('SELECT * FROM users');
      
      expect(nonJsonResponse.generatedSQL).toBe('SELECT * FROM users');
      expect(nonJsonResponse.confidence).toBe(30);
    });
  });
});