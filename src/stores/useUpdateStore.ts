import { create } from 'zustand';
import {
  updaterService,
  type UpdateInfo,
  type UpdateProgress,
} from '../services/platform/updaterService';

export type UpdateStatus =
  | 'idle'
  | 'checking'
  | 'available'
  | 'downloading'
  | 'installing'
  | 'installed'
  | 'up-to-date'
  | 'error';

interface UpdateState {
  /** Estado general del ciclo de actualización. */
  status: UpdateStatus;
  /** Actualización disponible (`null` si no la hay). */
  update: UpdateInfo | null;
  /** Avance de la descarga en curso. */
  progress: UpdateProgress | null;
  /** Mensaje de error en español, si lo hay. */
  error: string | null;
  /** Si el diálogo de actualización está abierto. */
  dialogOpen: boolean;

  /**
   * Comprueba si hay versión nueva. En modo silencioso (al iniciar) falla en
   * silencio y solo cambia el estado si hay actualización; en modo manual
   * muestra también «estás en la última versión» o el error.
   */
  check: (options?: { silent?: boolean }) => Promise<void>;
  openDialog: () => void;
  closeDialog: () => void;
  /** Descarga, verifica la firma e instala la actualización. */
  download: () => Promise<void>;
  /** Reinicia la app tras haber instalado. */
  restart: () => Promise<void>;
  /** Descarta el aviso sin instalar («Más tarde»). */
  dismiss: () => void;
}

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  return 'No se pudo consultar la actualización. Revisa tu conexión e inténtalo de nuevo.';
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  status: 'idle',
  update: null,
  progress: null,
  error: null,
  dialogOpen: false,

  check: async (options) => {
    const silent = options?.silent ?? false;
    const { status } = get();
    if (status === 'checking' || status === 'downloading' || status === 'installing') {
      return;
    }

    // En revisión manual el diálogo se abre ya con el estado «Buscando…».
    if (!silent) set({ status: 'checking', error: null, dialogOpen: true });

    try {
      const update = await updaterService.checkForUpdate();
      if (update) {
        // En revisión manual se abre el diálogo; en silencioso solo aparece el icono.
        set({
          status: 'available',
          update,
          error: null,
          dialogOpen: silent ? get().dialogOpen : true,
        });
      } else if (!silent) {
        set({ status: 'up-to-date', update: null, error: null, dialogOpen: true });
      }
    } catch (error) {
      if (!silent) {
        set({ status: 'error', error: errorMessage(error), dialogOpen: true });
      }
      // En modo silencioso (arranque) no se muestra nada: la app abre normal.
    }
  },

  openDialog: () => set({ dialogOpen: true }),
  closeDialog: () => set({ dialogOpen: false }),

  download: async () => {
    const { update, status } = get();
    if (!update || status === 'downloading' || status === 'installing') return;

    set({ status: 'downloading', progress: null, error: null });
    try {
      await updaterService.downloadAndInstall(update, (progress) => {
        set({
          status: progress.phase === 'installing' ? 'installing' : 'downloading',
          progress,
        });
      });
      set({ status: 'installed', progress: null });
    } catch (error) {
      set({
        status: 'error',
        progress: null,
        error:
          error instanceof Error && error.message
            ? error.message
            : 'No se pudo descargar o instalar la actualización. Tu versión actual se conserva.',
      });
    }
  },

  restart: async () => {
    try {
      await updaterService.restartApp();
    } catch (error) {
      set({ status: 'error', error: errorMessage(error) });
    }
  },

  dismiss: () => set({ dialogOpen: false }),
}));
