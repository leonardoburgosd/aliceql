export type AiProvider = 'claude' | 'openai' | 'omniroute';

export interface AiSettings {
  provider: AiProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
}

export interface AiChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AiProviderInfo {
  id: AiProvider;
  label: string;
  description: string;
  defaultBaseUrl: string;
  defaultModel: string;
  /** Ruta del endpoint de chat, relativa al base URL */
  chatPath: string;
}

export const AI_PROVIDERS: Record<AiProvider, AiProviderInfo> = {
  claude: {
    id: 'claude',
    label: 'Claude',
    description: 'Anthropic Messages API',
    defaultBaseUrl: 'https://api.anthropic.com',
    defaultModel: 'claude-sonnet-4-5',
    chatPath: '/v1/messages',
  },
  openai: {
    id: 'openai',
    label: 'OpenAI',
    description: 'Chat Completions API',
    defaultBaseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-4o-mini',
    chatPath: '/chat/completions',
  },
  omniroute: {
    id: 'omniroute',
    label: 'OmniRoute',
    description: 'Router OpenAI-compatible (local o cloud)',
    defaultBaseUrl: 'http://localhost:20128/v1',
    defaultModel: 'auto',
    chatPath: '/chat/completions',
  },
};

export const AI_PROVIDER_LIST: AiProviderInfo[] = [
  AI_PROVIDERS.claude,
  AI_PROVIDERS.openai,
  AI_PROVIDERS.omniroute,
];

export function defaultAiSettings(provider: AiProvider = 'claude'): AiSettings {
  const info = AI_PROVIDERS[provider];
  return {
    provider,
    apiKey: '',
    model: info.defaultModel,
    baseUrl: info.defaultBaseUrl,
  };
}
