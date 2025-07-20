import { useState } from 'react';
import { useElectron } from './use-electron';
import { encryptConnections, decryptConnections, type EncryptedData, type ExportData } from '@/lib/encryption';
import type { Connection } from '@/lib/types';

export function useConnectionBackup() {
  const { isElectron, electronAPI } = useElectron();
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  /**
   * Exporta las conexiones a un archivo encriptado
   */
  const exportConnections = async (connections: Connection[], password: string): Promise<boolean> => {
    setIsExporting(true);
    
    try {
      // Encriptar las conexiones
      const encryptedData = encryptConnections(connections, password);
      
      // Crear el contenido del archivo
      const fileContent = JSON.stringify(encryptedData, null, 2);
      
      if (isElectron && electronAPI) {
        // Usar diálogo nativo de Electron
        const result = await electronAPI.showSaveDialog({
          defaultPath: `sql-administrator-backup-${new Date().toISOString().split('T')[0]}.sqlbak`,
          filters: [
            { name: 'SQL Administrator Backup', extensions: ['sqlbak'] },
            { name: 'JSON Files', extensions: ['json'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        });

        if (!result.canceled && result.filePath) {
          // En Electron, necesitaríamos usar fs para escribir el archivo
          // Por ahora, usamos el método de descarga web como fallback
          downloadFile(fileContent, `sql-administrator-backup-${new Date().toISOString().split('T')[0]}.sqlbak`);
          return true;
        }
        return false;
      } else {
        // Usar descarga web
        downloadFile(fileContent, `sql-administrator-backup-${new Date().toISOString().split('T')[0]}.sqlbak`);
        return true;
      }
    } catch (error) {
      console.error('Error exporting connections:', error);
      throw error;
    } finally {
      setIsExporting(false);
    }
  };

  // Estado para almacenar el contenido del archivo seleccionado
  const [selectedFileContent, setSelectedFileContent] = useState<string>('');

  /**
   * Importa conexiones desde un archivo encriptado usando el contenido ya cargado
   */
  const importConnections = async (password: string): Promise<ExportData | null> => {
    setIsImporting(true);
    
    try {
      if (!selectedFileContent) {
        throw new Error('No hay archivo seleccionado');
      }

      // Parsear el archivo encriptado
      const encryptedData: EncryptedData = JSON.parse(selectedFileContent);
      
      // Desencriptar las conexiones
      const exportData = decryptConnections(encryptedData, password);
      
      return exportData;
    } catch (error) {
      console.error('Error importing connections:', error);
      throw error;
    } finally {
      setIsImporting(false);
    }
  };

  /**
   * Selecciona y carga un archivo de backup
   */
  const selectBackupFile = async (): Promise<string> => {
    try {
      let fileContent: string;

      if (isElectron && electronAPI) {
        // Usar diálogo nativo de Electron
        const result = await electronAPI.showOpenDialog({
          properties: ['openFile'],
          filters: [
            { name: 'SQL Administrator Backup', extensions: ['sqlbak'] },
            { name: 'JSON Files', extensions: ['json'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        });

        if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
          return '';
        }

        // En Electron, necesitaríamos usar fs para leer el archivo
        // Por ahora, usamos el método de carga web como fallback
        fileContent = await loadFileWeb();
      } else {
        // Usar carga web
        fileContent = await loadFileWeb();
      }

      // Guardar el contenido del archivo para uso posterior
      setSelectedFileContent(fileContent);
      return fileContent;
    } catch (error) {
      console.error('Error selecting backup file:', error);
      throw error;
    }
  };

  /**
   * Descarga un archivo en el navegador
   */
  const downloadFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  /**
   * Carga un archivo desde el navegador
   */
  const loadFileWeb = (): Promise<string> => {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.sqlbak,.json';
      
      input.onchange = (event) => {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (!file) {
          resolve('');
          return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
          const content = e.target?.result as string;
          resolve(content || '');
        };
        reader.onerror = () => {
          reject(new Error('Error al leer el archivo'));
        };
        reader.readAsText(file);
      };

      input.oncancel = () => {
        resolve('');
      };

      document.body.appendChild(input);
      input.click();
      document.body.removeChild(input);
    });
  };

  /**
   * Valida un archivo de backup antes de importar
   */
  const validateBackupFile = async (fileContent: string): Promise<{
    isValid: boolean;
    metadata?: ExportData['metadata'];
    error?: string;
  }> => {
    try {
      const encryptedData: EncryptedData = JSON.parse(fileContent);
      
      // Validar estructura básica
      if (!encryptedData.data || !encryptedData.version) {
        return {
          isValid: false,
          error: 'Formato de archivo inválido'
        };
      }

      // Por ahora no podemos validar el contenido sin la contraseña
      return {
        isValid: true,
        metadata: {
          exportDate: new Date(encryptedData.timestamp).toISOString(),
          appVersion: encryptedData.version,
          totalConnections: 0 // No podemos saber sin desencriptar
        }
      };
    } catch (error) {
      return {
        isValid: false,
        error: 'El archivo no es un backup válido de SQL Administrator'
      };
    }
  };

  return {
    exportConnections,
    importConnections,
    selectBackupFile,
    validateBackupFile,
    isExporting,
    isImporting,
    selectedFileContent,
    setSelectedFileContent
  };
}