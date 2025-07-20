/**
 * Hook for managing Ollama optimization settings
 */

import { useState, useEffect } from 'react';
import { queryResponseCache } from '@/lib/ollama-response-cache';
import { promptOptimizer } from '@/lib/ollama-prompt-optimizer';

export interface OptimizationConfig {
  cache: {
    enabled: boolean;
    ttl: number; // Time to live in milliseconds
    maxEntries: number;
  };
  prompt: {
    maxSchemaSize: number;
    maxTableColumns: number;
    maxRelations: number;
    maxHistoryItems: number;
    includeTableSamples: boolean;
    compressInstructions: boolean;
  };
  lazyLoading: {
    enabled: boolean;
    preloadComponents: boolean;
  };
}

const defaultConfig: OptimizationConfig = {
  cache: {
    enabled: true,
    ttl: 30 * 60 * 1000, // 30 minutes
    maxEntries: 100,
  },
  prompt: {
    maxSchemaSize: 10,
    maxTableColumns: 15,
    maxRelations: 20,
    maxHistoryItems: 3,
    includeTableSamples: false,
    compressInstructions: true,
  },
  lazyLoading: {
    enabled: true,
    preloadComponents: true,
  },
};

export function useOllamaOptimization() {
  const [config, setConfig] = useState<OptimizationConfig>(defaultConfig);
  const [cacheStats, setCacheStats] = useState({ size: 0, hits: 0, misses: 0 });
  const [isInitialized, setIsInitialized] = useState(false);

  // Load config from localStorage on mount
  useEffect(() => {
    try {
      const savedConfig = localStorage.getItem('ollama-optimization-config');
      if (savedConfig) {
        const parsedConfig = JSON.parse(savedConfig);
        setConfig(parsedConfig);
        
        // Apply config to cache and optimizer
        applyConfig(parsedConfig);
      } else {
        // Apply default config if no saved config exists
        applyConfig(defaultConfig);
      }
      
      setIsInitialized(true);
    } catch (error) {
      console.error('Error loading optimization config:', error);
      // Apply default config on error
      applyConfig(defaultConfig);
      setIsInitialized(true);
    }
    
    // Update cache stats
    updateCacheStats();
  }, []);

  // Apply configuration to services
  const applyConfig = (config: OptimizationConfig) => {
    // Apply cache config
    queryResponseCache.setConfig({
      enabled: config.cache.enabled,
      ttl: config.cache.ttl,
      maxEntries: config.cache.maxEntries,
    });
    
    // Apply prompt optimizer config
    promptOptimizer.setConfig({
      maxSchemaSize: config.prompt.maxSchemaSize,
      maxTableColumns: config.prompt.maxTableColumns,
      maxRelations: config.prompt.maxRelations,
      maxHistoryItems: config.prompt.maxHistoryItems,
      includeTableSamples: config.prompt.includeTableSamples,
      compressInstructions: config.prompt.compressInstructions,
    });
  };

  // Update cache stats
  const updateCacheStats = () => {
    setCacheStats({
      size: queryResponseCache.size(),
      hits: 0, // These would be tracked in the cache implementation
      misses: 0,
    });
  };

  // Save config to localStorage
  const saveConfig = (newConfig: OptimizationConfig) => {
    try {
      localStorage.setItem('ollama-optimization-config', JSON.stringify(newConfig));
      setConfig(newConfig);
      
      // Apply config to services
      applyConfig(newConfig);
      
      // Update cache stats
      updateCacheStats();
      
      return true;
    } catch (error) {
      console.error('Error saving optimization config:', error);
      return false;
    }
  };

  // Update a specific part of the config
  const updateConfig = (path: string, value: any) => {
    const newConfig = { ...config };
    
    // Split path by dots and update the nested property
    const parts = path.split('.');
    let current: any = newConfig;
    
    for (let i = 0; i < parts.length - 1; i++) {
      current = current[parts[i]];
    }
    
    current[parts[parts.length - 1]] = value;
    
    return saveConfig(newConfig);
  };

  // Reset config to defaults
  const resetConfig = () => {
    return saveConfig(defaultConfig);
  };

  // Clear cache
  const clearCache = () => {
    queryResponseCache.clear();
    updateCacheStats();
  };

  // Get advanced config for Ollama service
  const getAdvancedConfig = () => {
    return {
      useCache: config.cache.enabled,
    };
  };

  return {
    config,
    cacheStats,
    isInitialized,
    saveConfig,
    updateConfig,
    resetConfig,
    clearCache,
    getAdvancedConfig,
    updateCacheStats,
  };
}