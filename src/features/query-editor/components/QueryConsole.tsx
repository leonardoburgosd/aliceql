import { useEffect, useRef, useState } from 'react';
import { Loader2, Play, Sparkles } from 'lucide-react';
import { AiQueryPrompt, AiSettingsDialog } from '../../ai';
import type { SqlEditorHandle } from '../sql/sqlMonaco';
import type { EditorStatus } from '../../../stores/useEditorStore';
import { resolveSqlDialect } from '../sql/dialects';
import { useSchemaStore } from '../../schema-explorer/stores/useSchemaStore';
import { updateSchemaCatalog } from '../sql/sqlMonaco';
import type { SchemaInfo } from '../../../types/database';

interface QueryConsoleProps {
  value: string;
  engine: string;
  isActive?: boolean;
  isRunning?: boolean;
  onChange: (value: string) => void;
  onExecute?: (getSelectedText: () => string) => void;
  onStatusChange?: (status: EditorStatus) => void;
  /** Se dispara cuando la IA reemplaza la consulta de la pestaña. */
  onAiGenerated?: () => void;
  /** Esquema de una base concreta para el autocompletado de esta pestaña. */
  schemasOverride?: SchemaInfo[];
}

export function QueryConsole({
  value,
  engine,
  isActive = true,
  isRunning = false,
  onChange,
  onExecute,
  onStatusChange,
  onAiGenerated,
  schemasOverride,
}: QueryConsoleProps) {
  const dialect = resolveSqlDialect(engine);
  const storeSchemas = useSchemaStore((state) => state.schemas);
  const schemas = schemasOverride ?? storeSchemas;
  const containerRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<SqlEditorHandle | null>(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const onExecuteRef = useRef(onExecute);
  const onStatusChangeRef = useRef(onStatusChange);
  const onAiGeneratedRef = useRef(onAiGenerated);
  const [aiLines, setAiLines] = useState<number[]>([]);
  const [isReady, setIsReady] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [isAiSettingsOpen, setIsAiSettingsOpen] = useState(false);

  // El catálogo de autocompletado es global: solo lo actualiza la pestaña visible
  // para que cada consulta use el esquema de su propia base de datos.
  useEffect(() => {
    if (!isActive) {
      return;
    }

    updateSchemaCatalog(schemas);
  }, [schemas, isActive]);

  useEffect(() => {
    valueRef.current = value;
    onChangeRef.current = onChange;
    onExecuteRef.current = onExecute;
    onStatusChangeRef.current = onStatusChange;
    onAiGeneratedRef.current = onAiGenerated;
  });

  useEffect(() => {
    const container = containerRef.current;

    if (!container) {
      return;
    }

    let cancelled = false;
    let handle: SqlEditorHandle | null = null;

    void import('../sql/sqlMonaco').then(({ createSqlEditor }) => {
      if (cancelled) {
        return;
      }

      handle = createSqlEditor(container, {
        value: valueRef.current,
        dialect,
        onChange: (nextValue) => onChangeRef.current(nextValue),
        onExecute: () => {
          const getSelectedText = () => handle?.getSelectedText() ?? '';
          onExecuteRef.current?.(getSelectedText);
        },
        onStatusChange: (status) => onStatusChangeRef.current?.(status),
      });
      handleRef.current = handle;
      setIsReady(true);
    });

    return () => {
      cancelled = true;
      handle?.dispose();
      handleRef.current = null;
      setIsReady(false);
    };
  }, [dialect]);

  useEffect(() => {
    const handle = handleRef.current;

    if (handle && handle.getValue() !== value) {
      handle.setValue(value);
    }
  }, [value]);

  // El icono de IA vive en el margen de cada línea generada; se reaplica
  // porque reemplazar el contenido del editor borra las decoraciones.
  useEffect(() => {
    handleRef.current?.setAiMarkedLines(aiLines);
  }, [aiLines, value, isReady]);

  // F5 ejecuta la consulta de la pestaña activa en lugar de recargar la ventana.
  useEffect(() => {
    if (!isActive) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'F5' || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
        return;
      }

      event.preventDefault();
      event.stopPropagation();

      if (event.repeat || isRunning) {
        return;
      }

      const handle = handleRef.current;

      if (!handle) {
        return;
      }

      onExecuteRef.current?.(() => handle.getSelectedText() ?? '');
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [isActive, isRunning]);

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const frame = requestAnimationFrame(() => {
      const handle = handleRef.current;
      handle?.layout();
      const status = handle?.getStatus();
      if (status) {
        onStatusChangeRef.current?.(status);
      }
    });

    return () => cancelAnimationFrame(frame);
  }, [isActive, isReady]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex items-center justify-between border-b border-outline-variant/20 mb-3 pb-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Ejecutar"
            title="CTRL+ENTER o F5"
            onClick={() => {
              const getSelectedText = () => handleRef.current?.getSelectedText() ?? '';
              onExecuteRef.current?.(getSelectedText);
            }}
            disabled={isRunning}
            className="text-secondary hover:text-secondary transition-colors disabled:opacity-60"
          >
            {isRunning ? (
              <Loader2 className="w-[18px] h-[18px] animate-spin" strokeWidth={1.75} />
            ) : (
              <Play className="w-[18px] h-[18px]" strokeWidth={1.75} />
            )}
          </button>

          <button
            type="button"
            aria-label="Consulta con IA"
            title="Generar SQL con IA"
            onClick={() => setIsAiOpen((current) => !current)}
            className="text-primary hover:text-primary-container transition-colors"
          >
            <Sparkles className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>

      <AiQueryPrompt
        isOpen={isAiOpen}
        engine={engine}
        currentQuery={value}
        onClose={() => setIsAiOpen(false)}
        onGenerated={(sql) => {
          // El contenido y sus marcas se aplican juntos, sin esperar al re-render.
          const lines = sql.split('\n').map((_, index) => index + 1);
          handleRef.current?.setValue(sql);
          handleRef.current?.setAiMarkedLines(lines);
          onChange(sql);
          setAiLines(lines);
          onAiGeneratedRef.current?.();
        }}
        onOpenSettings={() => setIsAiSettingsOpen(true)}
      />

      <div className="flex-1 min-h-0 rounded-xl border border-outline-variant/30 bg-surface-container-low/70 overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
      </div>

      <AiSettingsDialog isOpen={isAiSettingsOpen} onClose={() => setIsAiSettingsOpen(false)} />
    </div>
  );
}


