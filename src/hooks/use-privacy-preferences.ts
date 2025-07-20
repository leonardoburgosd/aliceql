"use client";

import { useState, useCallback } from 'react';
import { useLocalStorage } from './use-local-storage';
import { SchemaFilterConfig } from '@/lib/schema-filter';

export interface PrivacyPreferences {
  // Schema sharing preferences
  schemaSharing: {
    // Whether to share schema information with Ollama
    enabled: boolean;
    // Whether to automatically filter sensitive information
    autoFilterSensitiveInfo: boolean;
    // Whether to log schema sharing for auditing
    enableAuditLogging: boolean;
    // Whether to show warnings before sharing schema
    showWarningsBeforeSharing: boolean;
  };
  
  // Query history preferences
  queryHistory: {
    // Whether to store query history
    enabled: boolean;
    // Maximum number of queries to store
    maxItems: number;
    // Whether to store natural language queries
    storeNaturalLanguage: boolean;
    // Whether to store generated SQL
    storeGeneratedSQL: boolean;
    // Whether to store modified SQL
    storeModifiedSQL: boolean;
    // Whether to use query history for learning
    enableLearning: boolean;
    // Minimum number of similar queries before applying learning
    learningThreshold: number;
  };
  
  // Data sharing preferences
  dataSharing: {
    // Whether to include sample data in schema
    includeSampleData: boolean;
    // Whether to share error messages with Ollama
    shareErrorMessages: boolean;
    // Whether to share query execution statistics
    shareQueryStats: boolean;
  };
}

// Default privacy preferences
const DEFAULT_PRIVACY_PREFERENCES: PrivacyPreferences = {
  schemaSharing: {
    enabled: true,
    autoFilterSensitiveInfo: true,
    enableAuditLogging: true,
    showWarningsBeforeSharing: true,
  },
  queryHistory: {
    enabled: true,
    maxItems: 100,
    storeNaturalLanguage: true,
    storeGeneratedSQL: true,
    storeModifiedSQL: true,
    enableLearning: true,
    learningThreshold: 3,
  },
  dataSharing: {
    includeSampleData: false,
    shareErrorMessages: true,
    shareQueryStats: false,
  },
};

export function usePrivacyPreferences() {
  const [preferences, setPreferences] = useLocalStorage<PrivacyPreferences>(
    'ollama-privacy-preferences',
    DEFAULT_PRIVACY_PREFERENCES
  );

  // Update schema sharing preferences
  const updateSchemaSharing = useCallback((updates: Partial<PrivacyPreferences['schemaSharing']>) => {
    setPreferences(prev => ({
      ...prev,
      schemaSharing: {
        ...prev.schemaSharing,
        ...updates,
      },
    }));
  }, [setPreferences]);

  // Update query history preferences
  const updateQueryHistory = useCallback((updates: Partial<PrivacyPreferences['queryHistory']>) => {
    setPreferences(prev => ({
      ...prev,
      queryHistory: {
        ...prev.queryHistory,
        ...updates,
      },
    }));
  }, [setPreferences]);

  // Update data sharing preferences
  const updateDataSharing = useCallback((updates: Partial<PrivacyPreferences['dataSharing']>) => {
    setPreferences(prev => ({
      ...prev,
      dataSharing: {
        ...prev.dataSharing,
        ...updates,
      },
    }));
  }, [setPreferences]);

  // Reset all preferences to defaults
  const resetPreferences = useCallback(() => {
    setPreferences(DEFAULT_PRIVACY_PREFERENCES);
  }, [setPreferences]);

  // Convert privacy preferences to schema filter config
  const toSchemaFilterConfig = useCallback((): SchemaFilterConfig => {
    return {
      includeSampleData: preferences.dataSharing.includeSampleData,
      // Other schema filter config properties would be set elsewhere
    };
  }, [preferences.dataSharing.includeSampleData]);

  return {
    preferences,
    updateSchemaSharing,
    updateQueryHistory,
    updateDataSharing,
    resetPreferences,
    toSchemaFilterConfig,
  };
}