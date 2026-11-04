import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, Network, RefreshCw } from 'lucide-react';
import { ErdView } from '../features/schema-diagram';
import { useSchemaStore } from '../features/schema-explorer';
import { useConnectionStore } from '../features/connection';

function readTableNames(): string[] {
  const raw = new URLSearchParams(window.location.search).get('tables') ?? '';

  return raw
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
}

export function ErdWindowApp() {
  const tableNames = useMemo(readTableNames, []);
  const initializeConnections = useConnectionStore((state) => state.initializeConnections);
  const activeConnection = useConnectionStore((state) => state.activeConnection);
  const fetchSchema = useSchemaStore((state) => state.fetchSchema);
  const isLoading = useSchemaStore((state) => state.isLoading);
  const error = useSchemaStore((state) => state.error);
  const [refreshError, setRefreshError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    // La conexión se relee del almacenamiento compartido para seguir siempre la
    // sesión que está activa en la ventana principal.
    initializeConnections();
    const connection = useConnectionStore.getState().activeConnection;

    if (!connection) {
      setRefreshError('No hay una conexión activa. Conéctate desde la ventana principal.');
      return;
    }

    setRefreshError(null);
    await fetchSchema(connection);
  }, [fetchSchema, initializeConnections]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const feedback = refreshError ?? error;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-surface text-on-surface">
      <header className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-outline-variant/30 bg-surface-container-low shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="p-1.5 rounded-lg bg-primary/15 border border-primary/30 text-primary flex items-center justify-center shrink-0">
            <Network className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </div>
          <div className="min-w-0">
            <h1 className="text-[14px] font-semibold text-white truncate">Diagrama ERD</h1>
            <p className="text-[11px] font-mono text-outline truncate">
              {activeConnection
                ? `${activeConnection.name} · ${activeConnection.database}`
                : 'Sin conexión activa'}
              {tableNames.length > 0 ? ` · ${tableNames.length} tablas` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void refresh()}
          disabled={isLoading}
          aria-label="Actualizar"
          title="Actualizar esquema"
          className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-on-surface-variant hover:text-on-surface border border-outline-variant/30 transition-colors disabled:opacity-60"
          id="btn-erd-window-refresh"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 animate-spin text-primary" strokeWidth={1.75} />
          ) : (
            <RefreshCw className="w-4 h-4" strokeWidth={1.75} />
          )}
        </button>
      </header>

      {feedback && (
        <div
          className="flex items-start gap-2 mx-4 mt-2 p-2.5 rounded-lg bg-surface-container text-error font-mono text-[12px] shrink-0"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
          <span className="break-words">{feedback}</span>
        </div>
      )}

      <div className="flex-1 flex flex-col min-h-0 p-4">
        <ErdView tableNames={tableNames} />
      </div>
    </div>
  );
}
