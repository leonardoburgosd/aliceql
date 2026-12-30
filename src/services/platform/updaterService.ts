import { check, type Update, type DownloadEvent } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';

/**
 * Información simplificada de una actualización disponible. El objeto `raw`
 * conserva el tipo del plugin para `downloadAndInstall`.
 */
export interface UpdateInfo {
  version: string;
  notes: string | null;
  pubDate: string | null;
  raw: Update;
}

export interface UpdateProgress {
  phase: 'downloading' | 'installing' | 'done';
  downloaded: number;
  total: number | null;
}

/**
 * Único lugar que importa los plugins de actualización de Tauri. Ningún
 * componente importa `@tauri-apps/plugin-updater` directamente, siguiendo la
 * misma regla que el resto de servicios de plataforma.
 *
 * Fuente: `releases/latest/download/latest.json` (ver spec 004).
 */
export const updaterService = {
  /** Devuelve la actualización disponible o `null` si no hay ninguna. */
  async checkForUpdate(): Promise<UpdateInfo | null> {
    const update = await check();
    if (!update) return null;
    return {
      version: update.version,
      notes: update.body ?? null,
      pubDate: update.date ?? null,
      raw: update,
    };
  },

  /**
   * Descarga el paquete, verifica la firma Ed25519 e instala los archivos
   * nuevos. `onProgress` recibe el avance real por bytes de la descarga.
   */
  async downloadAndInstall(
    update: UpdateInfo,
    onProgress: (progress: UpdateProgress) => void
  ): Promise<void> {
    let downloaded = 0;
    let total: number | null = null;

    const onEvent = (event: DownloadEvent) => {
      if (event.event === 'Started') {
        total = event.data.contentLength ?? null;
        downloaded = 0;
        onProgress({ phase: 'downloading', downloaded, total });
      } else if (event.event === 'Progress') {
        downloaded += event.data.chunkLength;
        onProgress({ phase: 'downloading', downloaded, total });
      } else {
        onProgress({ phase: 'installing', downloaded, total });
      }
    };

    await update.raw.downloadAndInstall(onEvent);
    onProgress({ phase: 'done', downloaded, total });
  },

  /** Reinicia la app para aplicar la versión ya instalada. */
  async restartApp(): Promise<void> {
    await relaunch();
  },
};

function formatDecimal(value: number, digits: number): string {
  return value.toFixed(digits).replace('.', ',');
}

/** Formatea bytes como «4,2 MB de 15,3 MB» (coma decimal en español). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${formatDecimal(kb, 1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${formatDecimal(mb, 1)} MB`;
  return `${formatDecimal(mb / 1024, 2)} GB`;
}
