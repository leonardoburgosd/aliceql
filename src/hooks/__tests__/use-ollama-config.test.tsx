import { renderHook, act } from '@testing-library/react';
import { useOllamaConfig } from '../use-ollama-config';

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

describe('useOllamaConfig', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('should return default config when no stored config exists', () => {
    const { result } = renderHook(() => useOllamaConfig());
    
    expect(result.current.config).toEqual({
      host: 'localhost',
      port: 11434,
      timeout: 30000,
      defaultModel: 'llama3',
      autoConnect: true,
      enableHistory: true,
      maxHistoryItems: 100,
    });
  });

  it('should update config correctly', () => {
    const { result } = renderHook(() => useOllamaConfig());
    
    act(() => {
      result.current.updateConfig({ host: 'test-host', port: 12345 });
    });
    
    expect(result.current.config.host).toBe('test-host');
    expect(result.current.config.port).toBe(12345);
    
    // Other values should remain unchanged
    expect(result.current.config.timeout).toBe(30000);
  });

  it('should reset config to defaults', () => {
    const { result } = renderHook(() => useOllamaConfig());
    
    act(() => {
      result.current.updateConfig({ host: 'test-host', port: 12345 });
    });
    
    expect(result.current.config.host).toBe('test-host');
    
    act(() => {
      result.current.resetConfig();
    });
    
    expect(result.current.config.host).toBe('localhost');
    expect(result.current.config.port).toBe(11434);
  });

  it('should update advanced config correctly', () => {
    const { result } = renderHook(() => useOllamaConfig());
    
    act(() => {
      result.current.updateAdvancedConfig({ temperature: 0.5, topP: 0.8 });
    });
    
    expect(result.current.advancedConfig.temperature).toBe(0.5);
    expect(result.current.advancedConfig.topP).toBe(0.8);
    
    // Other values should remain unchanged
    expect(result.current.advancedConfig.topK).toBe(40);
  });

  it('should reset advanced config to defaults', () => {
    const { result } = renderHook(() => useOllamaConfig());
    
    act(() => {
      result.current.updateAdvancedConfig({ temperature: 0.5, topP: 0.8 });
    });
    
    expect(result.current.advancedConfig.temperature).toBe(0.5);
    
    act(() => {
      result.current.resetAdvancedConfig();
    });
    
    expect(result.current.advancedConfig.temperature).toBe(0.1);
    expect(result.current.advancedConfig.topP).toBe(0.9);
  });

  it('should persist config to localStorage', () => {
    const { result } = renderHook(() => useOllamaConfig());
    
    act(() => {
      result.current.updateConfig({ host: 'test-host', port: 12345 });
    });
    
    const storedConfig = JSON.parse(window.localStorage.getItem('ollama-config') || '{}');
    expect(storedConfig.host).toBe('test-host');
    expect(storedConfig.port).toBe(12345);
  });

  it('should load config from localStorage', () => {
    // Set up localStorage with a config
    window.localStorage.setItem('ollama-config', JSON.stringify({
      host: 'stored-host',
      port: 54321,
    }));
    
    const { result } = renderHook(() => useOllamaConfig());
    
    // Should load values from localStorage
    expect(result.current.config.host).toBe('stored-host');
    expect(result.current.config.port).toBe(54321);
    
    // Other values should be defaults
    expect(result.current.config.timeout).toBe(30000);
  });

  it('should use convenience methods correctly', () => {
    const { result } = renderHook(() => useOllamaConfig());
    
    act(() => {
      result.current.setHost('new-host');
    });
    
    expect(result.current.config.host).toBe('new-host');
    
    act(() => {
      result.current.setPort(23456);
    });
    
    expect(result.current.config.port).toBe(23456);
    
    act(() => {
      result.current.setTimeout(60000);
    });
    
    expect(result.current.config.timeout).toBe(60000);
  });
});