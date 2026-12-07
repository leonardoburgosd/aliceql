import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  Loader2,
  Lock,
  RefreshCw,
  Server,
  ShieldCheck,
  ShieldOff,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { cn } from '../../../utils/cn';
import { useAppStore } from '../../../stores/useAppStore';
import { useConnectionStore } from '../../connection/stores/useConnectionStore';
import { scopeLabel, useMcpStore } from '../stores/useMcpStore';

const INPUT_BASE =
  'w-full h-9 px-3 rounded-hub-xl bg-surface-container-lowest text-on-surface placeholder:text-outline outline-none border border-transparent focus:bg-surface-container focus:border-outline-variant/40 transition-colors font-mono text-[12px]';

const LABEL = 'text-label-md font-display text-on-surface-variant uppercase tracking-wider';

function formatDate(seconds: number | null): string {
  if (!seconds) return '—';
  return new Date(seconds * 1000).toLocaleString();
}

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  disabled?: boolean;
}

function Toggle({ checked, onChange, label, disabled }: ToggleProps) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="text-body-sm text-on-surface font-medium">{label}</div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative shrink-0 w-10 h-5 rounded-full transition-colors',
          checked ? 'bg-primary' : 'bg-surface-container-highest',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform',
            checked && 'translate-x-5'
          )}
        />
      </button>
    </div>
  );
}

