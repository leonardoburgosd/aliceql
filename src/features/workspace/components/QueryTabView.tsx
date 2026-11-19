import { useEffect, useState } from 'react';
import { AiExecutionWarningDialog } from '../../ai';
import { useAppStore } from '../../../stores/useAppStore';
import { useEditorStore } from '../../../stores/useEditorStore';
import { QueryConsole } from '../../query-editor';
import { QueryResultPanel, useSqlExecution } from '../../data-viewer';
import { useSchemaStore } from '../../schema-explorer';
import { useWorkspaceStore, type WorkspaceTab } from '../stores/useWorkspaceStore';
import { splitSqlStatements } from '../../../utils/sqlParser';
import { isModifyingSql } from '../../../utils/sqlSafety';

interface QueryTabViewProps {
  tab: WorkspaceTab;
  isActive: boolean;
}

export function QueryTabView({ tab, isActive }: QueryTabViewProps) {
  const updateTabQuery = useWorkspaceStore((state) => state.updateTabQuery);
  const setTabAiGenerated = useWorkspaceStore((state) => state.setTabAiGenerated);
  const setQueryExecutionStatus = useWorkspaceStore((state) => state.setQueryExecutionStatus);
  const setEditorStatus = useEditorStore((state) => state.setStatus);
  const clearEditorStatus = useEditorStore((state) => state.clearStatus);
  const databaseEngine = useAppStore((state) => state.databaseEngine);
  const tabDatabase = tab.database;
  const databaseSchemas = useSchemaStore((state) =>
    tabDatabase ? state.schemasByDatabase[tabDatabase] : undefined
  );
  const { feedback, isRunning, run } = useSqlExecution(
    tabDatabase ? { database: tabDatabase } : undefined
  );

  const query = tab.query ?? '';
  const isAiGenerated = tab.aiGenerated === true;
  const [pendingStatements, setPendingStatements] = useState<string[] | null>(null);

  // Limpiar la información del editor cuando se cierra la pestaña.
  useEffect(() => () => clearEditorStatus(tab.id), [tab.id, clearEditorStatus]);

  // Actualizar el estado de ejecución cuando cambie el feedback
  useEffect(() => {
    if (!isActive) return;

    const totalRows = feedback.results.reduce((sum, r) => sum + r.rows.length, 0);

    setQueryExecutionStatus({
      status: feedback.status,
      executionTimeMs: feedback.executionTimeMs ?? 0,
      statementCount: feedback.executedCount,
      totalRows,
    });
  }, [feedback, isActive, setQueryExecutionStatus]);

  const handleExecute = (getSelectedText: () => string) => {
    const selectedText = getSelectedText();
    const sqlToExecute = selectedText.trim() || query;
    
    // Dividir en múltiples sentencias SQL
    const statements = splitSqlStatements(sqlToExecute);

    // Código de IA que modifica la base: primero se pide confirmación explícita.
    if (isAiGenerated && isModifyingSql(statements.join('\n'))) {
      setPendingStatements(statements);
      return;
    }

    void run(statements);
  };

  const shouldShowPanel = feedback.status !== 'idle' || feedback.results.length > 0;

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 flex flex-col min-h-0">
        <QueryConsole
          value={query}
          engine={databaseEngine}
          isActive={isActive}
          isRunning={isRunning}
          schemasOverride={tabDatabase ? databaseSchemas ?? [] : undefined}
          onChange={(nextQuery) => updateTabQuery(tab.id, nextQuery)}
          onExecute={handleExecute}
          onStatusChange={(status) => setEditorStatus(tab.id, status)}
          onAiGenerated={() => setTabAiGenerated(tab.id, true)}
        />
      </div>

      {shouldShowPanel && (
        <div className="shrink-0 mt-3">
          <QueryResultPanel feedback={feedback} />
        </div>
      )}

      <AiExecutionWarningDialog
        isOpen={pendingStatements !== null}
        onAccept={() => {
          const statements = pendingStatements;
          setPendingStatements(null);
          if (statements) {
            void run(statements);
          }
        }}
        onCancel={() => setPendingStatements(null)}
      />
    </div>
  );
}
