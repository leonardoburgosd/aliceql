export interface McpTokenView {
  id: string;
  name: string;
  enabled: boolean;
  allowWrite: boolean;
  connectionIds: string[];
  createdAt: number;
  lastUsedAt: number | null;
  requestCount: number;
}

export interface McpSettings {
  enabled: boolean;
  host: string;
  port: number;
  requireAuth: boolean;
  tokens: McpTokenView[];
}

export interface McpSettingsInput {
  enabled: boolean;
  host: string;
  port: number;
  requireAuth: boolean;
}

export interface McpStatus {
  running: boolean;
  endpoint: string;
  host: string;
  port: number;
  startedAt: number | null;
  requestCount: number;
  error: string | null;
}

export interface McpCreatedToken {
  token: string;
  view: McpTokenView;
}

export interface McpAuditEntry {
  at: number;
  tokenName: string;
  tool: string;
  connectionId: string | null;
  success: boolean;
  durationMs: number;
  error: string | null;
}
