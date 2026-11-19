import { ShieldAlert, X } from 'lucide-react';

interface AiExecutionWarningDialogProps {
  isOpen: boolean;
  onAccept: () => void;
  onCancel: () => void;
}

export function AiExecutionWarningDialog({
  isOpen,
  onAccept,
  onCancel,
}: AiExecutionWarningDialogProps) {
  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-surface-container-lowest/80 backdrop-blur-sm p-4"
      id="ai-execution-warning"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="ai-execution-warning-title"
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          onCancel();
        }
      }}
    >
      <div className="w-full max-w-md bg-surface-container-low rounded-hub-xl p-6 shadow-xl flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-error" strokeWidth={1.75} />
            <h2
              id="ai-execution-warning-title"
              className="font-display text-headline-lg font-semibold text-on-surface tracking-tight"
            >
              Código generado con IA
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cancelar ejecución"
            className="w-7 h-7 rounded-hub flex items-center justify-center text-outline hover:text-on-surface hover:bg-surface-container transition-colors"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </div>

        <p className="text-body-sm text-on-surface-variant">
          La consulta que intentas ejecutar fue generada por la IA y contiene operaciones que
          modifican la base de datos: inserciones, actualizaciones, eliminaciones, cambios de
          estructura o de procedimientos almacenados.
        </p>
        <p className="text-body-sm text-on-surface-variant">
          Revisa el código antes de continuar. Los cambios aplicados no se pueden deshacer desde
          AliceQL.
        </p>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-card-border/40">
          <button
            type="button"
            id="btn-ai-risk-cancel"
            onClick={onCancel}
            className="h-9 px-4 rounded-hub-xl bg-surface-container text-on-surface font-display text-body-sm hover:bg-surface-container-high transition-colors"
          >
            Cancelar ejecución
          </button>
          <button
            type="button"
            id="btn-ai-risk-accept"
            onClick={onAccept}
            className="h-9 px-4 rounded-hub-xl bg-error text-on-error font-display text-body-sm font-medium hover:opacity-90 transition-opacity shadow-sm"
          >
            Acepto el riesgo
          </button>
        </div>
      </div>
    </div>
  );
}
