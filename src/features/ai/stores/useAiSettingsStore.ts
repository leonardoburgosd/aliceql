import { create } from 'zustand';
import { defaultAiSettings, type AiProvider, type AiSettings } from '../../../types/ai';

const AI_SETTINGS_KEY = 'aliceql_ai_settings_v1';

function normalizeProvider(value: unknown): AiProvider {
  return value === 'openai' || value === 'omniroute' || value === 'claude' ? value : 'claude';
}

function loadSettings(): AiSettings {
  try {
    const raw = localStorage.getItem(AI_SETTINGS_KEY);
    if (!raw) {
      return defaultAiSettings();
    }

    const parsed = JSON.parse(raw) as Partial<AiSettings>;
    const provider = normalizeProvider(parsed.provider);
    const defaults = defaultAiSettings(provider);

    return {
      provider,
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
      model:
        typeof parsed.model === 'string' && parsed.model.trim().length > 0
          ? parsed.model
          : defaults.model,
      baseUrl:
        typeof parsed.baseUrl === 'string' && parsed.baseUrl.trim().length > 0
          ? parsed.baseUrl
          : defaults.baseUrl,
    };
  } catch {
    return defaultAiSettings();
  }
}

interface AiSettingsState {
  settings: AiSettings;
  saveSettings: (settings: AiSettings) => void;
  resetSettings: () => void;
}

export const useAiSettingsStore = create<AiSettingsState>((set) => ({
  settings: loadSettings(),

  saveSettings: (settings: AiSettings) => {
    try {
      localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(settings));
    } catch (err) {
      console.error('No se pudieron guardar los ajustes de IA:', err);
    }
    set({ settings });
  },

  resetSettings: () => {
    try {
      localStorage.removeItem(AI_SETTINGS_KEY);
    } catch (err) {
      console.error('No se pudieron borrar los ajustes de IA:', err);
    }
    set({ settings: defaultAiSettings() });
  },
}));

export function isAiConfigured(settings: AiSettings): boolean {
  return settings.apiKey.trim().length > 0;
}
