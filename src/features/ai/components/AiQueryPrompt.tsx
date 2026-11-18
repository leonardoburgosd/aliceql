import { useEffect, useRef, useState } from 'react';
import { AlertCircle, Loader2, Sparkles, X } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { useSchemaStore } from '../../schema-explorer/stores/useSchemaStore';
import { generateSql } from '../services/sqlAssistant';
import { isAiConfigured, useAiSettingsStore } from '../stores/useAiSettingsStore';

interface AiQueryPromptProps {
  isOpen: boolean;
  engine: string;
  currentQuery: string;
  onClose: () => void;
  onGenerated: (sql: string) => void;
  onOpenSettings: () => void;
}

export function AiQueryPrompt({
  isOpen,
  engine,
  currentQuery,
  onClose,
  onGenerated,
  onOpenSettings,
}: AiQueryPromptProps) {
  const settings = useAiSettingsStore((state) => state.settings);
  const schemas = useSchemaStore((state) => state.schemas);
  const [question, setQuestion] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setError(null);
      inputRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  const configured = isAiConfigured(settings);

  const handleGenerate = async () => {
    if (!question.trim()) {
      setError('Escribe qué quieres consultar.');
      return;
    }

    setIsGenerating(true);
    setError(null);
    try {
      const sql = await generateSql({
        settings,
        question,
        schemas,
        engine,
        currentQuery,
      });
      onGenerated(sql);
      setQuestion('');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="w-full rounded-xl border border-outline-variant/40 bg-surface-container-high p-2.5 mb-2 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-outline">
          <Sparkles className="w-3.5 h-3.5 text-primary" strokeWidth={1.75} />
          Consulta con IA
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar asistente"
          className="text-outline hover:text-on-surface transition-colors"
        >
          <X className="w-3.5 h-3.5" strokeWidth={2} />
        </button>
      </div>

      {!configured ? (
        <div className="flex items-center justify-between gap-2 text-[12px] text-on-surface-variant">
          <span>Configura un proveedor de IA para usar el asistente.</span>
          <button
            type="button"
            onClick={onOpenSettings}
            className="shrink-0 px-2 py-1 rounded-md bg-surface-container-high text-on-surface text-[11px] hover:bg-surface-bright transition-colors"
          >
            Ajustes
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="text"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  void handleGenerate();
                }
                if (event.key === 'Escape') {
                  onClose();
                }
              }}
              placeholder="Ej. ventas por mes del último año"
              className="flex-1 h-8 px-2.5 rounded-lg bg-surface-container-lowest text-on-surface placeholder:text-outline text-[12px] outline-none border border-transparent focus:border-outline-variant/40"
            />
            <button
              type="button"
              onClick={() => void handleGenerate()}
              disabled={isGenerating}
              className={cn(
                'h-8 px-3 rounded-lg bg-primary text-on-primary text-[12px] font-medium flex items-center gap-1.5 transition-colors',
                isGenerating ? 'opacity-60 cursor-wait' : 'hover:bg-primary-container'
              )}
            >
              {isGenerating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.75} />
              ) : (
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.75} />
              )}
              <span>Generar</span>
            </button>
          </div>

          {error && (
            <div className="flex items-start gap-1.5 text-[11px] text-error">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" strokeWidth={1.75} />
              <span className="break-words">{error}</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
