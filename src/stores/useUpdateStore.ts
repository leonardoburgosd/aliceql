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

export type UpdateErrorContext = 'check' | 'download' | 'restart';

interface UpdateState {
  /** Estado general del ciclo de actualización. */
  status: UpdateStatus;
  /** Actualización disponible (`null` si no la hay). */
  update: UpdateInfo | null;
  /** Avance de la descarga en curso. */
  progress: UpdateProgress | null;
  /** Mensaje de error en español, si lo hay. */
  error: string | null;
  /** Operación que produjo el error actual. */
  errorContext: UpdateErrorContext | null;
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

function rawErrorMessage(error: unknown): string {
  if (typeof error === 'string') return error;
  if (error instanceof Error) return error.message;
  return '';
}

function friendlyErrorMessage(error: unknown, context: UpdateErrorContext): string {
  const raw = rawErrorMessage(error).toLowerCase();

  if (
    raw.includes('signature') ||
    raw.includes('minisign') ||
    (raw.includes('verif') && raw.includes('updater'))
  ) {
    return 'La firma de la actualización no es válida. No se instaló nada y tu versión actual se conserva.';
  }

  if (
    raw.includes('404') ||
    raw.includes('not found') ||
    raw.includes('no release') ||
    raw.includes('release json') ||
    raw.includes('latest.json')
  ) {
    return 'No hay ninguna versión publicada en GitHub todavía.';
  }

  if (
    raw.includes('network') ||
    raw.includes('connect') ||
    raw.includes('dns') ||
    raw.includes('timeout') ||
    raw.includes('timed out') ||
    raw.includes('offline') ||
    raw.includes('request') ||
    raw.includes('fetch') ||
    raw.includes('http')
  ) {
    return 'No se pudo conectar con GitHub. Revisa tu conexión e inténtalo de nuevo.';
  }

  if (context === 'download') {
    return 'No se pudo descargar o instalar la actualización. Tu versión actual se conserva.';
  }
  if (context === 'restart') {
    return 'No se pudo reiniciar la aplicación. Ciérrala y ábrela de nuevo para aplicar la actualización.';
  }
  return 'No se pudo consultar la actualización. Revisa tu conexión e inténtalo de nuevo.';
}

export const useUpdateStore = create<UpdateState>((set, get) => ({
  status: 'idle',
  update: null,
  progress: null,
  error: null,
  errorContext: null,
  dialogOpen: false,

  check: async (options) => {
    const silent = options?.silent ?? false;
    const { status } = get();
    if (status === 'checking' || status === 'downloading' || status === 'installing') {
      return;
    }

    // En revisión manual el diálogo se abre ya con el estado «Buscando…».
    if (!silent) {
      set({ status: 'checking', error: null, errorContext: null, dialogOpen: true });
    }

    try {
      const update = await updaterService.checkForUpdate();
      if (update) {
        // En revisión manual se abre el diálogo; en silencioso solo aparece el icono.
        set({
          status: 'available',
          update,
          error: null,
          errorContext: null,
          dialogOpen: silent ? get().dialogOpen : true,
        });
      } else if (!silent) {
        set({
          status: 'up-to-date',
          update: null,
          error: null,
          errorContext: null,
          dialogOpen: true,
        });
      }
    } catch (error) {
      if (!silent) {
        set({
          status: 'error',
          error: friendlyErrorMessage(error, 'check'),
          errorContext: 'check',
          dialogOpen: true,
        });
      }
      // En modo silencioso (arranque) no se muestra nada: la app abre normal.
    }
  },

  openDialog: () => set({ dialogOpen: true }),
  closeDialog: () => set({ dialogOpen: false }),

  download: async () => {
    const { update, status } = get();
    if (!update || status === 'downloading' || status === 'installing') return;

    set({ status: 'downloading', progress: null, error: null, errorContext: null });
    try {
      await updaterService.downloadAndInstall(update, (progress) => {
        set({
          status: progress.phase === 'installing' ? 'installing' : 'downloading',
          progress,
        });
      });
      set({ status: 'installed', progress: null, error: null, errorContext: null });
    } catch (error) {
      set({
        status: 'error',
        progress: null,
        error: friendlyErrorMessage(error, 'download'),
        errorContext: 'download',
      });
    }
  },

  restart: async () => {
    try {
      await updaterService.restartApp();
    } catch (error) {
      set({
        status: 'error',
        error: friendlyErrorMessage(error, 'restart'),
        errorContext: 'restart',
      });
    }
  },

  dismiss: () => set({ dialogOpen: false }),
}));
