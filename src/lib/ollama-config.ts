import { OllamaConfig } from './types';

// Get configuration from environment variables or localStorage
export const getOllamaConfig = (): OllamaConfig => {
  // First check environment variables
  const envConfig = {
    host: process.env.OLLAMA_HOST,
    port: process.env.OLLAMA_PORT ? parseInt(process.env.OLLAMA_PORT, 10) : undefined,
    timeout: process.env.OLLAMA_TIMEOUT ? parseInt(process.env.OLLAMA_TIMEOUT, 10) : undefined,
    defaultModel: process.env.OLLAMA_DEFAULT_MODEL,
    autoConnect: process.env.OLLAMA_AUTO_CONNECT !== undefined ? process.env.OLLAMA_AUTO_CONNECT === 'true' : undefined,
    enableHistory: process.env.OLLAMA_ENABLE_HISTORY !== undefined ? process.env.OLLAMA_ENABLE_HISTORY !== 'false' : undefined,
    maxHistoryItems: process.env.OLLAMA_MAX_HISTORY_ITEMS ? parseInt(process.env.OLLAMA_MAX_HISTORY_ITEMS, 10) : undefined,
  };

  // Try to get stored config from localStorage if we're in a browser environment
  let storedConfig: Partial<OllamaConfig> = {};
  if (typeof window !== 'undefined') {
    try {
      const stored = window.localStorage.getItem('ollama-config');
      if (stored) {
        storedConfig = JSON.parse(stored);
      }
    } catch (error) {
      console.error('Failed to parse stored Ollama config:', error);
    }
  }

  // Default values
  const defaultConfig: OllamaConfig = {
    host: 'localhost',
    port: 11434,
    timeout: 30000,
    defaultModel: 'llama3',
    autoConnect: true,
    enableHistory: true,
    maxHistoryItems: 100,
  };

  // Merge configs with environment variables taking precedence
  return {
    ...defaultConfig,
    ...storedConfig,
    // Only override with env values if they are defined
    ...(envConfig.host !== undefined ? { host: envConfig.host } : {}),
    ...(envConfig.port !== undefined ? { port: envConfig.port } : {}),
    ...(envConfig.timeout !== undefined ? { timeout: envConfig.timeout } : {}),
    ...(envConfig.defaultModel !== undefined ? { defaultModel: envConfig.defaultModel } : {}),
    ...(envConfig.autoConnect !== undefined ? { autoConnect: envConfig.autoConnect } : {}),
    ...(envConfig.enableHistory !== undefined ? { enableHistory: envConfig.enableHistory } : {}),
    ...(envConfig.maxHistoryItems !== undefined ? { maxHistoryItems: envConfig.maxHistoryItems } : {}),
  };
};

export const isOllamaEnabled = (): boolean => {
  return process.env.ENABLE_OLLAMA === 'true';
};