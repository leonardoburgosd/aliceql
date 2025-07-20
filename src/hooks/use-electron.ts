import { useState, useEffect } from 'react';

interface ElectronAPI {
  getAppVersion: () => Promise<string>;
  showSaveDialog: (options: any) => Promise<any>;
  showOpenDialog: (options: any) => Promise<any>;
  store: {
    get: (key: string) => Promise<any>;
    set: (key: string, value: any) => Promise<void>;
    delete: (key: string) => Promise<void>;
  };
  onMenuAction: (callback: (event: any, data: any) => void) => void;
  removeAllListeners: (channel: string) => void;
  platform: string;
  isElectron: boolean;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export function useElectron() {
  const [isElectron, setIsElectron] = useState(false);
  const [electronAPI, setElectronAPI] = useState<ElectronAPI | null>(null);

  useEffect(() => {
    // Verificar si estamos en Electron
    const checkElectron = () => {
      if (typeof window !== 'undefined' && window.electronAPI) {
        setIsElectron(true);
        setElectronAPI(window.electronAPI);
      } else {
        setIsElectron(false);
        setElectronAPI(null);
      }
    };

    checkElectron();

    // Verificar nuevamente después de un pequeño delay por si acaso
    const timeout = setTimeout(checkElectron, 100);

    return () => clearTimeout(timeout);
  }, []);

  return {
    isElectron,
    electronAPI,
    // Funciones de conveniencia
    saveFile: async (content: string, filename: string = 'query.sql') => {
      if (!electronAPI) return null;
      
      const result = await electronAPI.showSaveDialog({
        defaultPath: filename,
        filters: [
          { name: 'SQL Files', extensions: ['sql'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });

      return result;
    },
    
    openFile: async () => {
      if (!electronAPI) return null;
      
      const result = await electronAPI.showOpenDialog({
        properties: ['openFile'],
        filters: [
          { name: 'SQL Files', extensions: ['sql'] },
          { name: 'All Files', extensions: ['*'] }
        ]
      });

      return result;
    },

    getVersion: async () => {
      if (!electronAPI) return 'Web Version';
      return await electronAPI.getAppVersion();
    },

    // Almacenamiento persistente
    store: {
      get: async (key: string) => {
        if (!electronAPI) return localStorage.getItem(key);
        return await electronAPI.store.get(key);
      },
      
      set: async (key: string, value: any) => {
        if (!electronAPI) {
          localStorage.setItem(key, JSON.stringify(value));
          return;
        }
        await electronAPI.store.set(key, value);
      },
      
      delete: async (key: string) => {
        if (!electronAPI) {
          localStorage.removeItem(key);
          return;
        }
        await electronAPI.store.delete(key);
      }
    }
  };
}