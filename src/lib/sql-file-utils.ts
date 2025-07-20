import FileSaver from 'file-saver';
import { useElectron } from '@/hooks/use-electron';

/**
 * Utilidades para manejar archivos SQL
 */

/**
 * Guarda una consulta SQL en un archivo .sql
 */
export function saveQueryToFile(query: string, filename?: string): void {
  if (!query.trim()) return;
  
  // Generar nombre de archivo si no se proporciona
  const actualFilename = filename || generateSqlFilename(query);
  
  // Crear blob y guardar
  const blob = new Blob([query], { type: 'text/plain;charset=utf-8' });
  FileSaver.saveAs(blob, `${actualFilename}.sql`);
}

/**
 * Genera un nombre de archivo basado en la consulta SQL
 */
export function generateSqlFilename(query: string): string {
  // Extraer las primeras palabras de la consulta
  const words = query.trim().split(/\s+/).slice(0, 3).join('_');
  
  // Limpiar y limitar longitud
  const cleanName = words
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/_{2,}/g, '_')
    .substring(0, 30);
  
  // Añadir timestamp
  const now = new Date();
  const timestamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}_${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
  
  return `query_${cleanName}_${timestamp}`;
}

/**
 * Hook para manejar archivos SQL con soporte para Electron
 */
export function useSqlFileHandler() {
  const { isElectron, electronAPI } = useElectron();
  
  /**
   * Guarda una consulta SQL en un archivo
   */
  const saveQuery = async (query: string, suggestedName?: string): Promise<boolean> => {
    if (!query.trim()) return false;
    
    const filename = suggestedName || generateSqlFilename(query);
    
    if (isElectron && electronAPI) {
      // Usar diálogo nativo de Electron
      try {
        const result = await electronAPI.showSaveDialog({
          defaultPath: `${filename}.sql`,
          filters: [
            { name: 'SQL Files', extensions: ['sql'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        });

        if (result.canceled || !result.filePath) {
          return false;
        }
        
        // En Electron, necesitaríamos usar fs para escribir el archivo
        // Por ahora, usamos el método de descarga web como fallback
        saveQueryToFile(query, filename);
        return true;
      } catch (error) {
        console.error('Error saving SQL file:', error);
        // Fallback a método web
        saveQueryToFile(query, filename);
        return true;
      }
    } else {
      // Usar método web
      saveQueryToFile(query, filename);
      return true;
    }
  };
  
  /**
   * Carga una consulta SQL desde un archivo
   */
  const loadQuery = async (): Promise<string> => {
    if (isElectron && electronAPI) {
      // Usar diálogo nativo de Electron
      try {
        const result = await electronAPI.showOpenDialog({
          properties: ['openFile'],
          filters: [
            { name: 'SQL Files', extensions: ['sql'] },
            { name: 'All Files', extensions: ['*'] }
          ]
        });

        if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
          return '';
        }
        
        // En Electron, necesitaríamos usar fs para leer el archivo
        // Por ahora, usamos el método de carga web como fallback
        return await loadFileWeb();
      } catch (error) {
        console.error('Error loading SQL file:', error);
        return '';
      }
    } else {
      // Usar método web
      return await loadFileWeb();
    }
  };
  
  /**
   * Carga un archivo desde el navegador
   */
  const loadFileWeb = (): Promise<string> => {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.sql,.txt';
      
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
  
  return {
    saveQuery,
    loadQuery
  };
}