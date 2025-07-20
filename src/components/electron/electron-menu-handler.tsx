'use client';

import { useEffect } from 'react';
import { useElectron } from '@/hooks/use-electron';
import { useRouter } from 'next/navigation';

interface ElectronMenuHandlerProps {
  onNewConnection?: () => void;
  onOpenFile?: (filePath: string) => void;
  onSaveFile?: () => void;
}

export function ElectronMenuHandler({ 
  onNewConnection, 
  onOpenFile, 
  onSaveFile 
}: ElectronMenuHandlerProps) {
  const { isElectron, electronAPI } = useElectron();
  const router = useRouter();

  useEffect(() => {
    if (!isElectron || !electronAPI) return;

    // Configurar listeners para eventos del menú
    const handleMenuAction = (event: any, data: any) => {
      switch (event) {
        case 'menu-new-connection':
          if (onNewConnection) {
            onNewConnection();
          } else {
            router.push('/');
          }
          break;
          
        case 'menu-open-file':
          if (onOpenFile && data) {
            onOpenFile(data);
          }
          break;
          
        case 'menu-save-file':
          if (onSaveFile) {
            onSaveFile();
          }
          break;
      }
    };

    electronAPI.onMenuAction(handleMenuAction);

    // Cleanup
    return () => {
      electronAPI.removeAllListeners('menu-new-connection');
      electronAPI.removeAllListeners('menu-open-file');
      electronAPI.removeAllListeners('menu-save-file');
    };
  }, [isElectron, electronAPI, onNewConnection, onOpenFile, onSaveFile, router]);

  return null; // Este componente no renderiza nada
}