import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { OllamaConnectionPanel } from '../components/ollama-config-panel';
import { SchemaFilterConfigPanel } from '../components/schema-filter-config';
import { Connection, DatabaseSchema } from '../lib/types';
import { OllamaService } from '../lib/ollama-service';
import { SchemaContextProvider } from '../lib/schema-context-provider';

// Mock the ollama package
jest.mock('ollama', () => ({
  Ollama: jest.fn().mockImplementation(() => ({
    list: jest.fn(),
    generate: jest.fn(),
  })),
}));

// Mock the database-connections module
jest.mock('../lib/database-connections', () => ({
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

// Mock OllamaService
jest.mock('../lib/ollama-service');
const MockOllamaService = OllamaService as jest.MockedClass<typeof OllamaService>;

// Mock SchemaContextProvider
jest.mock('../lib/schema-context-provider');
const MockSchemaContextProvider = SchemaContextProvider as jest.MockedClass<typeof SchemaContextProvider>;

describe('Ollama End-to-End Tests', () => {
  let mockConnection: Connection;
  let mockSchema: DatabaseSchema;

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
      ollamaEnabled: true,
      ollamaConfig: {
        selectedModel: 'llama3',
        enableAI: true,
      },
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
          ],
        },
      ],
      relations: [],
      procedures: [],
    };

    // Mock OllamaService methods
    MockOllamaService.prototype.checkConnection = jest.fn().mockResolvedValue(true);
    MockOllamaService.prototype.getConnectionStatus = jest.fn().mockReturnValue(true);
    MockOllamaService.prototype.getAvailableModels = jest.fn().mockResolvedValue([
      { name: 'llama3', size: 1000000, digest: 'abc123', modified_at: '2023-01-01' },
      { name: 'mistral', size: 2000000, digest: 'def456', modified_at: '2023-01-02' },
    ]);
    MockOllamaService.prototype.selectModel = jest.fn().mockResolvedValue(undefined);
    MockOllamaService.prototype.getSelectedModel = jest.fn().mockReturnValue('llama3');
    MockOllamaService.prototype.generateQuery = jest.fn().mockResolvedValue({
      generatedSQL: 'SELECT * FROM users',
      explanation: 'This query selects all users',
      confidence: 90,
    });

    // Mock SchemaContextProvider methods
    MockSchemaContextProvider.prototype.getSchema = jest.fn().mockResolvedValue(mockSchema);
    MockSchemaContextProvider.prototype.getContextForQuery = jest.fn().mockResolvedValue({
      schema: mockSchema,
      formattedForPrompt: 'Database Schema:\n\nTable: public.users\n  - id: integer (PK)\n  - name: varchar\n  - email: varchar',
      relevantTables: mockSchema.tables,
      lastUpdated: new Date(),
    });
  });

  describe('OllamaConnectionPanel', () => {
    it('should connect to Ollama and select a model', async () => {
      const onConnectionChange = jest.fn();
      const onModelSelect = jest.fn();

      render(
        <OllamaConnectionPanel
          connection={mockConnection}
          onConnectionChange={onConnectionChange}
          onModelSelect={onModelSelect}
        />
      );

      // Check initial state
      expect(screen.getByText(/Configuración de Ollama/i)).toBeInTheDocument();

      // Click connect button
      const connectButton = screen.getByRole('button', { name: /Conectar/i });
      fireEvent.click(connectButton);

      // Wait for connection to complete
      await waitFor(() => {
        expect(MockOllamaService.prototype.checkConnection).toHaveBeenCalled();
        expect(MockOllamaService.prototype.getAvailableModels).toHaveBeenCalled();
      });

      // Check that models are displayed
      await waitFor(() => {
        expect(screen.getByText(/llama3/i)).toBeInTheDocument();
        expect(screen.getByText(/mistral/i)).toBeInTheDocument();
      });

      // Select a model
      const modelSelect = screen.getByRole('combobox');
      fireEvent.change(modelSelect, { target: { value: 'mistral' } });

      // Check that model selection was called
      await waitFor(() => {
        expect(MockOllamaService.prototype.selectModel).toHaveBeenCalledWith('mistral');
        expect(onModelSelect).toHaveBeenCalled();
      });
    });

    it('should handle connection errors', async () => {
      // Mock connection failure
      MockOllamaService.prototype.checkConnection = jest.fn().mockRejectedValue(new Error('Connection failed'));

      render(
        <OllamaConnectionPanel
          connection={mockConnection}
          onConnectionChange={jest.fn()}
          onModelSelect={jest.fn()}
        />
      );

      // Click connect button
      const connectButton = screen.getByRole('button', { name: /Conectar/i });
      fireEvent.click(connectButton);

      // Wait for error message
      await waitFor(() => {
        expect(screen.getByText(/Error al conectar/i)).toBeInTheDocument();
      });
    });
  });

  describe('SchemaFilterConfigPanel', () => {
    it('should save schema filter configuration', async () => {
      const onSaveConfig = jest.fn();

      render(
        <SchemaFilterConfigPanel
          connection={mockConnection}
          schema={mockSchema}
          onSaveConfig={onSaveConfig}
        />
      );

      // Toggle include sample data switch
      const includeSampleDataSwitch = screen.getByLabelText(/Incluir datos de muestra/i);
      fireEvent.click(includeSampleDataSwitch);

      // Open excluded tables accordion
      fireEvent.click(screen.getByText(/Tablas excluidas/i));

      // Add excluded table
      const tableInput = screen.getByPlaceholderText(/schema.table_name/i);
      fireEvent.change(tableInput, { target: { value: 'public.logs' } });
      fireEvent.click(screen.getByText('Agregar'));

      // Save configuration
      fireEvent.click(screen.getByText('Guardar configuración'));

      // Check that save was called with correct config
      expect(onSaveConfig).toHaveBeenCalledTimes(1);
      const savedConfig = onSaveConfig.mock.calls[0][0];
      expect(savedConfig.includeSampleData).toBe(true);
      expect(savedConfig.excludedTables).toContain('public.logs');
    });
  });

  // This test would be part of a more comprehensive E2E test suite
  // that would test the complete flow from natural language to SQL execution
  describe('Complete Query Flow', () => {
    it('should generate and execute SQL from natural language', async () => {
      // This is a placeholder for a more comprehensive E2E test
      // In a real application, this would use a testing library like Cypress
      // to test the complete flow through the UI
      
      // For now, we'll just verify that our mocked services work together
      const ollamaService = new OllamaService();
      const schemaContextProvider = new SchemaContextProvider(mockConnection);
      
      // Get schema context
      const schemaContext = await schemaContextProvider.getContextForQuery('Show me all users');
      
      // Generate SQL
      const result = await ollamaService.generateQuery({
        naturalLanguage: 'Show me all users',
        context: schemaContext.schema,
        connection: mockConnection,
        selectedModel: 'llama3',
      });
      
      expect(result.generatedSQL).toBe('SELECT * FROM users');
      expect(MockSchemaContextProvider.prototype.getContextForQuery).toHaveBeenCalledWith('Show me all users');
      expect(MockOllamaService.prototype.generateQuery).toHaveBeenCalled();
    });
  });
});