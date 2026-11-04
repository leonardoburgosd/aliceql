import { useState } from 'react';
import { Table } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { ErdTablePicker, ErdView } from '../../schema-diagram';
import { TableFieldsView, TablePreview } from '../../data-viewer';
import { FilePreview } from './FilePreview';
import { QueryTabView } from './QueryTabView';
import { useWorkspaceStore, type WorkspaceTab } from '../stores/useWorkspaceStore';

interface TabViewProps {
  tab: WorkspaceTab;
  isActive: boolean;
}

function ErdTabView({ tab, onViewTable }: { tab: WorkspaceTab; onViewTable: (name: string) => void }) {
  const setErdTables = useWorkspaceStore((state) => state.setErdTables);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const tableNames = tab.tableNames ?? (tab.tableName ? [tab.tableName] : []);

  return (
    <>
      <ErdView
        tableNames={tableNames}
        onViewTable={onViewTable}
        onEditTables={() => setIsPickerOpen(true)}
      />
      {isPickerOpen && (
        <ErdTablePicker
          isOpen
          initialSelection={tableNames}
          onClose={() => setIsPickerOpen(false)}
          onConfirm={(selectedTables) => {
            setErdTables(tab.id, selectedTables);
            setIsPickerOpen(false);
          }}
        />
      )}
    </>
  );
}

function TabView({ tab, isActive }: TabViewProps) {
  const openTable = useWorkspaceStore((state) => state.openTable);
  const openErd = useWorkspaceStore((state) => state.openErd);

  if (tab.kind === 'table') {
    return <TablePreview tableName={tab.tableName ?? tab.title} onOpenErd={openErd} />;
  }

  if (tab.kind === 'fields') {
    return <TableFieldsView tableName={tab.tableName ?? tab.title} />;
  }

  if (tab.kind === 'file') {
    return <FilePreview fileName={tab.fileName ?? tab.title} />;
  }

  if (tab.kind === 'query') {
    return <QueryTabView tab={tab} isActive={isActive} />;
  }

  return <ErdTabView tab={tab} onViewTable={openTable} />;
}

export function WorkspaceContent() {
  const tabs = useWorkspaceStore((state) => state.tabs);
  const activeTabId = useWorkspaceStore((state) => state.activeTabId);

  return (
    <div
      className="p-4 flex-1 relative flex flex-col overflow-hidden h-full min-h-0"
      id="workspace-content"
    >
      {tabs.map((tab) => (
        <div
          key={tab.id}
          className={cn(
            'tab-view flex-1 flex flex-col min-h-0',
            tab.id !== activeTabId && 'hidden'
          )}
        >
          <TabView tab={tab} isActive={tab.id === activeTabId} />
        </div>
      ))}

      {tabs.length === 0 && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 text-on-surface-variant select-none">
          <Table className="w-10 h-10 text-outline/50" strokeWidth={1.5} />
          <p className="text-[13px]">Abre una tabla desde el explorador para comenzar.</p>
        </div>
      )}
    </div>
  );
}
