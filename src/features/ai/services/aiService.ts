import {
  AI_PROVIDERS,
  defaultAiSettings,
  type AiChatMessage,
  type AiProvider,
  type AiSettings,
} from '../../../types/ai';

function trimTrailingSlash(value: string): string {
  return value.trim().replace(/\/+$/, '');
}

function extractErrorMessage(payload: unknown, status: number, statusText: string): string {
  if (payload && typeof payload === 'object') {
    const error = (payload as { error?: unknown }).error;
    if (typeof error === 'string' && error.trim().length > 0) {
      return error;
    }
    if (error && typeof error === 'object') {
      const message = (error as { message?: unknown }).message;
      if (typeof message === 'string' && message.trim().length > 0) {
        return message;
      }
    }
    const message = (payload as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim().length > 0) {
      return message;
    }
  }
  return `Error ${status}${statusText ? ` · ${statusText}` : ''}`;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text.trim()) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function joinSystemPrompt(messages: AiChatMessage[]): { system: string; rest: AiChatMessage[] } {
  const system = messages
    .filter((message) => message.role === 'system')
    .map((message) => message.content)
    .join('\n\n');
  const rest = messages.filter((message) => message.role !== 'system');
  return { system, rest };
}

/** Anthropic Messages API (Claude) */
async function requestClaude(settings: AiSettings, messages: AiChatMessage[]): Promise<string> {
  const { system, rest } = joinSystemPrompt(messages);
  const info = AI_PROVIDERS.claude;

  const response = await fetch(`${trimTrailingSlash(settings.baseUrl)}${info.chatPath}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': settings.apiKey.trim(),
      'anthropic-version': '2023-06-01',
      // Necesario para llamar a la API desde un webview (CORS)
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: settings.model.trim() || info.defaultModel,
      max_tokens: 1024,
      ...(system ? { system } : {}),
      messages: rest.map((message) => ({ role: message.role, content: message.content })),
    }),
  });

  const payload = await readJson(response);

  if (!response.ok) {
    throw new Error(extractErrorMessage(payload, response.status, response.statusText));
  }

  const blocks =
    (payload as { content?: Array<{ type?: string; text?: string }> } | null)?.content ?? [];
  const text = blocks
    .filter((block) => block.type === 'text' && typeof block.text === 'string')
    .map((block) => block.text)
    .join('\n')
    .trim();

  if (!text) {
    throw new Error('El proveedor no devolvió texto.');
  }

  return text;
}

/** OpenAI y cualquier endpoint compatible (OmniRoute) */
async function requestOpenAiCompatible(
  settings: AiSettings,
  messages: AiChatMessage[]
): Promise<string> {
  const info = AI_PROVIDERS[settings.provider];

  const response = await fetch(`${trimTrailingSlash(settings.baseUrl)}${info.chatPath}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: settings.model.trim() || info.defaultModel,
      temperature: 0.2,
      messages: messages.map((message) => ({ role: message.role, content: message.content })),
    }),
  });

  const payload = await readJson(response);

  if (!response.ok) {
    throw new Error(extractErrorMessage(payload, response.status, response.statusText));
  }

  const text =
    (payload as { choices?: Array<{ message?: { content?: string } }> } | null)?.choices?.[0]
      ?.message?.content?.trim() ?? '';

  if (!text) {
    throw new Error('El proveedor no devolvió texto.');
  }

  return text;
}

export async function requestAiCompletion(
  settings: AiSettings,
  messages: AiChatMessage[]
): Promise<string> {
  if (!settings.apiKey.trim()) {
    throw new Error('Falta la API key. Configúrala en Ajustes de IA.');
  }
  if (!settings.baseUrl.trim()) {
    throw new Error('Falta el base URL del proveedor de IA.');
  }

  try {
    return settings.provider === 'claude'
      ? await requestClaude(settings, messages)
      : await requestOpenAiCompatible(settings, messages);
  } catch (err: unknown) {
    if (err instanceof TypeError) {
      throw new Error(
        'No se pudo contactar al proveedor de IA (red o CORS). Revisa el base URL y tu conexión.'
      );
    }
    throw err;
  }
}

/** Prueba rápida para validar credenciales desde el diálogo de ajustes. */
export async function testAiConnection(settings: AiSettings): Promise<string> {
  const reply = await requestAiCompletion(settings, [
    { role: 'user', content: 'Responde únicamente con la palabra OK.' },
  ]);
  return reply.split('\n')[0].slice(0, 120) || 'OK';
}

export { defaultAiSettings };
export type { AiProvider };
