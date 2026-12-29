import { useEffect } from 'react';
import { ConnectionHubView, useConnectionStore } from '../features/connection';
import { McpSettingsDialog, useMcpStore } from '../features/mcp';
import { mcpService } from '../services/platform/mcpService';
import { useAppStore } from '../stores/useAppStore';
import { UpdateDialog } from '../components/layout/UpdateDialog';
import { useAppUpdater } from './hooks/useAppUpdater';
import { WorkspaceShell } from './layouts/WorkspaceShell';

export function App() {
  const screen = useAppStore((state) => state.screen);
  const initializeConnections = useConnectionStore((state) => state.initializeConnections);

  useAppUpdater();

  useEffect(() => {
    initializeConnections();
    void useMcpStore.getState().bootstrap();
  }, [initializeConnections]);

  // Mantiene las conexiones del servidor MCP sincronizadas con las de la app.
  useEffect(() => {
    return useConnectionStore.subscribe((state, previous) => {
      if (state.connections === previous.connections) {
        return;
      }
      if (!useMcpStore.getState().status?.running) {
        return;
      }
      void mcpService
        .syncConnections(state.connections)
        .then((status) => useMcpStore.setState({ status }))
        .catch(() => undefined);
    });
  }, []);

  return (
    <>
      {screen === 'connections' ? <ConnectionHubView /> : <WorkspaceShell />}
      <McpSettingsDialog />
      <UpdateDialog />
    </>
  );
}

export default App;
