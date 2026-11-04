import { useAppStore } from '../../../stores/useAppStore';
import { QueryConsole } from '../../query-editor';
import { QueryResultPanel, useSqlExecution } from '../../data-viewer';
import { useWorkspaceStore, type WorkspaceTab } from '../stores/useWorkspaceStore';
import { splitSqlStatements } from '../../../utils/sqlParser';

interface QueryTabViewProps {
  tab: WorkspaceTab;
  isActive: boolean;
}

export function QueryTabView({ tab, isActive }: QueryTabViewProps) {
  const updateTabQuery = useWorkspaceStore((state) => state.updateTabQuery);
  const databaseEngine = useAppStore((state) => state.databaseEngine);
  const { feedback, isRunning, run } = useSqlExecution();

  const query = tab.query ?? '';

  const handleExecute = (getSelectedText: () => string) => {
    const selectedText = getSelectedText();
    const sqlToExecute = selectedText.trim() || query;
    
    // Dividir en múltiples sentencias SQL
    const statements = splitSqlStatements(sqlToExecute);
    void run(statements);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="flex-1 flex flex-col min-h-0">
        <QueryConsole
          value={query}
          engine={databaseEngine}
          isActive={isActive}
          isRunning={isRunning}
          onChange={(nextQuery) => updateTabQuery(tab.id, nextQuery)}
          onExecute={handleExecute}
        />
      </div>

      <QueryResultPanel feedback={feedback} className="mt-3 shrink-0" />
    </div>
  );
}
