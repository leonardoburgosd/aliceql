import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Braces, ExternalLink, FileText, Network, Plus, Table, Terminal, X } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { openErdInNewWindow } from '../../../services/platform/windowService';
import { useWorkspaceStore, type WorkspaceTab, type WorkspaceTabKind } from '../stores/useWorkspaceStore';

function TabIcon({ kind }: { kind: WorkspaceTabKind }) {
  if (kind === 'table') {
    return <Table className="w-[15px] h-[15px] text-tertiary shrink-0" strokeWidth={1.75} />;
  }
  if (kind === 'fields') {
    return <Braces className="w-[15px] h-[15px] text-secondary shrink-0" strokeWidth={1.75} />;
  }
  if (kind === 'file') {
    return <FileText className="w-[15px] h-[15px] text-outline shrink-0" strokeWidth={1.75} />;
  }
  if (kind === 'query') {
    return <Terminal className="w-[15px] h-[15px] text-secondary shrink-0" strokeWidth={1.75} />;
  }
  return <Network className="w-[15px] h-[15px] text-primary shrink-0" strokeWidth={1.75} />;
}

interface TabMenuState {
  visible: boolean;
  x: number;
  y: number;
  tabId: string;
}

export function WorkspaceTabs() {
  const tabs = useWorkspaceStore((state) => state.tabs);
  const activeTabId = useWorkspaceStore((state) => state.activeTabId);
  const setActiveTab = useWorkspaceStore((state) => state.setActiveTab);
  const closeTab = useWorkspaceStore((state) => state.closeTab);
  const addQuery = useWorkspaceStore((state) => state.addQuery);

  const [tabMenu, setTabMenu] = useState<TabMenuState>({ visible: false, x: 0, y: 0, tabId: '' });
  const [windowError, setWindowError] = useState<string | null>(null);
  const tabMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (tabMenuRef.current && !tabMenuRef.current.contains(event.target as Node)) {
        setTabMenu((current) => ({ ...current, visible: false }));
      }
    };

    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTabMenu((current) => ({ ...current, visible: false }));
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  useEffect(() => {
    if (!windowError) {
      return;
    }

    const timer = window.setTimeout(() => setWindowError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [windowError]);

  const menuTab = tabs.find((tab) => tab.id === tabMenu.tabId) ?? null;

  const handleRelease = async () => {
    if (!menuTab) {
      return;
    }

    const tableNames = menuTab.tableNames ?? (menuTab.tableName ? [menuTab.tableName] : []);
    setTabMenu((current) => ({ ...current, visible: false }));

    try {
      await openErdInNewWindow({ tables: tableNames });
    } catch (err: unknown) {
      setWindowError(err instanceof Error ? err.message : String(err));
    }
  };

  const renderTab = (tab: WorkspaceTab) => {
    const isActive = tab.id === activeTabId;

    return (
      <div
        key={tab.id}
        className={cn(
          'tab-item flex items-center gap-2 px-3 py-1.5 border rounded-lg text-[13px] cursor-pointer transition-all duration-150 font-medium shrink-0',
          isActive
            ? 'bg-surface-container-high text-white border-outline-variant/70 shadow-[0_1px_3px_rgba(0,0,0,0.3)]'
            : 'bg-transparent text-on-surface-variant border-transparent hover:bg-surface-container/60 hover:text-on-surface'
        )}
        data-tab-id={tab.id}
        data-title={tab.title}
        data-kind={tab.kind}
        onClick={() => setActiveTab(tab.id)}
        onMouseDown={(event) => {
          if (event.button === 1) {
            event.preventDefault();
          }
        }}
        onAuxClick={(event) => {
          if (event.button !== 1) {
            return;
          }

          event.preventDefault();
          event.stopPropagation();
          closeTab(tab.id);
        }}
        onContextMenu={(event) => {
          if (tab.kind !== 'erd') {
            return;
          }

          event.preventDefault();
          setTabMenu({ visible: true, x: event.clientX, y: event.clientY, tabId: tab.id });
        }}
      >
        <TabIcon kind={tab.kind} />
        <span className="tab-title">{tab.title}</span>
        <button
          type="button"
          aria-label="Cerrar pestaña"
          className="tab-close-btn flex items-center justify-center rounded-full p-0.5 ml-1 hover:bg-surface-container-highest transition-colors"
          onClick={(event) => {
            event.stopPropagation();
            closeTab(tab.id);
          }}
        >
          <X className="w-[13px] h-[13px] text-on-surface-variant hover:text-white" strokeWidth={2} />
        </button>
      </div>
    );
  };

  return (
    <div className="w-full border-b border-outline-variant/30 bg-surface flex items-center justify-between px-4 pt-2 select-none shrink-0">
      <div className="flex items-center gap-1.5 overflow-x-auto" id="tabs-container">
        {tabs.map(renderTab)}
        <button
          type="button"
          id="btn-new-tab"
          aria-label="Nueva pestaña"
          title="Abrir nueva consulta"
          onClick={() => addQuery()}
          className="flex items-center justify-center p-1.5 text-on-surface-variant hover:text-white hover:bg-surface-container rounded-lg transition-colors ml-1 shrink-0"
        >
          <Plus className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>

      {tabMenu.visible && menuTab && createPortal(
        <div
          ref={tabMenuRef}
          className="fixed z-[100] min-w-[190px] bg-surface-container-high border border-outline-variant/40 rounded-lg shadow-2xl py-1 text-[12px] text-on-surface"
          style={{ left: tabMenu.x, top: tabMenu.y }}
          id="tab-context-menu"
        >
          <button
            type="button"
            onClick={() => void handleRelease()}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 hover:bg-surface-bright text-left transition-colors"
            id="btn-release-tab"
          >
            <ExternalLink className="w-[14px] h-[14px] text-primary" strokeWidth={1.75} />
            <span>Liberar</span>
            <span className="ml-auto text-[10px] font-mono text-outline">ventana nueva</span>
          </button>
        </div>,
        document.body
      )}

      {windowError && createPortal(
        <div
          role="alert"
          className="fixed bottom-10 right-4 z-[110] max-w-sm flex items-start gap-2 px-3 py-2 rounded-lg bg-surface-container-high border border-error/40 text-error text-[12px] shadow-2xl"
        >
          <span className="break-words">{windowError}</span>
        </div>,
        document.body
      )}
    </div>
  );
}
