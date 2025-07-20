"use client";

import { useState, useCallback, useEffect } from 'react';
import { useLocalStorage } from './use-local-storage';
import type { OllamaConfig } from '@/lib/types';

// Default configuration values
const DEFAULT_CONFIG: OllamaConfig = {
  host: 'localhost',
  port: 11434,
  timeout: 30000,
  defaultModel: 'llama3',
  autoConnect: true,
  enableHistory: true,
  maxHistoryItems: 100
};

// Advanced configuration options
export interface OllamaAdvancedConfig {
  temperature: number;
  topP: number;
  topK: number;
  repeatPenalty: number;
  presencePenalty: number;
  frequencyPenalty: number;
  seed: number | null;
  numPredict: number;
  numCtx: number;
  debugMode: boolean;
}

const DEFAULT_ADVANCED_CONFIG: OllamaAdvancedConfig = {
  temperature: 0.1,
  topP: 0.9,
  topK: 40,
  repeatPenalty: 1.1,
  presencePenalty: 0.0,
  frequencyPenalty: 0.0,
  seed: null,
  numPredict: 256,
  numCtx: 4096,
  debugMode: false
};

interface UseOllamaConfigReturn {
  config: OllamaConfig;
  advancedConfig: OllamaAdvancedConfig;
  updateConfig: (updates: Partial<OllamaConfig>) => void;
  updateAdvancedConfig: (updates: Partial<OllamaAdvancedConfig>) => void;
  resetConfig: () => void;
  resetAdvancedConfig: () => void;
  // Convenience methods for common operations
  setHost: (host: string) => void;
  setPort: (port: number) => void;
  setTimeout: (timeout: number) => void;
  setDefaultModel: (model: string) => void;
  setAutoConnect: (autoConnect: boolean) => void;
  setEnableHistory: (enableHistory: boolean) => void;
  setMaxHistoryItems: (maxItems: number) => void;
  // Environment variables override detection
  envOverrides: {
    host: boolean;
    port: boolean;
    timeout: boolean;
    defaultModel: boolean;
    autoConnect: boolean;
    enableHistory: boolean;
    maxHistoryItems: boolean;
  };
}

