import { useState, useEffect } from 'react';
import { Plus, X, Terminal, Maximize2, Minimize2, Table as TableIcon } from 'lucide-react';
import { ActivityBar } from '../components/layout/ActivityBar';
import { TopNavbar } from '../components/layout/TopNavbar';
import { Sidebar } from '../features/schema-explorer';
import { SchemaCanvas } from '../features/schema-diagram';
import { SqlEditor, useQueryTabsStore } from '../features/query-editor';
import { DataViewer } from '../features/data-viewer';
import {
  useConnectionStore,
  ConnectionListView,
  ConnectionFormView,
  ConnectionModal,
} from '../features/connection';
import { TroubleshootingModal } from '../features/troubleshooting';
import { useSchemaStore } from '../features/schema-explorer/stores/useSchemaStore';
import { useAppStore } from '../stores/useAppStore';
import { databaseService } from '../services/platform/databaseService';
import { ConnectionConfig } from '../types/database';

export function App() {
  const initializeConnections = useConnectionStore((s) => s.initializeConnections);
  const activeConnection = useConnectionStore((s) => s.activeConnection);

  const fetchSchema = useSchemaStore((s) => s.fetchSchema);

  const tabs = useQueryTabsStore((s) => s.tabs);
  const activeTabId = useQueryTabsStore((s) => s.activeTabId);
  const addTab = useQueryTabsStore((s) => s.addTab);
  const closeTab = useQueryTabsStore((s) => s.closeTab);
  const setActiveTabId = useQueryTabsStore((s) => s.setActiveTabId);
  const updateTabQuery = useQueryTabsStore((s) => s.updateTabQuery);
  const setTabRunning = useQueryTabsStore((s) => s.setTabRunning);
  const setTabResult = useQueryTabsStore((s) => s.setTabResult);
  const setTabError = useQueryTabsStore((s) => s.setTabError);

  const activeView = useAppStore((s) => s.activeView);
  const connectionMode = useAppStore((s) => s.connectionMode);
  const theme = useAppStore((s) => s.theme);
  const bottomPanelHeight = useAppStore((s) => s.bottomPanelHeight);
  const setBottomPanelHeight = useAppStore((s) => s.setBottomPanelHeight);
  const isBottomPanelMaximized = useAppStore((s) => s.isBottomPanelMaximized);
  const toggleBottomPanelMaximized = useAppStore((s) => s.toggleBottomPanelMaximized);
  const goToCreateConnection = useAppStore((s) => s.goToCreateConnection);

  // Troubleshooting modal only
  const [isTroubleshootingOpen, setIsTroubleshootingOpen] = useState(false);

  // Quick-connect modal (used from editor/diagram when no connection is active)
  const [isConnModalOpen, setIsConnModalOpen] = useState(false);
  const [editingConn, setEditingConn] = useState<ConnectionConfig | null>(null);

  // Initialize connections
  useEffect(() => {
    initializeConnections();
  }, [initializeConnections]);

  // Load schema when active connection changes
  useEffect(() => {
    if (activeConnection) {
      fetchSchema(activeConnection);
    }
  }, [activeConnection, fetchSchema]);

  const currentTab = tabs.find((t) => t.id === activeTabId) || tabs[0];

  const handleExecute = async (queryToRun?: string) => {
    if (!activeConnection) {
      setIsConnModalOpen(true);
      return;
    }

    const sql = (queryToRun || currentTab.query).trim();
    if (!sql) return;

    setTabRunning(activeTabId, true);

    try {
      const result = await databaseService.executeQuery(activeConnection, sql);
      setTabResult(activeTabId, result);
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      setTabError(activeTabId, errorMsg);
    }
  };

  const handleOpenEdit = () => {
    if (activeConnection) {
      setEditingConn(activeConnection);
      setIsConnModalOpen(true);
    }
  };

  // Computed view flags
  const showConnectionList = activeView === 'connections' && connectionMode === 'list';
  const showConnectionForm =
    activeView === 'connections' &&
    (connectionMode === 'create' || connectionMode === 'edit');

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden ${theme === 'dark' ? 'dark' : ''} bg-white dark:bg-[#0f141d] text-[#0f172a] dark:text-slate-100 transition-colors`}>
      {/* Top Navbar matching DesignInspiration.png */}
      <TopNavbar
        onOpenNewConnection={goToCreateConnection}
        onOpenTroubleshooting={() => setIsTroubleshootingOpen(true)}
      />

      {/* Main App Layout: Activity Bar + Sidebar + Main Workspace */}
      <div className="flex-1 flex overflow-hidden">
        {/* Leftmost Activity Bar — hidden when on connections view */}
        {!showConnectionList && !showConnectionForm && <ActivityBar />}

        {/* Tree Sidebar — hidden when on connections view */}
        {!showConnectionList && !showConnectionForm && (
          <Sidebar
            onNewConnection={() => {
              setEditingConn(null);
              setIsConnModalOpen(true);
            }}
            onEditConnection={handleOpenEdit}
          />
        )}

        {/* Center Workspace depending on activeView */}
        <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-white dark:bg-[#0f141d]">
          {/* Connections: List View */}
          {showConnectionList && <ConnectionListView />}

          {/* Connections: Create / Edit Form */}
          {showConnectionForm && <ConnectionFormView />}

          {activeView === 'diagram' && (
            <SchemaCanvas />
          )}

          {activeView === 'editor' && (
            <div className="flex-1 flex flex-col min-w-0 bg-[#0f141d]">
              {/* Query Tabs Bar */}
              <div className="h-9 bg-[#141b27] border-b border-[#2b364c] flex items-center px-2 gap-1 overflow-x-auto select-none">
                {tabs.map((tab) => {
                  const isActive = tab.id === activeTabId;
                  return (
                    <div
                      key={tab.id}
                      onClick={() => setActiveTabId(tab.id)}
                      className={`flex items-center gap-2 px-3 py-1 text-xs rounded-t-md cursor-pointer transition-colors border-t-2 ${
                        isActive
                          ? 'bg-[#0f141d] border-[#7c3aed] text-white font-medium'
                          : 'border-transparent text-[#94a3b8] hover:text-white hover:bg-[#1a2232]'
                      }`}
                    >
                      <Terminal className={`w-3.5 h-3.5 ${isActive ? 'text-[#7c3aed]' : 'text-slate-500'}`} />
                      <span className="truncate max-w-[140px]">{tab.title}</span>
                      {tabs.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            closeTab(tab.id);
                          }}
                          className="p-0.5 rounded hover:bg-[#2b364c] text-slate-400 hover:text-white cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })}

                <button
                  onClick={() => addTab()}
                  title="Nueva pestaña de consulta"
                  className="p-1 rounded text-[#94a3b8] hover:text-white hover:bg-[#222b3d] transition-colors ml-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Editor & Splitter */}
              <div className="flex-1 flex flex-col min-h-0 relative">
                <div
                  className="w-full overflow-hidden"
                  style={{
                    height: isBottomPanelMaximized
                      ? '0%'
                      : `calc(100% - ${bottomPanelHeight}px)`,
                    display: isBottomPanelMaximized ? 'none' : 'block',
                  }}
                >
                  <SqlEditor
                    value={currentTab.query}
                    onChange={(q) => updateTabQuery(activeTabId, q)}
                    onExecute={handleExecute}
                    isRunning={!!currentTab.isRunning}
                  />
                </div>

                {!isBottomPanelMaximized && (
                  <div
                    className="h-1.5 bg-[#141b27] border-y border-[#2b364c] hover:bg-[#7c3aed]/40 cursor-row-resize transition-colors flex items-center justify-center"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      const startY = e.clientY;
                      const startHeight = bottomPanelHeight;
                      const onMouseMove = (moveEvent: MouseEvent) => {
                        const delta = startY - moveEvent.clientY;
                        const newH = Math.min(Math.max(startHeight + delta, 120), window.innerHeight - 180);
                        setBottomPanelHeight(newH);
                      };
                      const onMouseUp = () => {
                        window.removeEventListener('mousemove', onMouseMove);
                        window.removeEventListener('mouseup', onMouseUp);
                      };
                      window.addEventListener('mousemove', onMouseMove);
                      window.addEventListener('mouseup', onMouseUp);
                    }}
                  >
                    <div className="w-12 h-0.5 bg-[#475569] rounded-full" />
                  </div>
                )}

                <div
                  className="w-full flex flex-col relative"
                  style={{
                    height: isBottomPanelMaximized ? '100%' : `${bottomPanelHeight}px`,
                  }}
                >
                  <div className="absolute right-3 top-2 z-20 flex items-center gap-1">
                    <button
                      onClick={toggleBottomPanelMaximized}
                      title={isBottomPanelMaximized ? 'Restaurar panel' : 'Maximizar resultados'}
                      className="p-1 rounded bg-[#222b3d] hover:bg-[#2b364c] text-slate-300 hover:text-white transition-colors cursor-pointer"
                    >
                      {isBottomPanelMaximized ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    </button>
                  </div>

                  <DataViewer
                    result={currentTab.result}
                    error={currentTab.error}
                    isRunning={currentTab.isRunning}
                  />
                </div>
              </div>
            </div>
          )}

          {activeView === 'table' && (
            <div className="flex-1 h-full overflow-hidden flex flex-col">
              <DataViewer
                result={currentTab.result}
                error={currentTab.error}
                isRunning={currentTab.isRunning}
              />
            </div>
          )}
        </main>
      </div>

      {/* Bottom Status Bar matching DesignInspiration2.png */}
      <footer className="h-6 bg-white dark:bg-[#181f2c] border-t border-[#e2e8f0] dark:border-[#2b364c] flex items-center justify-between px-3 text-[11px] text-[#64748b] dark:text-[#94a3b8] select-none font-mono">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className={`w-1.5 h-1.5 rounded-full ${activeConnection ? 'bg-emerald-500' : 'bg-slate-400'}`} />
            <span className="font-sans text-[#334155] dark:text-slate-300 font-medium">
              {activeConnection ? activeConnection.name : 'Desconectado'}
            </span>
          </div>
          {activeConnection && (
            <>
              <span className="text-[#cbd5e1] dark:text-[#475569]">|</span>
              <span className="uppercase text-[#7c3aed] dark:text-[#a78bfa] font-semibold">{activeConnection.db_type}</span>
              <span className="text-[#cbd5e1] dark:text-[#475569]">|</span>
              <span>{activeConnection.database}</span>
            </>
          )}
        </div>

        {/* Right Details (matching Ln 17, col 51 Spaces: 4 UTF-8 LF Cursor Tab in DesignInspiration2.png) */}
        <div className="flex items-center gap-3">
          {currentTab.result && (
            <div className="flex items-center gap-1 text-[#334155] dark:text-slate-300">
              <TableIcon className="w-3 h-3 text-[#7c3aed]" />
              <span>{currentTab.result.rows.length} filas</span>
            </div>
          )}
          <span className="text-[#cbd5e1] dark:text-[#475569]">|</span>
          <span>Ln 17, col 51</span>
          <span className="text-[#cbd5e1] dark:text-[#475569]">|</span>
          <span>Spaces: 4</span>
          <span className="text-[#cbd5e1] dark:text-[#475569]">|</span>
          <span>UTF-8</span>
          <span className="text-[#cbd5e1] dark:text-[#475569]">|</span>
          <span>LF</span>
          <span className="text-[#cbd5e1] dark:text-[#475569]">|</span>
          <span className="text-[#7c3aed] dark:text-[#a78bfa] font-semibold">Cursor Tab</span>
        </div>
      </footer>

      {/* Connection Modal */}
      <ConnectionModal
        isOpen={isConnModalOpen}
        onClose={() => setIsConnModalOpen(false)}
        initialConfig={editingConn}
      />

      {/* Troubleshooting Guide Modal */}
      <TroubleshootingModal
        isOpen={isTroubleshootingOpen}
        onClose={() => setIsTroubleshootingOpen(false)}
      />
    </div>
  );
}

export default App;
