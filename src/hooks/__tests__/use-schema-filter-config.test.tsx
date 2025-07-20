import { renderHook, act } from '@testing-library/react';
import { useSchemaFilterConfig } from '../use-schema-filter-config';
import { Connection } from '@/lib/types';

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

// Mock usePrivacyPreferences hook
jest.mock('../use-privacy-preferences', () => ({
  usePrivacyPreferences: () => ({
    preferences: {
      dataSharing: {
        includeSampleData: false,
      },
    },
  }),
}));

describe('useSchemaFilterConfig', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('should return default config when no connection is provided', () => {
    const { result } = renderHook(() => useSchemaFilterConfig());
    
    expect(result.current.config).toEqual({
      excludedTables: [],
      excludedColumns: [],
      sensitiveColumnPatterns: expect.any(Array),
      includeSampleData: false,
      maxTables: 100,
      includeStoredProcedures: true,
      includeRelations: true,
    });
    
    // Check that sensitiveColumnPatterns contains RegExp objects
    expect(result.current.config.sensitiveColumnPatterns?.[0]).toBeInstanceOf(RegExp);
  });

  it('should use connection-specific config when provided', () => {
    const connection: Connection = {
      id: 'test-connection',
      name: 'Test Connection',
      type: 'postgresql',
      host: 'localhost',
      port: 5432,
      user: 'user',
      database: 'testdb',
      ollamaConfig: {
        schemaFilterConfig: {
          excludedTables: ['test_table'],
          maxTables: 50,
        },
      },
    };
    
    const { result } = renderHook(() => useSchemaFilterConfig(connection));
    
    expect(result.current.config.excludedTables).toEqual(['test_table']);
    expect(result.current.config.maxTables).toBe(50);
    
    // Default values for properties not specified in connection config
    expect(result.current.config.includeRelations).toBe(true);
  });

  it('should update config correctly', () => {
    const { result } = renderHook(() => useSchemaFilterConfig());
    
    act(() => {
      result.current.updateConfig({ 
        excludedTables: ['new_table'], 
        maxTables: 200 
      });
    });
    
    expect(result.current.config.excludedTables).toEqual(['new_table']);
    expect(result.current.config.maxTables).toBe(200);
    
    // Other values should remain unchanged
    expect(result.current.config.includeRelations).toBe(true);
  });

  it('should reset config to defaults', () => {
    const { result } = renderHook(() => useSchemaFilterConfig());
    
    act(() => {
      result.current.updateConfig({ 
        excludedTables: ['new_table'], 
        maxTables: 200 
      });
    });
    
    expect(result.current.config.excludedTables).toEqual(['new_table']);
    
    act(() => {
      result.current.resetConfig();
    });
    
    expect(result.current.config.excludedTables).toEqual([]);
    expect(result.current.config.maxTables).toBe(100);
  });

  it('should persist config to localStorage with connection-specific key', () => {
    const connection: Connection = {
      id: 'test-connection',
      name: 'Test Connection',
      type: 'postgresql',
      host: 'localhost',
      port: 5432,
      user: 'user',
      database: 'testdb',
    };
    
    const { result } = renderHook(() => useSchemaFilterConfig(connection));
    
    act(() => {
      result.current.updateConfig({ excludedTables: ['new_table'] });
    });
    
    const storedConfig = JSON.parse(window.localStorage.getItem('schema-filter-config-test-connection') || '{}');
    expect(storedConfig.excludedTables).toEqual(['new_table']);
  });

  it('should load config from localStorage with connection-specific key', () => {
    const connection: Connection = {
      id: 'test-connection',
      name: 'Test Connection',
      type: 'postgresql',
      host: 'localhost',
      port: 5432,
      user: 'user',
      database: 'testdb',
    };
    
    // Set up localStorage with a config
    window.localStorage.setItem('schema-filter-config-test-connection', JSON.stringify({
      excludedTables: ['stored_table'],
      maxTables: 75,
    }));
    
    const { result } = renderHook(() => useSchemaFilterConfig(connection));
    
    // Should load values from localStorage
    expect(result.current.config.excludedTables).toEqual(['stored_table']);
    expect(result.current.config.maxTables).toBe(75);
    
    // Other values should be defaults
    expect(result.current.config.includeRelations).toBe(true);
  });
});