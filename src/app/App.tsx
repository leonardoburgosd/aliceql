import { useState, useEffect } from 'react';
import { Plus, X, Terminal, Table as TableIcon, Maximize2, Minimize2 } from 'lucide-react';
import { Header } from './layouts/Header';
import { Sidebar } from '../features/schema-explorer';
import { SqlEditor, useQueryTabsStore } from '../features/query-editor';
import { DataViewer } from '../features/data-viewer';
import { ConnectionModal, useConnectionStore } from '../features/connection';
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

  const bottomPanelHeight = useAppStore((s) => s.bottomPanelHeight);
  const setBottomPanelHeight = useAppStore((s) => s.setBottomPanelHeight);
  const isBottomPanelMaximized = useAppStore((s) => s.isBottomPanelMaximized);
  const toggleBottomPanelMaximized = useAppStore((s) => s.toggleBottomPanelMaximized);

  // Modals
  const [isConnModalOpen, setIsConnModalOpen] = useState(false);
  const [editingConn, setEditingConn] = useState<ConnectionConfig | null>(null);
  const [isTroubleshootingOpen, setIsTroubleshootingOpen] = useState(false);

  // Initialize connections on start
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

  return (
    <div className="flex flex-col h-screen w-screen bg-[#0f141d] overflow-hidden">
      {/* Top Header */}
      <Header
        onOpenNewConnection={() => {
          setEditingConn(null);
          setIsConnModalOpen(true);
        }}
        onOpenTroubleshooting={() => setIsTroubleshootingOpen(true)}
      />

      {/* Main Workspace Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar (Schema Explorer) */}
        <Sidebar
          onNewConnection={() => {
            setEditingConn(null);
            setIsConnModalOpen(true);
          }}
          onEditConnection={handleOpenEdit}
        />

        {/* Central & Right Area: Tabs + Editor + Results */}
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
                      ? 'bg-[#0f141d] border-[#4dc0b5] text-white font-medium'
                      : 'border-transparent text-[#94a3b8] hover:text-white hover:bg-[#1a2232]'
                  }`}
                >
                  <Terminal className={`w-3.5 h-3.5 ${isActive ? 'text-[#4dc0b5]' : 'text-slate-500'}`} />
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

          {/* Editor & Results Panels */}
          <div className="flex-1 flex flex-col min-h-0 relative">
            {/* Top: SQL Code Editor */}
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

            {/* Splitter Handle */}
            {!isBottomPanelMaximized && (
              <div
                className="h-1.5 bg-[#141b27] border-y border-[#2b364c] hover:bg-[#4dc0b5]/40 cursor-row-resize transition-colors flex items-center justify-center"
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

            {/* Bottom: Results DataViewer */}
            <div
              className="w-full flex flex-col relative"
              style={{
                height: isBottomPanelMaximized ? '100%' : `${bottomPanelHeight}px`,
              }}
            >
              {/* Maximize Toggle */}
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

          {/* Bottom Status Bar (VS Code Style) */}
          <footer className="h-6 bg-[#181f2c] border-t border-[#2b364c] flex items-center justify-between px-3 text-[11px] text-[#94a3b8] select-none">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1.5 text-slate-300">
                <span className={`w-2 h-2 rounded-full ${activeConnection ? 'bg-emerald-400' : 'bg-slate-500'}`} />
                <span>{activeConnection ? activeConnection.name : 'Desconectado'}</span>
              </div>
              {activeConnection && (
                <>
                  <span className="text-[#64748b]">|</span>
                  <span className="uppercase text-[#4dc0b5] font-semibold">{activeConnection.db_type}</span>
                  <span className="text-[#64748b]">|</span>
                  <span>{activeConnection.database}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              {currentTab.result && (
                <div className="flex items-center gap-1 text-slate-300">
                  <TableIcon className="w-3 h-3 text-[#4dc0b5]" />
                  <span>
                    {currentTab.result.rows.length} filas ({currentTab.result.execution_time_ms} ms)
                  </span>
                </div>
              )}
              <span className="text-[#64748b]">|</span>
              <span>UTF-8</span>
              <span className="text-[#64748b]">|</span>
              <span>SQL</span>
            </div>
          </footer>
        </div>
      </div>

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
