import { Search, Share2, Server, HelpCircle, Plus, Database } from 'lucide-react';
import { useConnectionStore } from '../../features/connection/stores/useConnectionStore';
import { useAppStore } from '../../stores/useAppStore';

interface TopNavbarProps {
  onOpenNewConnection: () => void;
  onOpenTroubleshooting: () => void;
}

export function TopNavbar({
  onOpenNewConnection,
  onOpenTroubleshooting,
}: TopNavbarProps) {
  const activeConnection = useConnectionStore((s) => s.activeConnection);
  const activeView = useAppStore((s) => s.activeView);
  const setActiveView = useAppStore((s) => s.setActiveView);
  const goToListConnections = useAppStore((s) => s.goToListConnections);

  const isConnectionsView = activeView === 'connections';

  return (
    <header className="h-10 border-b border-[#e2e8f0] dark:border-[#2b364c] bg-white dark:bg-[#181f2c] flex items-center justify-between px-3 text-xs select-none shrink-0 z-20 transition-colors">
      {/* Left: Window Native-style Menu (File, Edit, View, Run, Help) */}
      <div className="flex items-center gap-4 text-[#334155] dark:text-[#94a3b8] font-medium text-[12px]">
        <div className="flex items-center gap-3">
          <button className="hover:text-black dark:hover:text-white transition-colors cursor-pointer px-1 py-0.5 rounded">
            File
          </button>
          <button className="hover:text-black dark:hover:text-white transition-colors cursor-pointer px-1 py-0.5 rounded">
            Edit
          </button>
          <button className="hover:text-black dark:hover:text-white transition-colors cursor-pointer px-1 py-0.5 rounded">
            View
          </button>
          <button className="hover:text-black dark:hover:text-white transition-colors cursor-pointer px-1 py-0.5 rounded">
            Run
          </button>
          <button
            onClick={onOpenTroubleshooting}
            className="hover:text-black dark:hover:text-white transition-colors cursor-pointer px-1 py-0.5 rounded"
          >
            Help
          </button>
        </div>
      </div>

      {/* Center: Global Search Pill OR Connections breadcrumb */}
      <div className="flex-1 max-w-md mx-4">
        {isConnectionsView ? (
          /* Connections mode: show simple label pill */
          <div className="flex items-center justify-center gap-2 w-full bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0] dark:border-[#2b364c] rounded-lg px-3 py-1">
            <Database className="w-3.5 h-3.5 text-[#7c3aed]" />
            <span className="text-[11px] font-semibold text-[#7c3aed] dark:text-[#a78bfa]">
              Conexiones de Base de Datos
            </span>
          </div>
        ) : (
          /* Normal mode: connection search pill */
          <div className="relative flex items-center">
            <Search className="w-3.5 h-3.5 absolute left-3 text-[#94a3b8]" />
            <input
              type="text"
              readOnly
              value={activeConnection ? `.${activeConnection.name.toLowerCase().replace(/\s+/g, '-')}` : '⌕ Buscar tablas o proyecto...'}
              placeholder="Buscar..."
              className="w-full bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0] dark:border-[#2b364c] rounded-lg pl-8 pr-3 py-1 text-[11px] text-[#334155] dark:text-slate-200 outline-none focus:border-[#7c3aed] text-center font-mono cursor-pointer transition-colors"
              onClick={onOpenNewConnection}
            />
          </div>
        )}
      </div>

      {/* Right: Actions and Connection Status */}
      <div className="flex items-center gap-2">
        {isConnectionsView ? (
          /* Connections view: only show "go to workspace" shortcut if there's an active connection */
          activeConnection ? (
            <button
              onClick={() => setActiveView('diagram')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#ede9fe] dark:bg-[#7c3aed]/20 text-[#7c3aed] dark:text-[#a78bfa] text-[11px] font-semibold hover:bg-[#ddd6fe] dark:hover:bg-[#7c3aed]/30 transition-colors cursor-pointer"
            >
              <Server className="w-3 h-3" />
              <span>Ir al Workspace</span>
            </button>
          ) : null
        ) : (
          <>
            {/* View Switcher Chips — only when NOT in connections view */}
            <div className="flex items-center bg-[#f1f5f9] dark:bg-[#0f141d] p-0.5 rounded-lg border border-[#e2e8f0] dark:border-[#2b364c]">
              <button
                onClick={() => setActiveView('diagram')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                  activeView === 'diagram'
                    ? 'bg-white dark:bg-[#222b3d] text-[#7c3aed] dark:text-[#a78bfa] shadow-2xs font-semibold'
                    : 'text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8]'
                }`}
              >
                Diagrama
              </button>
              <button
                onClick={() => setActiveView('editor')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                  activeView === 'editor'
                    ? 'bg-white dark:bg-[#222b3d] text-[#7c3aed] dark:text-[#a78bfa] shadow-2xs font-semibold'
                    : 'text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8]'
                }`}
              >
                Editor SQL
              </button>
              <button
                onClick={() => setActiveView('table')}
                className={`px-2 py-0.5 rounded text-[11px] font-medium transition-all cursor-pointer ${
                  activeView === 'table'
                    ? 'bg-white dark:bg-[#222b3d] text-[#7c3aed] dark:text-[#a78bfa] shadow-2xs font-semibold'
                    : 'text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8]'
                }`}
              >
                Visor Datos
              </button>
            </div>

            {/* Active Connection Tag */}
            {activeConnection ? (
              <button
                onClick={() => goToListConnections()}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#f1f5f9] dark:bg-[#222b3d] border border-[#e2e8f0] dark:border-[#2b364c] text-[11px] hover:border-[#7c3aed]/50 transition-colors cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <Server className="w-3 h-3 text-[#64748b]" />
                <span className="font-semibold text-[#0f172a] dark:text-white max-w-[100px] truncate">
                  {activeConnection.name}
                </span>
                <span className="text-[9px] px-1 py-0.2 rounded bg-white dark:bg-[#0f141d] text-[#7c3aed] font-bold uppercase border border-[#e2e8f0] dark:border-transparent">
                  {activeConnection.db_type}
                </span>
              </button>
            ) : (
              <button
                onClick={onOpenNewConnection}
                className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#ede9fe] text-[#7c3aed] text-[11px] font-semibold hover:bg-[#ddd6fe] transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3 stroke-[2.5]" />
                <span>Conectar</span>
              </button>
            )}
          </>
        )}

        <button
          onClick={onOpenNewConnection}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#0f172a] dark:bg-white text-white dark:text-[#0f172a] text-[11px] font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
        >
          <Share2 className="w-3 h-3" />
          <span>Share</span>
        </button>

        <button
          onClick={onOpenTroubleshooting}
          title="Ayuda y Diagnóstico"
          className="p-1 text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:text-white transition-colors cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