export function McpSettingsDialog() {
  const isOpen = useAppStore((state) => state.isMcpSettingsOpen);
  const setMcpSettingsOpen = useAppStore((state) => state.setMcpSettingsOpen);

  const status = useMcpStore((state) => state.status);
  const settings = useMcpStore((state) => state.settings);
  const audit = useMcpStore((state) => state.audit);
  const isLoading = useMcpStore((state) => state.isLoading);
  const isSaving = useMcpStore((state) => state.isSaving);
  const error = useMcpStore((state) => state.error);
  const createdToken = useMcpStore((state) => state.createdToken);
  const refresh = useMcpStore((state) => state.refresh);
  const saveSettings = useMcpStore((state) => state.saveSettings);
  const createToken = useMcpStore((state) => state.createToken);
  const updateToken = useMcpStore((state) => state.updateToken);
  const deleteToken = useMcpStore((state) => state.deleteToken);
  const refreshAudit = useMcpStore((state) => state.refreshAudit);
  const clearAudit = useMcpStore((state) => state.clearAudit);
  const clearCreatedToken = useMcpStore((state) => state.clearCreatedToken);
  const connections = useConnectionStore((state) => state.connections);

  const [enabled, setEnabled] = useState(false);
  const [host, setHost] = useState('127.0.0.1');
  const [port, setPort] = useState('8765');
  const [requireAuth, setRequireAuth] = useState(true);

  const [tokenName, setTokenName] = useState('');
  const [allowWrite, setAllowWrite] = useState(false);
  const [allConnections, setAllConnections] = useState(true);
  const [selectedConnectionIds, setSelectedConnectionIds] = useState<string[]>([]);

  const [copied, setCopied] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (!isOpen) {
      setHydrated(false);
      setLocalError(null);
      clearCreatedToken();
      return;
    }
    void refresh();
  }, [isOpen, refresh, clearCreatedToken]);

  useEffect(() => {
    if (!isOpen || hydrated || !settings) {
      return;
    }
    setEnabled(settings.enabled);
    setHost(settings.host);
    setPort(String(settings.port));
    setRequireAuth(settings.requireAuth);
    setHydrated(true);
  }, [isOpen, hydrated, settings]);

  if (!isOpen) {
    return null;
  }

  const endpoint = status?.endpoint ?? `http://${host || '127.0.0.1'}:${port || '8765'}/mcp`;
  const tokens = settings?.tokens ?? [];

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      window.setTimeout(() => {
        setCopied((current) => (current === key ? null : current));
      }, 1600);
    } catch {
      setLocalError('No se pudo copiar al portapapeles.');
    }
  };

  const handleSave = async () => {
    const parsedPort = Number.parseInt(port, 10);
    if (!Number.isFinite(parsedPort) || parsedPort < 1 || parsedPort > 65535) {
      setLocalError('El puerto debe ser un número entre 1 y 65535.');
      return;
    }
    setLocalError(null);
    try {
      await saveSettings({
        enabled,
        host: host.trim(),
        port: parsedPort,
        requireAuth,
      });
      void refreshAudit();
    } catch {
      // El store ya publica el mensaje de error.
    }
  };

  const handleCreateToken = async () => {
    if (!tokenName.trim()) {
      setLocalError('Escribe un nombre para el token.');
      return;
    }
    if (!allConnections && selectedConnectionIds.length === 0) {
      setLocalError('Selecciona al menos una conexión o marca "Todas las conexiones".');
      return;
    }

    setLocalError(null);
    const created = await createToken(
      tokenName.trim(),
      allowWrite,
      allConnections ? [] : selectedConnectionIds
    );

    if (created) {
      setTokenName('');
      setAllowWrite(false);
      setAllConnections(true);
      setSelectedConnectionIds([]);
    }
  };

  const handleDeleteToken = (id: string, name: string) => {
    const confirmed = window.confirm(
      `¿Revocar el token "${name}"? Las integraciones que lo usen perderán el acceso.`
    );
    if (confirmed) {
      void deleteToken(id);
    }
  };

  const toggleConnection = (id: string) => {
    setSelectedConnectionIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  };

  const clientConfig = JSON.stringify(
    {
      mcpServers: {
        aliceql: {
          type: 'http',
          url: endpoint,
          headers: { Authorization: 'Bearer TU_TOKEN' },
        },
      },
    },
    null,
    2
  );

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-surface-container-lowest/80 backdrop-blur-sm p-4"
      id="mcp-settings-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="mcp-settings-title"
    >
      <div className="w-full max-w-3xl bg-surface-container-low rounded-hub-xl p-6 shadow-xl flex flex-col gap-5 max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 pb-1">
          <div className="flex items-start gap-2.5">
            <Server className="w-5 h-5 text-primary mt-0.5" strokeWidth={1.75} />
            <div>
              <h2
                id="mcp-settings-title"
                className="font-display text-headline-lg font-semibold text-on-surface tracking-tight"
              >
                Servidor MCP
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMcpSettingsOpen(false)}
            className="w-7 h-7 rounded-hub flex items-center justify-center text-outline hover:text-on-surface hover:bg-surface-container transition-colors shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </div>

        {(error || localError) && (
          <div
            className="flex items-start gap-2 px-3 py-2 rounded-hub-xl bg-error/10 text-error text-body-sm"
            role="alert"
          >
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
            <span className="break-words">{localError ?? error}</span>
          </div>
        )}

        {/* Estado y configuración del servidor */}
        <section className="rounded-hub-xl bg-surface-container-lowest p-4 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-mono uppercase tracking-wide',
                  status?.running
                    ? 'bg-primary/15 text-primary'
                    : 'bg-surface-container text-outline'
                )}
              >
                <span
                  className={cn(
                    'w-1.5 h-1.5 rounded-full',
                    status?.running ? 'bg-primary' : 'bg-outline'
                  )}
                />
                {status?.running ? 'En ejecución' : 'Detenido'}
              </span>
              {status?.running && (
                <span className="text-[11px] font-mono text-outline">
                  {status.requestCount} solicitudes
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <code className="text-[11px] font-mono text-on-surface-variant bg-surface-container px-2 py-1 rounded">
                {endpoint}
              </code>
              <button
                type="button"
                onClick={() => void copy(endpoint, 'endpoint')}
                className="w-7 h-7 rounded flex items-center justify-center text-outline hover:text-on-surface hover:bg-surface-container transition-colors"
                aria-label="Copiar endpoint"
                title="Copiar endpoint"
              >
                {copied === 'endpoint' ? (
                  <Check className="w-3.5 h-3.5 text-primary" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {status?.error && (
            <div className="text-body-sm text-error flex items-start gap-2">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{status.error}</span>
            </div>
          )}

          <Toggle
            checked={enabled}
            onChange={setEnabled}
            label="Activar servidor MCP"
          />

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_120px] gap-3">
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Host</span>
              <input
                className={INPUT_BASE}
                value={host}
                onChange={(event) => setHost(event.target.value)}
                placeholder="127.0.0.1"
                spellCheck={false}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Puerto</span>
              <input
                className={INPUT_BASE}
                value={port}
                onChange={(event) => setPort(event.target.value.replace(/[^0-9]/g, ''))}
                inputMode="numeric"
                placeholder="8765"
              />
            </label>
          </div>

          <Toggle
            checked={requireAuth}
            onChange={setRequireAuth}
            label="Exigir token de acceso"
          />

          <div className="flex items-center justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={isSaving}
              className="h-8 px-3 rounded-hub-xl bg-primary text-on-primary font-display text-body-sm hover:bg-primary-container transition-colors disabled:opacity-60 flex items-center gap-1.5"
            >
              {isSaving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              Guardar y aplicar
            </button>
          </div>
        </section>

        {/* Crear token */}
        <section className="rounded-hub-xl bg-surface-container-lowest p-4 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-primary" strokeWidth={1.75} />
            <h3 className="font-display text-body-md font-semibold text-on-surface">
              Nuevo token de acceso
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2 items-end">
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Nombre</span>
              <input
                className={INPUT_BASE}
                value={tokenName}
                onChange={(event) => setTokenName(event.target.value)}
                maxLength={80}
              />
            </label>
            <button
              type="button"
              onClick={() => void handleCreateToken()}
              disabled={isSaving}
              className="h-9 px-3 rounded-hub-xl bg-surface-container text-on-surface font-display text-body-sm hover:bg-surface-container-high transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5"
            >
              <KeyRound className="w-3.5 h-3.5" />
              Generar token
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Toggle
              checked={allowWrite}
              onChange={setAllowWrite}
              label="Permitir escritura"
            />

            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className={LABEL}>Conexiones permitidas</span>
                <button
                  type="button"
                  onClick={() => setAllConnections((current) => !current)}
                  className="text-[11px] font-mono text-primary hover:underline"
                >
                  {allConnections ? 'Elegir manualmente' : 'Permitir todas'}
                </button>
              </div>

              {!allConnections && (
                <div className="max-h-32 overflow-y-auto rounded-lg border border-outline-variant/30 divide-y divide-outline-variant/20">
                  {connections.length === 0 && (
                    <div className="px-2 py-1.5 text-body-sm text-outline">
                      Sin conexiones.
                    </div>
                  )}
                  {connections.map((connection) => (
                    <label
                      key={connection.id}
                      className="flex items-center gap-2 px-2 py-1.5 text-body-sm text-on-surface cursor-pointer hover:bg-surface-container"
                    >
                      <input
                        type="checkbox"
                        checked={selectedConnectionIds.includes(connection.id)}
                        onChange={() => toggleConnection(connection.id)}
                        className="accent-[var(--color-primary)]"
                      />
                      <span className="truncate">{connection.name}</span>
                      <span className="ml-auto text-[10px] font-mono text-outline uppercase">
                        {connection.db_type === 'postgres' ? 'PostgreSQL' : 'SQL Server'}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>

          {createdToken && (
            <div className="rounded-hub-xl border border-primary/40 bg-primary/5 p-3 flex flex-col gap-2">
              <div className="flex items-center gap-2 text-primary text-body-sm font-medium">
                <ShieldCheck className="w-4 h-4" />
                Token creado
              </div>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-[11px] font-mono bg-surface-container px-2 py-1.5 rounded break-all">
                  {createdToken}
                </code>
                <button
                  type="button"
                  onClick={() => void copy(createdToken, 'token')}
                  className="w-8 h-8 rounded flex items-center justify-center text-primary hover:bg-primary/10 transition-colors shrink-0"
                  aria-label="Copiar token"
                  title="Copiar token"
                >
                  {copied === 'token' ? (
                    <Check className="w-4 h-4" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => void copy(clientConfig, 'config')}
              className="text-[11px] font-mono text-primary hover:underline flex items-center gap-1"
            >
              {copied === 'config' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              Copiar JSON
            </button>
          </div>
        </section>

        {/* Lista de tokens */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-body-md font-semibold text-on-surface">
              Tokens ({tokens.length})
            </h3>
            <button
              type="button"
              onClick={() => void refresh()}
              className="text-[11px] font-mono text-outline hover:text-on-surface flex items-center gap-1"
              title="Actualizar"
            >
              <RefreshCw className={cn('w-3 h-3', isLoading && 'animate-spin')} />
              Actualizar
            </button>
          </div>

          {tokens.length === 0 ? (
            <div className="rounded-hub-xl border border-dashed border-outline-variant/40 px-4 py-6 text-center text-body-sm text-outline">
              Sin tokens.
            </div>
          ) : (
            <div className="rounded-hub-xl border border-outline-variant/30 divide-y divide-outline-variant/20 overflow-hidden">
              {tokens.map((token) => (
                <div key={token.id} className="px-3 py-2.5 flex flex-wrap items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-body-sm text-on-surface font-medium truncate">
                        {token.name}
                      </span>
                      {token.allowWrite ? (
                        <span className="px-1.5 py-0.5 rounded bg-error/10 text-error text-[10px] font-mono uppercase">
                          escritura
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded bg-surface-container text-outline text-[10px] font-mono uppercase">
                          lectura
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-outline font-mono mt-0.5">
                      {scopeLabel(token)} · {token.requestCount} solicitudes · último uso{' '}
                      {formatDate(token.lastUsedAt)}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void updateToken(token.id, { enabled: !token.enabled })}
                    className={cn(
                      'h-7 px-2 rounded text-[11px] font-mono flex items-center gap-1 transition-colors',
                      token.enabled
                        ? 'text-primary hover:bg-primary/10'
                        : 'text-outline hover:bg-surface-container'
                    )}
                    title={token.enabled ? 'Deshabilitar token' : 'Habilitar token'}
                  >
                    {token.enabled ? (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    ) : (
                      <ShieldOff className="w-3.5 h-3.5" />
                    )}
                    {token.enabled ? 'Activo' : 'Inactivo'}
                  </button>

                  <button
                    type="button"
                    onClick={() => void updateToken(token.id, { allowWrite: !token.allowWrite })}
                    className={cn(
                      'h-7 px-2 rounded text-[11px] font-mono flex items-center gap-1 transition-colors',
                      token.allowWrite
                        ? 'text-error hover:bg-error/10'
                        : 'text-outline hover:bg-surface-container'
                    )}
                    title={
                      token.allowWrite
                        ? 'Quitar permiso de escritura'
                        : 'Permitir escritura con este token'
                    }
                    aria-label={
                      token.allowWrite
                        ? `Quitar permiso de escritura al token ${token.name}`
                        : `Permitir escritura al token ${token.name}`
                    }
                  >
                    {token.allowWrite ? (
                      <Lock className="w-3.5 h-3.5" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                    {token.allowWrite ? 'Escritura' : 'Lectura'}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDeleteToken(token.id, token.name)}
                    className="w-7 h-7 rounded flex items-center justify-center text-outline hover:text-error hover:bg-error/10 transition-colors"
                    aria-label={`Revocar token ${token.name}`}
                    title="Revocar token"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Auditoría */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-body-md font-semibold text-on-surface">
              Actividad reciente
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void refreshAudit()}
                className="text-[11px] font-mono text-outline hover:text-on-surface flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Actualizar
              </button>
              <button
                type="button"
                onClick={() => void clearAudit()}
                disabled={audit.length === 0}
                className="text-[11px] font-mono text-outline hover:text-error disabled:opacity-40"
              >
                Limpiar
              </button>
            </div>
          </div>

          {audit.length === 0 ? (
            <div className="rounded-hub-xl border border-dashed border-outline-variant/40 px-4 py-4 text-center text-body-sm text-outline">
              Sin actividad.
            </div>
          ) : (
            <div className="rounded-hub-xl border border-outline-variant/30 overflow-hidden max-h-52 overflow-y-auto divide-y divide-outline-variant/20">
              {audit.map((entry, index) => (
                <div
                  key={`${entry.at}-${index}`}
                  className="px-3 py-1.5 flex items-center gap-2 text-[11px] font-mono"
                >
                  <span
                    className={cn(
                      'w-1.5 h-1.5 rounded-full shrink-0',
                      entry.success ? 'bg-primary' : 'bg-error'
                    )}
                  />
                  <span className="text-on-surface">{entry.tool}</span>
                  <span className="text-outline truncate">{entry.tokenName}</span>
                  <span className="ml-auto text-outline shrink-0">{entry.durationMs} ms</span>
                  <span className="text-outline shrink-0">
                    {new Date(entry.at * 1000).toLocaleTimeString()}
                  </span>
                  {entry.error && (
                    <span className="text-error truncate max-w-[220px]" title={entry.error}>
                      {entry.error}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
