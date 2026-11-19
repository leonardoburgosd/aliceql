import { useCallback, useMemo, useState } from 'react';
import { databaseService } from '../../../services/platform/databaseService';
import { useConnectionStore } from '../../connection/stores/useConnectionStore';
import type { QueryResultWithMeta } from '../../../types/database';

export type ExecutionStatus = 'idle' | 'running' | 'success' | 'error';

export interface ExecutionFeedback {
  readonly status: ExecutionStatus;
  readonly error: string | null;
  readonly results: QueryResultWithMeta[];
  readonly executedCount: number;
  readonly executionTimeMs: number | null;
}

const INITIAL_FEEDBACK: ExecutionFeedback = {
  status: 'idle',
  error: null,
  results: [],
  executedCount: 0,
  executionTimeMs: null,
};

export interface SqlExecutionOptions {
  /** Fuerza la base de datos de la conexión para ejecutar (pestañas ligadas a una base). */
  readonly database?: string;
}

/**
 * Ejecuta una o varias sentencias contra la conexión activa y expone
 * los resultados listos para renderizar con QueryResultPanel.
 */
export function useSqlExecution({ database }: SqlExecutionOptions = {}) {
  const activeConnection = useConnectionStore((state) => state.activeConnection);
  const connection = useMemo(
    () => (activeConnection && database ? { ...activeConnection, database } : activeConnection),
    [activeConnection, database]
  );
  const [feedback, setFeedback] = useState<ExecutionFeedback>(INITIAL_FEEDBACK);

  const run = useCallback(
    async (sql: string | readonly string[]): Promise<boolean> => {
      const statements = (typeof sql === 'string' ? [sql] : [...sql])
        .map((statement) => statement.trim())
        .filter(Boolean);

      if (statements.length === 0) {
        return false;
      }

      if (!connection) {
        setFeedback({
          status: 'error',
          error: 'No hay una conexión activa para ejecutar la sentencia.',
          results: [],
          executedCount: 0,
          executionTimeMs: null,
        });
        return false;
      }

      setFeedback({ ...INITIAL_FEEDBACK, status: 'running' });

      try {
        const results: QueryResultWithMeta[] = [];
        let elapsed = 0;

        for (let i = 0; i < statements.length; i++) {
          const statement = statements[i];
          const result = await databaseService.executeQuery(connection, statement);
          elapsed += result.execution_time_ms ?? 0;

          // Solo agregar a results si es un SELECT (tiene columnas)
          if (result.columns.length > 0) {
            results.push({
              ...result,
              statement,
              statement_index: i,
            });
          }
        }

        setFeedback({
          status: 'success',
          error: null,
          results,
          executedCount: statements.length,
          executionTimeMs: elapsed,
        });
        return true;
      } catch (err: unknown) {
        setFeedback({
          status: 'error',
          error: err instanceof Error ? err.message : String(err),
          results: [],
          executedCount: 0,
          executionTimeMs: null,
        });
        return false;
      }
    },
    [connection]
  );

  const reset = useCallback(() => setFeedback(INITIAL_FEEDBACK), []);

  return { feedback, isRunning: feedback.status === 'running', run, reset };
}
