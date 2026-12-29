import { useEffect } from 'react';
import { useUpdateStore } from '../../stores/useUpdateStore';

/**
 * Ejecuta la revisión de actualizaciones una sola vez al abrir la app, en
 * segundo plano y en modo silencioso: sin red o sin release publicada la app
 * simplemente abre normal (spec 004, «Revisión al iniciar»).
 */
export function useAppUpdater(): void {
  const check = useUpdateStore((state) => state.check);

  useEffect(() => {
    void check({ silent: true });
  }, [check]);
}
