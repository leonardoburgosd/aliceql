import { useCallback } from 'react';
import { useLocalStorage } from './use-local-storage';
import type { Connection } from '@/lib/types';

interface UseConnectionsReturn {
  connections: Connection[];
  activeConnectionId: string | null;
  activeConnection: Connection | null;
  addConnection: (connection: Connection) => void;
  updateConnection: (id: string, updates: Partial<Connection>) => void;
  removeConnection: (id: string) => void;
  setActiveConnection: (id: string | null) => void;
  updateOllamaConfig: (connectionId: string, config: Partial<Connection['ollamaConfig']>) => void;
  enableOllamaForConnection: (connectionId: string, enabled: boolean) => void;
}

export function useConnections(): UseConnectionsReturn {
  const [connections, setConnections] = useLocalStorage<Connection[]>('connections', []);
  const [activeConnectionId, setActiveConnectionId] = useLocalStorage<string | null>('activeConnectionId', null);

  const activeConnection = activeConnectionId 
    ? connections.find(c => c.id === activeConnectionId) || null
    : null;

  const addConnection = useCallback((connection: Connection) => {
    setConnections(prev => [...prev, connection]);
  }, [setConnections]);

  const updateConnection = useCallback((id: string, updates: Partial<Connection>) => {
    setConnections(prev => 
      prev.map(conn => 
        conn.id === id 
          ? { ...conn, ...updates }
          : conn
      )
    );
  }, [setConnections]);

  const removeConnection = useCallback((id: string) => {
    setConnections(prev => prev.filter(conn => conn.id !== id));
    
    // Si se elimina la conexión activa, limpiar la selección
    if (activeConnectionId === id) {
      setActiveConnectionId(null);
    }
  }, [setConnections, activeConnectionId, setActiveConnectionId]);

  const setActiveConnection = useCallback((id: string | null) => {
    setActiveConnectionId(id);
  }, [setActiveConnectionId]);

  const updateOllamaConfig = useCallback((
    connectionId: string, 
    config: Partial<Connection['ollamaConfig']>
  ) => {
    setConnections(prev => 
      prev.map(conn => 
        conn.id === connectionId 
          ? { 
              ...conn, 
              ollamaConfig: { 
                ...conn.ollamaConfig, 
                ...config 
              } 
            }
          : conn
      )
    );
  }, [setConnections]);

  const enableOllamaForConnection = useCallback((connectionId: string, enabled: boolean) => {
    setConnections(prev => 
      prev.map(conn => 
        conn.id === connectionId 
          ? { 
              ...conn, 
              ollamaEnabled: enabled,
              ollamaConfig: enabled 
                ? { 
                    enableAI: true, 
                    lastSchemaUpdate: new Date(),
                    ...conn.ollamaConfig 
                  }
                : undefined
            }
          : conn
      )
    );
  }, [setConnections]);

  return {
    connections,
    activeConnectionId,
    activeConnection,
    addConnection,
    updateConnection,
    removeConnection,
    setActiveConnection,
    updateOllamaConfig,
    enableOllamaForConnection
  };
}