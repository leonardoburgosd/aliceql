import { useEffect, useRef, useState } from 'react';
import { Loader2, Play } from 'lucide-react';
import type { SqlEditorHandle } from '../sql/sqlMonaco';
import { resolveSqlDialect, SQL_DIALECTS } from '../sql/dialects';

interface QueryConsoleProps {
  value: string;
  engine: string;
  isActive?: boolean;
  isRunning?: boolean;
  onChange: (value: string) => void;
  onExecute?: (getSelectedText: () => string) => void;
}

export function QueryConsole({
  value,
  engine,
  isActive = true,
  isRunning = false,
  onChange,
  onExecute,
}: QueryConsoleProps) {
  const dialect = resolveSqlDialect(engine);
  const definition = SQL_DIALECTS[dialect];
  const containerRef = useRef<HTMLDivElement>(null);
  const handleRef = useRef<SqlEditorHandle | null>(null);
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  const onExecuteRef = useRef(onExecute);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    valueRef.current = value;
    onChangeRef.current = onChange;
    onExecuteRef.current = onExecute;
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

  useEffect(() => {
    if (!isActive) {
      return;
    }

    const frame = requestAnimationFrame(() => handleRef.current?.layout());

    return () => cancelAnimationFrame(frame);
  }, [isActive, isReady]);

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex items-center justify-between border-b border-outline-variant/20 mb-3 pb-2 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            aria-label="Ejecutar"
            title="Ejecutar consulta (Ctrl + Enter)"
            onClick={() => {
              const getSelectedText = () => handleRef.current?.getSelectedText() ?? '';
              onExecuteRef.current?.(getSelectedText);
            }}
            disabled={isRunning}
            className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-bright text-secondary hover:text-secondary transition-colors flex items-center justify-center border border-outline-variant/30 shadow-sm disabled:opacity-60"
          >
            {isRunning ? (
              <Loader2 className="w-[18px] h-[18px] animate-spin" strokeWidth={1.75} />
            ) : (
              <Play className="w-[18px] h-[18px]" strokeWidth={1.75} />
            )}
          </button>

          <span className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-[0.08em] text-outline select-none">
            <span className="w-1.5 h-1.5 rounded-full bg-secondary" />
            {definition.label}
          </span>
        </div>

        <span className="hidden sm:inline text-[10px] font-mono uppercase tracking-[0.08em] text-outline/70 select-none">
          Ctrl + Enter para ejecutar
        </span>
      </div>

      <div className="flex-1 min-h-0 rounded-xl border border-outline-variant/30 bg-surface-container-low/70 overflow-hidden">
        <div ref={containerRef} className="h-full w-full" />
      </div>
    </div>
  );
}
