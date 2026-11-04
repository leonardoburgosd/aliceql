import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { cn } from '../../../utils/cn';
import type { ExecutionFeedback } from '../hooks/useSqlExecution';
import type { DbValue } from '../../../types/database';

interface QueryResultPanelProps {
  feedback: ExecutionFeedback;
  className?: string;
}

function formatCell(value: DbValue): string {
  if (value === null || value === undefined) {
    return 'NULL';
  }

  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }

  return String(value);
}

export function QueryResultPanel({ feedback, className }: QueryResultPanelProps) {
  if (feedback.status === 'idle') {
    return null;
  }

  const { status, error, result, executedCount, executionTimeMs } = feedback;
  const hasColumns = !!result && result.columns.length > 0;
  const rows = result?.rows ?? [];

  const summary = (() => {
    if (status === 'running') {
      return executedCount > 1 ? `Ejecutando ${executedCount} sentencias…` : 'Ejecutando…';
    }

    if (status === 'error') {
      return 'Error al ejecutar';
    }

    const statements = `${executedCount} sentencia${executedCount === 1 ? '' : 's'}`;
    const timing = executionTimeMs === null ? '' : ` · ${executionTimeMs} ms`;

    if (hasColumns) {
      return `Ejecutado correctamente · ${statements} · ${rows.length} fila${
        rows.length === 1 ? '' : 's'
      }${timing}`;
    }

    const affected = result?.rows_affected ?? 0;
    return `Ejecutado correctamente · ${statements} · ${affected} fila${
      affected === 1 ? '' : 's'
    } afectada${affected === 1 ? '' : 's'}${timing}`;
  })();

  return (
    <div
      className={cn(
        'flex flex-col min-h-0 rounded-xl border overflow-hidden',
        status === 'error'
          ? 'border-error/40 bg-error/5'
          : status === 'success'
            ? 'border-secondary/30 bg-secondary/5'
            : 'border-outline-variant/30 bg-surface-container-low/60',
        className
      )}
      id="query-result-panel"
      role="status"
      aria-live="polite"
    >
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-outline-variant/25 shrink-0">
        {status === 'running' && (
          <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" strokeWidth={1.75} />
        )}
        {status === 'success' && (
          <CheckCircle2 className="w-4 h-4 text-secondary shrink-0" strokeWidth={1.75} />
        )}
        {status === 'error' && (
          <AlertCircle className="w-4 h-4 text-error shrink-0" strokeWidth={1.75} />
        )}
        <span
          className={cn(
            'text-[12px] font-medium truncate',
            status === 'error'
              ? 'text-error'
              : status === 'success'
                ? 'text-secondary'
                : 'text-on-surface-variant'
          )}
          id="query-result-summary"
        >
          {summary}
        </span>
      </div>

      {status === 'error' && error && (
        <pre
          className="p-3 overflow-auto font-mono text-[12px] leading-5 text-error whitespace-pre-wrap break-words"
          id="query-result-error"
        >
          {error}
        </pre>
      )}

      {status === 'success' && result && hasColumns && (
        <div className="overflow-auto min-h-0">
          <table className="w-full border-collapse text-[12px] font-mono" id="query-result-table">
            <thead className="sticky top-0 z-10">
              <tr className="bg-surface-container text-left text-on-surface-variant">
                <th className="px-3 py-1.5 font-medium border-b border-outline-variant/30 whitespace-nowrap text-outline">
                  #
                </th>
                {result.columns.map((column) => (
                  <th
                    key={column}
                    className="px-3 py-1.5 font-medium border-b border-outline-variant/30 whitespace-nowrap"
                  >
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {rows.map((row, rowIndex) => (
                <tr key={`result-row-${rowIndex}`} className="hover:bg-surface-container/40 transition-colors">
                  <td className="px-3 py-1 text-outline tabular-nums">{rowIndex + 1}</td>
                  {result.columns.map((column, columnIndex) => {
                    const value = row[columnIndex];
                    const isNull = value === null || value === undefined;

                    return (
                      <td
                        key={`${column}-${columnIndex}`}
                        className={cn(
                          'px-3 py-1 whitespace-nowrap max-w-[420px] truncate',
                          isNull ? 'text-outline italic' : 'text-on-surface'
                        )}
                        title={isNull ? 'NULL' : formatCell(value)}
                      >
                        {formatCell(value)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {status === 'success' && result && !hasColumns && (
        <p className="px-3 py-2 text-[12px] font-mono text-on-surface-variant">
          La sentencia no devolvió filas.
        </p>
      )}
    </div>
  );
}
