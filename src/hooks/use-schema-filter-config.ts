"use client";

import { useState, useCallback, useEffect } from 'react';
import { useLocalStorage } from './use-local-storage';
import { usePrivacyPreferences } from './use-privacy-preferences';
import { SchemaFilterConfig } from '@/lib/schema-filter';
import { Connection } from '@/lib/types';

export function useSchemaFilterConfig(connection?: Connection) {
  // Get connection-specific filter config or default
  const defaultConfig: SchemaFilterConfig = {
    excludedTables: connection?.ollamaConfig?.schemaFilterConfig?.excludedTables || [],
    excludedColumns: connection?.ollamaConfig?.schemaFilterConfig?.excludedColumns || [],
    sensitiveColumnPatterns: connection?.ollamaConfig?.schemaFilterConfig?.sensitiveColumnPatterns || [
      /password/i,
      /secret/i,
      /token/i,
      /key/i,
      /hash/i,
      /salt/i,
      /credential/i,
      /ssn/i,
      /social.*security/i,
      /credit.*card/i,
      /card.*number/i,
      /cvv/i,
      /passphrase/i,
      /private/i,
    ],
    includeSampleData: connection?.ollamaConfig?.schemaFilterConfig?.includeSampleData || false,
    maxTables: connection?.ollamaConfig?.schemaFilterConfig?.maxTables || 100,
    includeStoredProcedures: connection?.ollamaConfig?.schemaFilterConfig?.includeStoredProcedures ?? true,
    includeRelations: connection?.ollamaConfig?.schemaFilterConfig?.includeRelations ?? true,
  };

  // Store connection-specific config in localStorage
  const [config, setConfig] = useLocalStorage<SchemaFilterConfig>(
    connection ? `schema-filter-config-${connection.id}` : 'schema-filter-config-default',
    defaultConfig
  );

  // Get global privacy preferences
  const { preferences } = usePrivacyPreferences();

  // Merge connection-specific config with global privacy preferences
  const mergedConfig = useCallback((): SchemaFilterConfig => {
    return {
      ...config,
      // Override with privacy preferences
      includeSampleData: preferences.dataSharing.includeSampleData,
    };
  }, [config, preferences.dataSharing.includeSampleData]);

  // Update config
  const updateConfig = useCallback((updates: Partial<SchemaFilterConfig>) => {
    setConfig(prev => ({
      ...prev,
      ...updates,
    }));
  }, [setConfig]);

  // Reset config to defaults
  const resetConfig = useCallback(() => {
    setConfig(defaultConfig);
  }, [setConfig, defaultConfig]);

  // Update config when privacy preferences change
  useEffect(() => {
    updateConfig({
      includeSampleData: preferences.dataSharing.includeSampleData,
    });
  }, [preferences.dataSharing.includeSampleData, updateConfig]);

  return {
    config: mergedConfig(),
    updateConfig,
    resetConfig,
  };
}