export function useOllamaConfig(): UseOllamaConfigReturn {
  // Main configuration
  const [config, setConfig] = useLocalStorage<OllamaConfig>('ollama-config', DEFAULT_CONFIG);
  
  // Advanced configuration
  const [advancedConfig, setAdvancedConfig] = useLocalStorage<OllamaAdvancedConfig>(
    'ollama-advanced-config', 
    DEFAULT_ADVANCED_CONFIG
  );

  // Track which settings are overridden by environment variables
  const [envOverrides, setEnvOverrides] = useState({
    host: false,
    port: false,
    timeout: false,
    defaultModel: false,
    autoConnect: false,
    enableHistory: false,
    maxHistoryItems: false
  });

  // Check for environment variable overrides on initial load
  useEffect(() => {
    // In a client-side hook, we can't directly access process.env
    // Instead, we'll check if the values match what would be set by the server
    // This is an approximation since we don't have direct access to process.env here
    
    // We'll use the getOllamaConfig function's default values as a reference
    const serverConfig = {
      host: process.env.NEXT_PUBLIC_OLLAMA_HOST || 'localhost',
      port: parseInt(process.env.NEXT_PUBLIC_OLLAMA_PORT || '11434', 10),
      timeout: parseInt(process.env.NEXT_PUBLIC_OLLAMA_TIMEOUT || '30000', 10),
      defaultModel: process.env.NEXT_PUBLIC_OLLAMA_DEFAULT_MODEL || 'llama3',
      autoConnect: process.env.NEXT_PUBLIC_OLLAMA_AUTO_CONNECT === 'true',
      enableHistory: process.env.NEXT_PUBLIC_OLLAMA_ENABLE_HISTORY !== 'false',
      maxHistoryItems: parseInt(process.env.NEXT_PUBLIC_OLLAMA_MAX_HISTORY_ITEMS || '100', 10),
    };

    // Check which values are overridden
    setEnvOverrides({
      host: !!process.env.NEXT_PUBLIC_OLLAMA_HOST,
      port: !!process.env.NEXT_PUBLIC_OLLAMA_PORT,
      timeout: !!process.env.NEXT_PUBLIC_OLLAMA_TIMEOUT,
      defaultModel: !!process.env.NEXT_PUBLIC_OLLAMA_DEFAULT_MODEL,
      autoConnect: !!process.env.NEXT_PUBLIC_OLLAMA_AUTO_CONNECT,
      enableHistory: !!process.env.NEXT_PUBLIC_OLLAMA_ENABLE_HISTORY,
      maxHistoryItems: !!process.env.NEXT_PUBLIC_OLLAMA_MAX_HISTORY_ITEMS
    });

    // Update config with any environment variable overrides
    setConfig(prev => ({
      ...prev,
      host: serverConfig.host,
      port: serverConfig.port,
      timeout: serverConfig.timeout,
      defaultModel: serverConfig.defaultModel,
      autoConnect: serverConfig.autoConnect,
      enableHistory: serverConfig.enableHistory,
      maxHistoryItems: serverConfig.maxHistoryItems
    }));
  }, [setConfig]);

  // Update configuration
  const updateConfig = useCallback((updates: Partial<OllamaConfig>) => {
    setConfig(prev => ({ ...prev, ...updates }));
  }, [setConfig]);

  // Update advanced configuration
  const updateAdvancedConfig = useCallback((updates: Partial<OllamaAdvancedConfig>) => {
    setAdvancedConfig(prev => ({ ...prev, ...updates }));
  }, [setAdvancedConfig]);

  // Reset configuration to defaults
  const resetConfig = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
  }, [setConfig]);

  // Reset advanced configuration to defaults
  const resetAdvancedConfig = useCallback(() => {
    setAdvancedConfig(DEFAULT_ADVANCED_CONFIG);
  }, [setAdvancedConfig]);

  // Convenience methods for common operations
  const setHost = useCallback((host: string) => {
    if (!envOverrides.host) {
      updateConfig({ host });
    }
  }, [updateConfig, envOverrides.host]);

  const setPort = useCallback((port: number) => {
    if (!envOverrides.port) {
      updateConfig({ port });
    }
  }, [updateConfig, envOverrides.port]);

  const setTimeout = useCallback((timeout: number) => {
    if (!envOverrides.timeout) {
      updateConfig({ timeout });
    }
  }, [updateConfig, envOverrides.timeout]);

  const setDefaultModel = useCallback((defaultModel: string) => {
    if (!envOverrides.defaultModel) {
      updateConfig({ defaultModel });
    }
  }, [updateConfig, envOverrides.defaultModel]);

  const setAutoConnect = useCallback((autoConnect: boolean) => {
    if (!envOverrides.autoConnect) {
      updateConfig({ autoConnect });
    }
  }, [updateConfig, envOverrides.autoConnect]);

  const setEnableHistory = useCallback((enableHistory: boolean) => {
    if (!envOverrides.enableHistory) {
      updateConfig({ enableHistory });
    }
  }, [updateConfig, envOverrides.enableHistory]);

  const setMaxHistoryItems = useCallback((maxHistoryItems: number) => {
    if (!envOverrides.maxHistoryItems) {
      updateConfig({ maxHistoryItems });
    }
  }, [updateConfig, envOverrides.maxHistoryItems]);

  return {
    config,
    advancedConfig,
    updateConfig,
    updateAdvancedConfig,
    resetConfig,
    resetAdvancedConfig,
    setHost,
    setPort,
    setTimeout,
    setDefaultModel,
    setAutoConnect,
    setEnableHistory,
    setMaxHistoryItems,
    envOverrides
  };
}