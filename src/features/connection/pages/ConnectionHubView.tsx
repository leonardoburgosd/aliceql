import { useState } from 'react';
import { AlertCircle, Database, Loader2, Plus } from 'lucide-react';
import brandIcon from '../../../assets/icon.svg';
import { useAppStore } from '../../../stores/useAppStore';
import { windowService } from '../../../services/platform/windowService';
import { useSchemaStore } from '../../schema-explorer/stores/useSchemaStore';
import { useWorkspaceStore } from '../../workspace/stores/useWorkspaceStore';
import { ConnectionHubCard } from '../components/ConnectionHubCard';
import { NewConnectionDialog } from '../components/NewConnectionDialog';
import { useConnectionStore } from '../stores/useConnectionStore';
import type { ConnectionConfig } from '../../../types/database';

export function ConnectionHubView() {
  const enterWorkspace = useAppStore((state) => state.enterWorkspace);
  const connections = useConnectionStore((state) => state.connections);
  const saveConnection = useConnectionStore((state) => state.saveConnection);
  const deleteConnection = useConnectionStore((state) => state.deleteConnection);
  const selectConnection = useConnectionStore((state) => state.selectConnection);
  const fetchSchema = useSchemaStore((state) => state.fetchSchema);
  const clearSchema = useSchemaStore((state) => state.clearSchema);
  const schemaError = useSchemaStore((state) => state.error);
  const isLoadingSchema = useSchemaStore((state) => state.isLoading);
  const resetWorkspace = useWorkspaceStore((state) => state.resetWorkspace);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  const handleOpenConnection = async (connection: ConnectionConfig) => {
    setConnectionError(null);
    setConnectingId(connection.id);
    selectConnection(connection);

    const isAuthorized = await fetchSchema(connection);
    setConnectingId(null);

    if (!isAuthorized) {
      setConnectionError(
        useSchemaStore.getState().error ??
          'No se pudo establecer la conexión. Verifica el host, puerto y credenciales.'
      );
      return;
    }

    resetWorkspace();
    void windowService.maximize();
    enterWorkspace(connection.db_type === 'postgres' ? 'PostgreSQL' : 'SQL Server');
  };

  const handleSaveConnection = (connection: ConnectionConfig) => {
    saveConnection(connection);
    setIsDialogOpen(false);
  };

  const handleDeleteConnection = (connection: ConnectionConfig) => {
    const confirmed = window.confirm(`¿Eliminar la conexión "${connection.name}"?`);
    if (!confirmed) {
      return;
    }

    deleteConnection(connection.id);
    setConnectionError(null);
    if (connections.length <= 1) {
      clearSchema();
    }
  };

  const errorMessage = connectionError ?? schemaError;

  return (
    <div className="connection-hub h-screen overflow-y-auto" id="connection-hub">
      <header className="fixed top-0 w-full z-50 bg-surface-container-lowest/80 backdrop-blur-xl shadow-hub-header">
        <div className="h-14 max-w-7xl mx-auto px-6 lg:px-12 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img src={brandIcon} alt="" className="h-6 w-auto" aria-hidden="true" />
            <span className="font-display text-headline-lg font-semibold tracking-tight text-on-surface">
              AliceQL
            </span>
          </div>
        </div>
      </header>

      <main className="w-full pt-14 bg-surface min-h-[calc(100vh-3.5rem)] flex flex-col items-center justify-start">
        <div className="w-full max-w-7xl mx-auto px-6 lg:px-12 py-8 flex-1 flex flex-col">
          <div className="flex flex-col w-full">
            <div className="flex flex-col gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2">
                <div>
                  <h1 className="font-display text-headline-xl text-on-surface tracking-tight font-bold">
                    Bases de Datos
                  </h1>
                  <p className="text-body-sm text-on-surface-variant mt-1">
                    {connections.length === 0
                      ? 'Aún no has guardado ninguna conexión.'
                      : `${connections.length} conexión${connections.length === 1 ? '' : 'es'} guardada${
                          connections.length === 1 ? '' : 's'
                        }.`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsDialogOpen(true)}
                    aria-label="Nueva conexión"
                    className="h-9 px-4 rounded-hub-xl bg-primary text-on-primary font-display text-body-sm hover:bg-primary-container transition-colors flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-[18px] h-[18px]" strokeWidth={2} />
                    <span>Nueva conexión</span>
                  </button>
                </div>
              </div>

              {errorMessage && (
                <div
                  className="flex items-start gap-2 px-4 py-3 rounded-hub-lg bg-surface-container text-error font-mono text-code-sm"
                  role="alert"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
                  <span className="break-words">{errorMessage}</span>
                </div>
              )}

              {connections.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-4 py-20 rounded-2xl border border-dashed border-card-border bg-surface-container-low/40">
                  <div className="w-12 h-12 rounded-hub-xl bg-surface-container flex items-center justify-center text-outline">
                    <Database className="w-6 h-6" strokeWidth={1.75} />
                  </div>
                  <div className="text-center">
                    <h2 className="font-display text-headline-md font-semibold text-on-surface">
                      Sin conexiones todavía
                    </h2>
                    <p className="text-body-sm text-on-surface-variant mt-1 max-w-sm">
                      Agrega los datos de tu servidor PostgreSQL o SQL Server para empezar a
                      explorar el esquema real.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsDialogOpen(true)}
                    className="h-9 px-4 rounded-hub-xl bg-primary text-on-primary font-display text-body-sm hover:bg-primary-container transition-colors flex items-center gap-1.5 shadow-sm"
                  >
                    <Plus className="w-[18px] h-[18px]" strokeWidth={2} />
                    <span>Nueva conexión</span>
                  </button>
                </div>
              ) : (
                <div
                  className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
                  id="connection-rows-container"
                >
                  {connections.map((connection) => (
                    <ConnectionHubCard
                      key={connection.id}
                      connection={connection}
                      isConnecting={connectingId === connection.id}
                      onOpen={handleOpenConnection}
                      onDelete={handleDeleteConnection}
                    />
                  ))}
                </div>
              )}

              {isLoadingSchema && (
                <div className="flex items-center gap-2 text-body-sm text-on-surface-variant">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" strokeWidth={1.75} />
                  <span>Conectando y leyendo el esquema del servidor…</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>

      <NewConnectionDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSave={handleSaveConnection}
      />
    </div>
  );
}
