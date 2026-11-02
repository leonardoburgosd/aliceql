import { AlertTriangle } from 'lucide-react';
import { Modal } from '../../../components/ui/Modal';
import { Button } from '../../../components/ui/Button';

interface DeleteConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  connectionName: string;
}

export function DeleteConnectionModal({
  isOpen,
  onClose,
  onConfirm,
  connectionName,
}: DeleteConnectionModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Eliminar Conexión"
      icon={<AlertTriangle className="w-5 h-5 text-rose-500" />}
      maxWidth="md"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onConfirm();
              onClose();
            }}
          >
            Eliminar Definitivamente
          </Button>
        </>
      }
    >
      <div className="space-y-3 text-xs text-[#334155] dark:text-slate-300">
        <p>
          ¿Estás seguro de que deseas eliminar la conexión{' '}
          <strong className="text-[#0f172a] dark:text-white font-semibold">
            "{connectionName}"
          </strong>
          ?
        </p>
        <p className="text-[11px] text-[#64748b] leading-relaxed">
          Esta acción removerá las credenciales almacenadas localmente. No afectará a la base de datos remota ni a los datos en el servidor.
        </p>
      </div>
    </Modal>
  );
}

