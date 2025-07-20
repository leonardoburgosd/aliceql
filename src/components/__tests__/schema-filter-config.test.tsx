import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { SchemaFilterConfigPanel } from '../schema-filter-config';
import { Connection, DatabaseSchema } from '@/lib/types';
import { SchemaFilterConfig } from '@/lib/schema-filter';

// Mock connection for testing
const mockConnection: Connection = {
  id: 'test-conn',
  name: 'Test Connection',
  type: 'postgresql',
  host: 'localhost',
  port: 5432,
  user: 'test',
  database: 'testdb',
  ollamaEnabled: true,
  ollamaConfig: {
    selectedModel: 'llama2',
    enableAI: true,
    userId: 'test-user',
    schemaFilterConfig: {
      excludedTables: ['public.logs'],
      excludedColumns: ['users.password'],
      includeSampleData: false,
      maxTables: 50,
      includeStoredProcedures: true,
      includeRelations: true,
    }
  }
};

// Mock schema for testing
const mockSchema: DatabaseSchema = {
  tables: [
    {
      name: 'users',
      schema: 'public',
      columns: [
        { name: 'id', type: 'integer', isPrimaryKey: true },
        { name: 'name', type: 'varchar' },
        { name: 'email', type: 'varchar' },
        { name: 'password', type: 'varchar' },
      ],
    },
    {
      name: 'logs',
      schema: 'public',
      columns: [
        { name: 'id', type: 'integer', isPrimaryKey: true },
        { name: 'user_id', type: 'integer', isForeignKey: true },
        { name: 'action', type: 'varchar' },
        { name: 'timestamp', type: 'timestamp' },
      ],
    },
  ],
  relations: [
    {
      fromTable: 'logs',
      fromColumn: 'user_id',
      toTable: 'users',
      toColumn: 'id',
    },
  ],
  procedures: [
    {
      name: 'get_user_logs',
      schema: 'public',
      sourceCode: 'SELECT * FROM logs WHERE user_id = $1',
    },
  ],
};

