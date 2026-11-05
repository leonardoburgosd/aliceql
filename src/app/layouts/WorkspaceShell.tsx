import { useEffect } from 'react';
import { AppHeader } from '../../components/layout/AppHeader';
import { StatusBar } from '../../components/layout/StatusBar';
import { useConnectionStore } from '../../features/connection';
import { SchemaTreePanel } from '../../features/schema-explorer';
import { WorkspaceContent, WorkspaceTabs, useWorkspaceStore } from '../../features/workspace';
import { windowService } from '../../services/platform/windowService';
import { useAppStore } from '../../stores/useAppStore';

export function WorkspaceShell() {
  const openTable = useWorkspaceStore((state) => state.openTable);
  const openErd = useWorkspaceStore((state) => state.openErd);
  const selectedTableName = useWorkspaceStore((state) => state.selectedTableName);
  const syncQueryDialect = useWorkspaceStore((state) => state.syncQueryDialect);
  const tabs = useWorkspaceStore((state) => state.tabs);
  const activeTabId = useWorkspaceStore((state) => state.activeTabId);
  const queryExecutionStatus = useWorkspaceStore((state) => state.queryExecutionStatus);
  const databaseEngine = useAppStore((state) => state.databaseEngine);
  const leaveWorkspace = useAppStore((state) => state.leaveWorkspace);
  const activeConnection = useConnectionStore((state) => state.activeConnection);

  const isQueryTab = tabs.find((tab) => tab.id === activeTabId)?.kind === 'query';
  const footerTableName = selectedTableName || activeConnection?.database || 'Sin tabla';

  useEffect(() => {
    syncQueryDialect(databaseEngine);
  }, [databaseEngine, syncQueryDialect]);

  const handleBack = () => {
    void windowService.restore();
    leaveWorkspace();
  };

  return (
    <div className="h-screen max-h-screen w-screen overflow-hidden bg-surface text-on-surface flex flex-col">
      <AppHeader onOpenTable={openTable} onBack={handleBack} />

      <SchemaTreePanel activeTableName={selectedTableName} onOpenTable={openTable} onOpenErd={openErd} />

      <div className="pl-[var(--app-sidebar-width)] h-screen max-h-screen flex flex-col overflow-hidden">
        <main className="w-full pt-0 pb-7 bg-surface flex-1 flex flex-col overflow-hidden" style={{ marginTop: '32px' }}>
          <WorkspaceTabs />
          <WorkspaceContent />
        </main>
      </div>

      <StatusBar
        tableName={footerTableName}
        rowCount={queryExecutionStatus?.totalRows 
          ? `${queryExecutionStatus.totalRows} ${queryExecutionStatus.totalRows === 1 ? 'fila' : 'filas'}`
          : '—'}
        queryTimeMs={queryExecutionStatus?.executionTimeMs ?? 0}
        queryStatus={queryExecutionStatus?.status ?? 'idle'}
        statementCount={queryExecutionStatus?.statementCount ?? 0}
        isReadOnly={!isQueryTab}
        databaseEngine={databaseEngine}
        showEditorInfo={isQueryTab}
      />
    </div>
  );
}
