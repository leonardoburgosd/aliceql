import { Download, RefreshCw, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useUpdateStore } from '../../stores/useUpdateStore';
import { formatBytes } from '../../services/platform/updaterService';

const primaryButton =
  'h-9 px-4 rounded-hub-xl bg-primary text-on-primary font-display text-body-sm hover:bg-primary-container transition-colors flex items-center justify-center gap-1.5 font-medium shadow-sm disabled:opacity-50 disabled:cursor-not-allowed';
const secondaryButton =
  'h-9 px-4 rounded-hub-xl border border-outline-variant/40 text-on-surface-variant font-display text-body-sm hover:bg-surface-container-high hover:text-on-surface transition-colors flex items-center justify-center gap-1.5';

/**
 * Diálogo de actualización: versión nueva, notas, progreso de descarga,
 * instalación y reinicio. También informa de «ya estás en la última versión»
 * y de errores de la revisión manual (spec 004).
 */
export function UpdateDialog() {
  const status = useUpdateStore((state) => state.status);
  const update = useUpdateStore((state) => state.update);
  const progress = useUpdateStore((state) => state.progress);
  const error = useUpdateStore((state) => state.error);
  const errorContext = useUpdateStore((state) => state.errorContext);
  const dialogOpen = useUpdateStore((state) => state.dialogOpen);
  const closeDialog = useUpdateStore((state) => state.closeDialog);
  const check = useUpdateStore((state) => state.check);
  const download = useUpdateStore((state) => state.download);
  const restart = useUpdateStore((state) => state.restart);

  const busy = status === 'downloading' || status === 'installing' || status === 'checking';

  const retryAction =
    errorContext === 'download'
      ? () => void download()
      : errorContext === 'restart'
        ? () => void restart()
        : () => void check({ silent: false });

  const errorTitle =
    errorContext === 'download'
      ? 'Error al descargar la actualización'
      : errorContext === 'restart'
        ? 'Error al reiniciar'
        : 'Error al buscar actualizaciones';

  const title =
    status === 'up-to-date'
      ? 'AliceQL está actualizado'
      : status === 'error'
        ? errorTitle
        : status === 'installed'
          ? 'Actualización instalada'
          : 'Actualización disponible';

  const icon =
    status === 'up-to-date' ? (
      <CheckCircle2 className="w-4 h-4 text-primary" strokeWidth={1.75} />
    ) : status === 'error' ? (
      <AlertTriangle className="w-4 h-4 text-error" strokeWidth={1.75} />
    ) : status === 'installed' ? (
      <CheckCircle2 className="w-4 h-4 text-primary" strokeWidth={1.75} />
    ) : busy ? (
      <Loader2 className="w-4 h-4 text-primary animate-spin" strokeWidth={1.75} />
    ) : (
      <Download className="w-4 h-4 text-primary" strokeWidth={1.75} />
    );

  const percent =
    progress && progress.total && progress.total > 0
      ? Math.min(100, Math.round((progress.downloaded / progress.total) * 100))
      : null;

  return (
    <Modal
      isOpen={dialogOpen}
      onClose={busy ? () => undefined : closeDialog}
      title={title}
      icon={icon}
      maxWidth="md"
      footer={
        <>
          {status === 'available' && (
            <>
              <button type="button" className={secondaryButton} onClick={closeDialog}>
                Más tarde
              </button>
              <button type="button" className={primaryButton} onClick={() => void download()}>
                <Download className="w-3.5 h-3.5" strokeWidth={1.75} />
                Actualizar ahora
              </button>
            </>
          )}
          {(status === 'downloading' || status === 'installing') && (
            <button type="button" className={secondaryButton} disabled>
              {status === 'installing' ? 'Instalando…' : 'Descargando…'}
            </button>
          )}
          {status === 'installed' && (
            <>
              <button type="button" className={secondaryButton} onClick={closeDialog}>
                Más tarde
              </button>
              <button type="button" className={primaryButton} onClick={() => void restart()}>
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                Reiniciar ahora
              </button>
            </>
          )}
          {status === 'up-to-date' && (
            <button type="button" className={primaryButton} onClick={closeDialog}>
              Cerrar
            </button>
          )}
          {status === 'error' && (
            <>
              <button type="button" className={secondaryButton} onClick={closeDialog}>
                Cerrar
              </button>
              <button type="button" className={primaryButton} onClick={retryAction}>
                <RefreshCw className="w-3.5 h-3.5" strokeWidth={1.75} />
                Reintentar
              </button>
            </>
          )}
        </>
      }
    >
      {status === 'checking' && (
        <p className="text-on-surface-variant">Buscando actualizaciones…</p>
      )}

      {status === 'available' && update && (
        <div className="space-y-3">
          <p className="text-on-surface text-body-sm">
            Hay una versión nueva de AliceQL:{' '}
            <span className="font-semibold text-primary">v{update.version}</span>
            {update.pubDate && (
              <span className="text-outline"> · publicada el {update.pubDate}</span>
            )}
          </p>
          {update.notes && (
            <div className="rounded-lg bg-surface-container-high border border-outline-variant/30 p-3 text-on-surface-variant whitespace-pre-wrap text-body-sm max-h-48 overflow-y-auto">
              {update.notes}
            </div>
          )}
          <p className="text-outline text-body-sm">
            Se descargará e instalará automáticamente; tus conexiones y ajustes no cambian.
          </p>
        </div>
      )}

      {(status === 'downloading' || status === 'installing') && (
        <div className="space-y-3">
          <p className="text-on-surface text-body-sm">
            {status === 'installing'
              ? 'Instalando los archivos nuevos…'
              : percent !== null
                ? `Descargando… ${formatBytes(progress?.downloaded ?? 0)} de ${formatBytes(
                    progress?.total ?? 0
                  )} (${percent} %)`
                : 'Descargando la actualización…'}
          </p>
          <div className="h-2 w-full rounded-full bg-surface-container-high overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-200"
              style={{
                width:
                  status === 'installing'
                    ? '100%'
                    : percent !== null
                      ? `${percent}%`
                      : '40%',
              }}
            />
          </div>
          {status === 'downloading' && percent === null && (
            <p className="text-outline text-body-sm">Sin tamaño estimado; la barra es indeterminada.</p>
          )}
        </div>
      )}

      {status === 'installed' && (
        <p className="text-on-surface text-body-sm">
          Se instaló la versión nueva. Reinicia AliceQL para aplicarla.
        </p>
      )}

      {status === 'up-to-date' && (
        <p className="text-on-surface text-body-sm">
          Ya estás en la última versión. No hay nada que actualizar.
        </p>
      )}

      {status === 'error' && (
        <p className="text-on-surface text-body-sm text-error">{error}</p>
      )}
    </Modal>
  );
}
