import { invoke } from '@tauri-apps/api/core';
import { open, save } from '@tauri-apps/plugin-dialog';

export interface SqlFile {
  path: string;
  name: string;
  content: string;
}

const SQL_FILTER = { name: 'Consultas SQL', extensions: ['sql'] };

function toMessage(err: unknown): string {
  if (typeof err === 'string') {
    return err;
  }

  if (err instanceof Error) {
    return err.message;
  }

  return 'Error inesperado al acceder al archivo.';
}

export const fileService = {
  /**
   * Abre el diálogo nativo limitado a archivos .sql y devuelve su contenido.
   */
  async openSqlFile(): Promise<SqlFile | null> {
    try {
      const selected = await open({
        multiple: false,
        directory: false,
        filters: [SQL_FILTER],
      });

      if (typeof selected !== 'string') {
        return null;
      }

      return await invoke<SqlFile>('read_sql_file', { path: selected });
    } catch (err: unknown) {
      throw new Error(toMessage(err));
    }
  },

  /**
   * Abre el diálogo nativo de guardado forzando la extensión .sql.
   */
  async saveSqlFile(defaultPath: string, content: string): Promise<string | null> {
    try {
      const target = await save({
        defaultPath,
        filters: [SQL_FILTER],
      });

      if (typeof target !== 'string') {
        return null;
      }

      return await fileService.writeSqlFile(target, content);
    } catch (err: unknown) {
      throw new Error(toMessage(err));
    }
  },

  /**
   * Guarda el contenido en una ruta conocida, garantizando la extensión .sql.
   */
  async writeSqlFile(path: string, content: string): Promise<string> {
    try {
      return await invoke<string>('write_sql_file', { path, content });
    } catch (err: unknown) {
      throw new Error(toMessage(err));
    }
  },
};
