import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  FolderOpen,
  Loader2,
  RefreshCw,
  Save,
} from 'lucide-react';
import { cn } from '../../utils/cn';
import { fileService } from '../../services/platform/fileService';
import { useUpdateStore } from '../../stores/useUpdateStore';
import {
  useWorkspaceStore,
  type WorkspaceTab,
} from '../../features/workspace/stores/useWorkspaceStore';

interface Feedback {
  readonly type: 'success' | 'error';
  readonly message: string;
}

function fileNameFromPath(path: string): string {
  return path.split(/[\\/]/).pop() || 'consulta.sql';
}

function defaultSqlFileName(tab: WorkspaceTab): string {
  if (tab.filePath) {
    return tab.filePath;
  }

  const base = (tab.title || 'consulta').replace(/\.sql$/i, '').trim();
  const safe = base.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_') || 'consulta';
  return `${safe}.sql`;
}

function toMessage(err: unknown): string {
  if (typeof err === 'string') {
    return err;
  }

  if (err instanceof Error) {
    return err.message;
  }

  return 'Error inesperado al acceder al archivo.';
}

export function FileMenu() {
  const tabs = useWorkspaceStore((state) => state.tabs);
  const activeTabId = useWorkspaceStore((state) => state.activeTabId);
  const openSqlFileTab = useWorkspaceStore((state) => state.openSqlFileTab);
  const updateTabFilePath = useWorkspaceStore((state) => state.updateTabFilePath);

  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const saveHandlerRef = useRef<() => void>(() => {});

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;
  const canSave = activeTab?.kind === 'query';

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!feedback) {
      return;
    }

    const timer = window.setTimeout(() => setFeedback(null), 4500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const handleOpen = async () => {
    setIsOpen(false);

    if (isBusy) {
      return;
    }

    setIsBusy(true);

    try {
      const file = await fileService.openSqlFile();

      if (!file) {
        return;
      }

      openSqlFileTab(file.path, file.name, file.content);
      setFeedback({ type: 'success', message: `Archivo abierto: ${file.name}` });
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: toMessage(err) });
    } finally {
      setIsBusy(false);
    }
  };

  const handleSave = async () => {
    setIsOpen(false);

    if (!activeTab || activeTab.kind !== 'query' || isBusy) {
      return;
    }

    setIsBusy(true);

    try {
      const content = activeTab.query ?? '';

      // Si el archivo ya existe, se guarda directamente en esa ruta.
      const savedPath = activeTab.filePath
        ? await fileService.writeSqlFile(activeTab.filePath, content)
        : await fileService.saveSqlFile(defaultSqlFileName(activeTab), content);

      if (!savedPath) {
        return;
      }

      const savedName = fileNameFromPath(savedPath);

      if (activeTab.filePath !== savedPath || activeTab.title !== savedName) {
        updateTabFilePath(activeTab.id, savedPath, savedName);
      }

      setFeedback({ type: 'success', message: `Archivo guardado: ${savedName}` });
    } catch (err: unknown) {
      setFeedback({ type: 'error', message: toMessage(err) });
    } finally {
      setIsBusy(false);
    }
  };

  // Mantiene una referencia al guardado más reciente para el atajo Ctrl+S.
  useEffect(() => {
    saveHandlerRef.current = () => {
      void handleSave();
    };
  });

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const isSaveShortcut =
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === 's';

      if (!isSaveShortcut) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (!event.repeat) {
        saveHandlerRef.current();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, []);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        id="btn-file-menu"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        title="Menú Archivo"
        onClick={() => setIsOpen((current) => !current)}
        className={cn(
          'h-6 px-2 rounded text-[11px] font-medium flex items-center gap-1 transition-colors',
          isOpen
            ? 'bg-surface-container-high text-on-surface'
            : 'text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high'
        )}
      >
        {isBusy ? (
          <Loader2 className="w-3 h-3 animate-spin" strokeWidth={2} />
        ) : (
          <span>Archivo</span>
        )}
        <ChevronDown
          className={cn('w-3 h-3 transition-transform duration-150', isOpen && 'rotate-180')}
          strokeWidth={2}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Archivo"
          className="absolute left-0 top-full mt-1 z-[120] min-w-[220px] bg-surface-container-high border border-outline-variant/40 rounded-lg shadow-2xl py-1 text-[12px] text-on-surface"
        >
          <button
            type="button"
            role="menuitem"
            id="btn-open-sql-file"
            onClick={() => void handleOpen()}
            disabled={isBusy}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-surface-bright text-left transition-colors disabled:opacity-50"
          >
            <FolderOpen className="w-[14px] h-[14px] text-primary" strokeWidth={1.75} />
            <span>Abrir archivo</span>
            <span className="ml-auto text-[10px] font-mono text-outline">.sql</span>
          </button>

          <button
            type="button"
            role="menuitem"
            id="btn-save-sql-file"
            aria-keyshortcuts="Control+S"
            onClick={() => void handleSave()}
            disabled={!canSave || isBusy}
            title={
              canSave
                ? 'Guardar la consulta actual como archivo .sql'
                : 'Abre o activa una pestaña de consulta para poder guardarla'
            }
            className={cn(
              'w-full flex items-center gap-2 px-2.5 py-1.5 text-left transition-colors',
              canSave && !isBusy
                ? 'hover:bg-surface-bright'
                : 'opacity-40 cursor-not-allowed'
            )}
          >
            <Save className="w-[14px] h-[14px] text-secondary" strokeWidth={1.75} />
            <span>Guardar archivo</span>
            <span className="ml-auto flex items-center gap-1.5">
              <span className="text-[10px] font-mono text-outline">.sql</span>
              <kbd className="px-1 py-0.5 rounded border border-outline-variant/40 bg-surface-container text-[9px] font-mono text-outline leading-none">
                Ctrl+S
              </kbd>
            </span>
          </button>

          <div className="my-1 border-t border-outline-variant/30" role="separator" />

          <button
            type="button"
            role="menuitem"
            id="btn-check-updates"
            onClick={() => {
              setIsOpen(false);
              void useUpdateStore.getState().check({ silent: false });
            }}
            title="Buscar actualizaciones en GitHub Releases"
            className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-surface-bright text-left transition-colors"
          >
            <RefreshCw className="w-[14px] h-[14px] text-primary" strokeWidth={1.75} />
            <span>Buscar actualizaciones</span>
          </button>
        </div>
      )}

      {feedback &&
        createPortal(
          <div
            role="status"
            className={cn(
              'fixed bottom-10 right-4 z-[130] max-w-sm flex items-start gap-2 px-3 py-2 rounded-lg bg-surface-container-high border text-[12px] shadow-2xl',
              feedback.type === 'error'
                ? 'border-error/40 text-error'
                : 'border-primary/40 text-on-surface'
            )}
          >
            {feedback.type === 'error' ? (
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" strokeWidth={1.75} />
            ) : (
              <CheckCircle2
                className="w-4 h-4 mt-0.5 shrink-0 text-primary"
                strokeWidth={1.75}
              />
            )}
            <span className="break-words">{feedback.message}</span>
          </div>,
          document.body
        )}
    </div>
  );
}
