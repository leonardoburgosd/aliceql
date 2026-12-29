import { Download, Loader2 } from 'lucide-react';
import { useUpdateStore } from '../../stores/useUpdateStore';
import { cn } from '../../utils/cn';

/**
 * Icono de descarga en la barra superior: solo aparece cuando hay una
 * actualización disponible (o mientras se descarga/instala). Al pulsarlo abre
 * el diálogo de actualización (spec 004, «Aviso en la interfaz»).
 */
export function UpdateIcon() {
  const status = useUpdateStore((state) => state.status);
  const version = useUpdateStore((state) => state.update?.version);
  const openDialog = useUpdateStore((state) => state.openDialog);

  const visible =
    status === 'available' ||
    status === 'downloading' ||
    status === 'installing' ||
    status === 'installed';

  if (!visible) return null;

  const busy = status === 'downloading' || status === 'installing';
  const installed = status === 'installed';

  const label = installed
    ? 'Actualización instalada · Reiniciar para aplicarla'
    : busy
      ? 'Descargando actualización…'
      : `Nueva versión disponible${version ? `: v${version}` : ''}`;

  return (
    <button
      type="button"
      onClick={openDialog}
      aria-label={label}
      title={label}
      data-testid="update-icon"
      className="relative h-6 w-6 rounded flex items-center justify-center text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors cursor-pointer"
    >
      {busy ? (
        <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" strokeWidth={2} />
      ) : (
        <Download
          className={cn('w-3.5 h-3.5', installed ? 'text-primary' : 'text-on-surface-variant')}
          strokeWidth={1.75}
        />
      )}
      {!busy && !installed && (
        <span
          className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 rounded-full bg-primary animate-pulse"
          aria-hidden="true"
        />
      )}
    </button>
  );
}