describe('SchemaFilterConfigPanel', () => {
  const mockSaveConfig = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders with default configuration', () => {
    render(
      <SchemaFilterConfigPanel 
        connection={mockConnection} 
        onSaveConfig={mockSaveConfig} 
      />
    );

    // Check that the component renders with the connection's config
    expect(screen.getByText('Configuración de Filtrado de Esquema')).toBeInTheDocument();
    expect(screen.getByText('Tablas excluidas (1)')).toBeInTheDocument();
    expect(screen.getByText('Columnas excluidas (1)')).toBeInTheDocument();
    
    // Check that switches are set correctly based on config
    const includeRelationsSwitch = screen.getByLabelText('Incluir relaciones entre tablas');
    const includeStoredProceduresSwitch = screen.getByLabelText('Incluir procedimientos almacenados');
    const includeSampleDataSwitch = screen.getByLabelText('Incluir datos de muestra');
    
    expect(includeRelationsSwitch).toBeChecked();
    expect(includeStoredProceduresSwitch).toBeChecked();
    expect(includeSampleDataSwitch).not.toBeChecked();
    
    // Check that max tables input has the correct value
    const maxTablesInput = screen.getByLabelText('Número máximo de tablas');
    expect(maxTablesInput).toHaveValue(50);
  });

  it('renders with connection without ollamaConfig', () => {
    const connectionWithoutConfig: Connection = {
      ...mockConnection,
      ollamaConfig: undefined,
    };
    
    render(
      <SchemaFilterConfigPanel 
        connection={connectionWithoutConfig} 
        onSaveConfig={mockSaveConfig} 
      />
    );

    // Should use default values
    expect(screen.getByText('Tablas excluidas (0)')).toBeInTheDocument();
    expect(screen.getByText('Columnas excluidas (0)')).toBeInTheDocument();
    
    const maxTablesInput = screen.getByLabelText('Número máximo de tablas');
    expect(maxTablesInput).toHaveValue(100); // Default value
  });

  it('allows adding and removing excluded tables', () => {
    render(
      <SchemaFilterConfigPanel 
        connection={mockConnection} 
        schema={mockSchema}
        onSaveConfig={mockSaveConfig} 
      />
    );

    // Open the excluded tables accordion
    fireEvent.click(screen.getByText('Tablas excluidas (1)'));
    
    // Add a new excluded table
    const tableInput = screen.getByPlaceholderText('schema.table_name');
    fireEvent.change(tableInput, { target: { value: 'public.audit_logs' } });
    fireEvent.click(screen.getByText('Agregar'));
    
    // Check that the table was added
    expect(screen.getByText('public.audit_logs')).toBeInTheDocument();
    
    // Remove the original excluded table
    const removeButtons = screen.getAllByText('Eliminar');
    fireEvent.click(removeButtons[0]);
    
    // Save the configuration
    fireEvent.click(screen.getByText('Guardar configuración'));
    
    // Check that the save function was called with the updated config
    expect(mockSaveConfig).toHaveBeenCalledTimes(1);
    const savedConfig = mockSaveConfig.mock.calls[0][0];
    expect(savedConfig.excludedTables).toContain('public.audit_logs');
    expect(savedConfig.excludedTables).not.toContain('public.logs');
  });

  it('allows adding and removing excluded columns', () => {
    render(
      <SchemaFilterConfigPanel 
        connection={mockConnection} 
        schema={mockSchema}
        onSaveConfig={mockSaveConfig} 
      />
    );

    // Open the excluded columns accordion
    fireEvent.click(screen.getByText('Columnas excluidas (1)'));
    
    // Add a new excluded column
    const columnInput = screen.getByPlaceholderText('table.column o *.column');
    fireEvent.change(columnInput, { target: { value: 'users.email' } });
    fireEvent.click(screen.getByText('Agregar'));
    
    // Check that the column was added
    expect(screen.getByText('users.email')).toBeInTheDocument();
    
    // Add a wildcard column
    fireEvent.change(columnInput, { target: { value: '*.created_at' } });
    fireEvent.click(screen.getByText('Agregar'));
    
    // Check that the wildcard column was added
    expect(screen.getByText('*.created_at')).toBeInTheDocument();
    
    // Save the configuration
    fireEvent.click(screen.getByText('Guardar configuración'));
    
    // Check that the save function was called with the updated config
    expect(mockSaveConfig).toHaveBeenCalledTimes(1);
    const savedConfig = mockSaveConfig.mock.calls[0][0];
    expect(savedConfig.excludedColumns).toContain('users.email');
    expect(savedConfig.excludedColumns).toContain('*.created_at');
  });

  it('allows updating sensitive column patterns', () => {
    render(
      <SchemaFilterConfigPanel 
        connection={mockConnection} 
        onSaveConfig={mockSaveConfig} 
      />
    );

    // Open the sensitive patterns accordion
    fireEvent.click(screen.getByText('Patrones de columnas sensibles'));
    
    // Update the patterns
    const textarea = screen.getByPlaceholderText('password\ntoken\nkey');
    fireEvent.change(textarea, { target: { value: 'secret\napi_key\npassword' } });
    
    // Save the configuration
    fireEvent.click(screen.getByText('Guardar configuración'));
    
    // Check that the save function was called with the updated patterns
    expect(mockSaveConfig).toHaveBeenCalledTimes(1);
    const savedConfig = mockSaveConfig.mock.calls[0][0];
    expect(savedConfig.sensitiveColumnPatterns).toHaveLength(3);
    expect(savedConfig.sensitiveColumnPatterns[0].toString()).toContain('secret');
  });

  it('allows toggling feature switches', () => {
    render(
      <SchemaFilterConfigPanel 
        connection={mockConnection} 
        onSaveConfig={mockSaveConfig} 
      />
    );

    // Toggle the include sample data switch
    const includeSampleDataSwitch = screen.getByLabelText('Incluir datos de muestra');
    fireEvent.click(includeSampleDataSwitch);
    
    // Toggle the include relations switch
    const includeRelationsSwitch = screen.getByLabelText('Incluir relaciones entre tablas');
    fireEvent.click(includeRelationsSwitch);
    
    // Toggle the include stored procedures switch
    const includeStoredProceduresSwitch = screen.getByLabelText('Incluir procedimientos almacenados');
    fireEvent.click(includeStoredProceduresSwitch);
    
    // Save the configuration
    fireEvent.click(screen.getByText('Guardar configuración'));
    
    // Check that the save function was called with the updated config
    expect(mockSaveConfig).toHaveBeenCalledTimes(1);
    const savedConfig = mockSaveConfig.mock.calls[0][0];
    expect(savedConfig.includeSampleData).toBe(true);
    expect(savedConfig.includeRelations).toBe(false);
    expect(savedConfig.includeStoredProcedures).toBe(false);
  });

  it('allows updating max tables value', () => {
    render(
      <SchemaFilterConfigPanel 
        connection={mockConnection} 
        onSaveConfig={mockSaveConfig} 
      />
    );

    // Update max tables input
    const maxTablesInput = screen.getByLabelText('Número máximo de tablas');
    fireEvent.change(maxTablesInput, { target: { value: '25' } });
    
    // Save the configuration
    fireEvent.click(screen.getByText('Guardar configuración'));
    
    // Check that the save function was called with the updated config
    expect(mockSaveConfig).toHaveBeenCalledTimes(1);
    const savedConfig = mockSaveConfig.mock.calls[0][0];
    expect(savedConfig.maxTables).toBe(25);
  });

  it('ignores invalid max tables values', () => {
    render(
      <SchemaFilterConfigPanel 
        connection={mockConnection} 
        onSaveConfig={mockSaveConfig} 
      />
    );

    // Try to set an invalid value
    const maxTablesInput = screen.getByLabelText('Número máximo de tablas');
    fireEvent.change(maxTablesInput, { target: { value: '-10' } });
    
    // Save the configuration
    fireEvent.click(screen.getByText('Guardar configuración'));
    
    // Check that the save function was called with the original value
    expect(mockSaveConfig).toHaveBeenCalledTimes(1);
    const savedConfig = mockSaveConfig.mock.calls[0][0];
    expect(savedConfig.maxTables).toBe(50); // Original value
  });

  it('ignores empty excluded table/column inputs', () => {
    render(
      <SchemaFilterConfigPanel 
        connection={mockConnection} 
        onSaveConfig={mockSaveConfig} 
      />
    );

    // Open the excluded tables accordion
    fireEvent.click(screen.getByText('Tablas excluidas (1)'));
    
    // Try to add an empty table
    const tableInput = screen.getByPlaceholderText('schema.table_name');
    fireEvent.change(tableInput, { target: { value: '   ' } });
    fireEvent.click(screen.getByText('Agregar'));
    
    // Open the excluded columns accordion
    fireEvent.click(screen.getByText('Columnas excluidas (1)'));
    
    // Try to add an empty column
    const columnInput = screen.getByPlaceholderText('table.column o *.column');
    fireEvent.change(columnInput, { target: { value: '   ' } });
    fireEvent.click(screen.getByText('Agregar'));
    
    // Save the configuration
    fireEvent.click(screen.getByText('Guardar configuración'));
    
    // Check that the save function was called with the original values
    expect(mockSaveConfig).toHaveBeenCalledTimes(1);
    const savedConfig = mockSaveConfig.mock.calls[0][0];
    expect(savedConfig.excludedTables).toEqual(['public.logs']);
    expect(savedConfig.excludedColumns).toEqual(['users.password']);
  });

  it('handles empty sensitive patterns correctly', () => {
    render(
      <SchemaFilterConfigPanel 
        connection={mockConnection} 
        onSaveConfig={mockSaveConfig} 
      />
    );

    // Open the sensitive patterns accordion
    fireEvent.click(screen.getByText('Patrones de columnas sensibles'));
    
    // Clear the patterns
    const textarea = screen.getByPlaceholderText('password\ntoken\nkey');
    fireEvent.change(textarea, { target: { value: '' } });
    
    // Save the configuration
    fireEvent.click(screen.getByText('Guardar configuración'));
    
    // Check that the save function was called with empty patterns array
    expect(mockSaveConfig).toHaveBeenCalledTimes(1);
    const savedConfig = mockSaveConfig.mock.calls[0][0];
    expect(savedConfig.sensitiveColumnPatterns).toEqual([]);
  });
});