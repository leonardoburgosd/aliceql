import { useRef, useState } from 'react';
import { AlertCircle, Database, Minus, Plus, Server, Settings, X } from 'lucide-react';
import { getCurrentWindow } from '@tauri-apps/api/window';
import brandIcon from '../../../assets/icon.svg';
import { AiSettingsDialog } from '../../ai';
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
  const setMcpSettingsOpen = useAppStore((state) => state.setMcpSettingsOpen);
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
  const [editingConnection, setEditingConnection] = useState<ConnectionConfig | null>(null);
  const [isAiSettingsOpen, setIsAiSettingsOpen] = useState(false);
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const connectingRef = useRef(false);

  const handleMinimize = async () => {
    try {
      await getCurrentWindow().minimize();
    } catch (error) {
      console.error('Error al minimizar:', error);
    }
  };

  const handleClose = async () => {
    try {
      await getCurrentWindow().close();
    } catch (error) {
      console.error('Error al cerrar:', error);
    }
  };

  const handleOpenConnection = async (connection: ConnectionConfig) => {
    // Evita que dos tarjetas lancen lecturas de esquema en paralelo.
    if (connectingRef.current) {
      return;
    }

    connectingRef.current = true;
    setConnectionError(null);
    setConnectingId(connection.id);
    selectConnection(connection);

    let isAuthorized = false;

    try {
      isAuthorized = await fetchSchema(connection);
    } finally {
      connectingRef.current = false;
      setConnectingId(null);
    }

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
    setEditingConnection(null);
  };

  const handleNewConnection = () => {
    setEditingConnection(null);
    setIsDialogOpen(true);
  };

  const handleEditConnection = (connection: ConnectionConfig) => {
    setConnectionError(null);
    setEditingConnection(connection);
    setIsDialogOpen(true);
  };

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setEditingConnection(null);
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
      <header
        className="fixed top-0 w-full z-[100] bg-surface-container-lowest/80 backdrop-blur-xl shadow-hub-header select-none"
        data-tauri-drag-region="deep"
      >
        <div className="h-9 w-full pl-2.5 pr-1 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <img src={brandIcon} alt="" className="h-4 w-auto" aria-hidden="true" />
            <span className="font-display text-[13px] leading-none font-semibold tracking-tight text-on-surface">
              AliceQL
            </span>
          </div>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={handleMinimize}
              aria-label="Minimizar"
              title="Minimizar"
              className="h-7 w-7 rounded-md flex items-center justify-center text-on-surface-variant hover:bg-surface-bright hover:text-on-surface transition-colors"
            >
              <Minus className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Cerrar"
              title="Cerrar"
              className="h-7 w-7 rounded-md flex items-center justify-center text-on-surface-variant hover:bg-error hover:text-on-error transition-colors"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      <main className="w-full pt-9 bg-surface min-h-[calc(100vh-2.25rem)] flex flex-col items-center justify-start">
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
                    onClick={() => setMcpSettingsOpen(true)}
                    aria-label="Configurar servidor MCP"
                    title="Servidor MCP"
                    className="h-9 px-3 rounded-hub-xl bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors flex items-center gap-1.5 border border-outline-variant/30 font-display text-body-sm"
                  >
                    <Server className="w-[18px] h-[18px]" strokeWidth={1.75} />
                    <span>Servidor MCP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAiSettingsOpen(true)}
                    aria-label="Ajustes de IA"
                    title="Ajustes de IA"
                    className="h-9 w-9 rounded-hub-xl bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors flex items-center justify-center border border-outline-variant/30"
                  >
                    <Settings className="w-[18px] h-[18px]" strokeWidth={1.75} />
                  </button>
                  <button
                    type="button"
                    onClick={handleNewConnection}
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
                    onClick={handleNewConnection}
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
                      isLoadingSchema={isLoadingSchema && connectingId === connection.id}
                      onOpen={handleOpenConnection}
                      onEdit={handleEditConnection}
                      onDelete={handleDeleteConnection}
                    />
                  ))}
                </div>
              )}


            </div>
          </div>
        </div>
      </main>

      <NewConnectionDialog
        key={editingConnection?.id ?? 'new-connection'}
        isOpen={isDialogOpen}
        connection={editingConnection}
        onClose={handleCloseDialog}
        onSave={handleSaveConnection}
      />

      <AiSettingsDialog isOpen={isAiSettingsOpen} onClose={() => setIsAiSettingsOpen(false)} />

      <span
        className="fixed bottom-2 right-3 z-[90] select-none pointer-events-none font-mono text-[11px] leading-none text-outline/70"
        id="app-version"
        title="Versión de AliceQL instalada"
      >
        v{__APP_VERSION__}
      </span>
    </div>
  );
}
