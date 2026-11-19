import type { Event } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { WebviewWindow } from '@tauri-apps/api/webviewWindow';

async function runWindowAction(action: () => Promise<unknown>): Promise<void> {
  try {
    await action();
  } catch {
    // Fuera de Tauri (por ejemplo en el navegador) no hay ventana nativa.
  }
}

export const windowService = {
  maximize: () => runWindowAction(() => getCurrentWindow().maximize()),
  restore: () => runWindowAction(() => getCurrentWindow().unmaximize()),
};

export interface ErdWindowOptions {
  tables: string[];
  title?: string;
}

/**
 * Abre el diagrama ERD en una ventana nativa independiente. La ventana carga la
 * misma aplicación (mismo origen), por lo que comparte la sesión de conexión
 * guardada y puede refrescar el esquema con la conexión activa.
 */
export async function openErdInNewWindow({ tables, title = 'Diagrama ERD' }: ErdWindowOptions): Promise<void> {
  const params = new URLSearchParams();
  params.set('window', 'erd');

  if (tables.length > 0) {
    params.set('tables', tables.join(','));
  }

  const webview = new WebviewWindow(`erd-${Date.now()}`, {
    url: `index.html?${params.toString()}`,
    title: `AliceQL · ${title}`,
    width: 1180,
    height: 820,
    minWidth: 640,
    minHeight: 480,
  });

  await new Promise<void>((resolve, reject) => {
    void webview.once('tauri://created', () => resolve());
    void webview.once<Event<unknown>>('tauri://error', (event) => {
      const payload = event.payload;
      reject(new Error(typeof payload === 'string' ? payload : 'No se pudo abrir la ventana del diagrama.'));
    });
  });
}
