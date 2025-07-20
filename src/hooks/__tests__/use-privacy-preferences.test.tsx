import { renderHook, act } from '@testing-library/react';
import { usePrivacyPreferences } from '../use-privacy-preferences';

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

describe('usePrivacyPreferences', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('should return default preferences when no stored preferences exist', () => {
    const { result } = renderHook(() => usePrivacyPreferences());
    
    expect(result.current.preferences).toEqual({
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
    });
  });

  it('should update schema sharing preferences correctly', () => {
    const { result } = renderHook(() => usePrivacyPreferences());
    
    act(() => {
      result.current.updateSchemaSharing({ enabled: false, autoFilterSensitiveInfo: false });
    });
    
    expect(result.current.preferences.schemaSharing.enabled).toBe(false);
    expect(result.current.preferences.schemaSharing.autoFilterSensitiveInfo).toBe(false);
    
    // Other values should remain unchanged
    expect(result.current.preferences.schemaSharing.enableAuditLogging).toBe(true);
  });

  it('should update query history preferences correctly', () => {
    const { result } = renderHook(() => usePrivacyPreferences());
    
    act(() => {
      result.current.updateQueryHistory({ enabled: false, maxItems: 50 });
    });
    
    expect(result.current.preferences.queryHistory.enabled).toBe(false);
    expect(result.current.preferences.queryHistory.maxItems).toBe(50);
    
    // Other values should remain unchanged
    expect(result.current.preferences.queryHistory.storeNaturalLanguage).toBe(true);
  });

  it('should update data sharing preferences correctly', () => {
    const { result } = renderHook(() => usePrivacyPreferences());
    
    act(() => {
      result.current.updateDataSharing({ includeSampleData: true, shareQueryStats: true });
    });
    
    expect(result.current.preferences.dataSharing.includeSampleData).toBe(true);
    expect(result.current.preferences.dataSharing.shareQueryStats).toBe(true);
    
    // Other values should remain unchanged
    expect(result.current.preferences.dataSharing.shareErrorMessages).toBe(true);
  });

  it('should reset preferences to defaults', () => {
    const { result } = renderHook(() => usePrivacyPreferences());
    
    act(() => {
      result.current.updateSchemaSharing({ enabled: false });
      result.current.updateQueryHistory({ maxItems: 50 });
      result.current.updateDataSharing({ includeSampleData: true });
    });
    
    expect(result.current.preferences.schemaSharing.enabled).toBe(false);
    expect(result.current.preferences.queryHistory.maxItems).toBe(50);
    expect(result.current.preferences.dataSharing.includeSampleData).toBe(true);
    
    act(() => {
      result.current.resetPreferences();
    });
    
    expect(result.current.preferences.schemaSharing.enabled).toBe(true);
    expect(result.current.preferences.queryHistory.maxItems).toBe(100);
    expect(result.current.preferences.dataSharing.includeSampleData).toBe(false);
  });

  it('should persist preferences to localStorage', () => {
    const { result } = renderHook(() => usePrivacyPreferences());
    
    act(() => {
      result.current.updateSchemaSharing({ enabled: false });
    });
    
    const storedPreferences = JSON.parse(window.localStorage.getItem('ollama-privacy-preferences') || '{}');
    expect(storedPreferences.schemaSharing.enabled).toBe(false);
  });

  it('should load preferences from localStorage', () => {
    // Set up localStorage with preferences
    window.localStorage.setItem('ollama-privacy-preferences', JSON.stringify({
      schemaSharing: {
        enabled: false,
      },
      queryHistory: {
        maxItems: 50,
      },
    }));
    
    const { result } = renderHook(() => usePrivacyPreferences());
    
    // Should load values from localStorage
    expect(result.current.preferences.schemaSharing.enabled).toBe(false);
    expect(result.current.preferences.queryHistory.maxItems).toBe(50);
    
    // Other values should be defaults
    expect(result.current.preferences.schemaSharing.autoFilterSensitiveInfo).toBe(true);
  });

  it('should convert preferences to schema filter config', () => {
    const { result } = renderHook(() => usePrivacyPreferences());
    
    act(() => {
      result.current.updateDataSharing({ includeSampleData: true });
    });
    
    const schemaFilterConfig = result.current.toSchemaFilterConfig();
    expect(schemaFilterConfig.includeSampleData).toBe(true);
  });
});