import { useEffect } from 'react';
import { ConnectionHubView, useConnectionStore } from '../features/connection';
import { useAppStore } from '../stores/useAppStore';
import { WorkspaceShell } from './layouts/WorkspaceShell';

export function App() {
  const screen = useAppStore((state) => state.screen);
  const initializeConnections = useConnectionStore((state) => state.initializeConnections);

  useEffect(() => {
    initializeConnections();
  }, [initializeConnections]);

  return screen === 'connections' ? <ConnectionHubView /> : <WorkspaceShell />;
}

export default App;
