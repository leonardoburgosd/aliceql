import { useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  FolderPlus,
  FilePlus,
  Table as TableIcon,
  Columns,
  Key,
  Folder,
  Code2,
  FileCode,
  FileText,
  Flame,
  Settings,
  Edit2,
} from 'lucide-react';
import { TableInfo } from '../../../types/database';
import { useConnectionStore } from '../../connection/stores/useConnectionStore';
import { useSchemaStore } from '../stores/useSchemaStore';
import { useAppStore } from '../../../stores/useAppStore';
import { cn } from '../../../utils/cn';

interface SidebarProps {
  onNewConnection: () => void;
  onEditConnection: () => void;
}

export function Sidebar({ onNewConnection, onEditConnection }: SidebarProps) {
  const connections = useConnectionStore((s) => s.connections);
  const activeConnection = useConnectionStore((s) => s.activeConnection);
  const selectConnection = useConnectionStore((s) => s.selectConnection);

  const schemas = useSchemaStore((s) => s.schemas);
  const isLoadingSchema = useSchemaStore((s) => s.isLoading);
  const sidebarWidth = useAppStore((s) => s.sidebarWidth);
  const setSelectedTableForDetails = useAppStore((s) => s.setSelectedTableForDetails);
  const selectedTable = useAppStore((s) => s.selectedTableForDetails);

  const [expandedTablesGroup, setExpandedTablesGroup] = useState(true);
  const [expandedFunctionsGroup, setExpandedFunctionsGroup] = useState(false);
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({
    'dbo.Customer': true,
    'public.users': true,
  });

  const toggleTable = (id: string) => {
    setExpandedTables((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleSelectTable = (table: TableInfo) => {
    setSelectedTableForDetails(table);
  };

  // Flatten tables and routines across schemas
  const allTables: TableInfo[] = schemas.flatMap((s) => s.tables);
  const allRoutines = schemas.flatMap((s) => s.routines);

  return (
    <aside
      style={{ width: sidebarWidth }}
      className="h-full bg-white dark:bg-[#181f2c] border-r border-[#e2e8f0] dark:border-[#2b364c] flex flex-col shrink-0 text-xs select-none transition-colors"
    >
      {/* Top Project Selector matching DesignInspiration.png (.cansaas-project2.0) */}
      <div className="px-3 py-2.5 border-b border-[#e2e8f0] dark:border-[#2b364c] flex items-center justify-between">
        <div className="flex items-center gap-1.5 min-w-0 flex-1">
          <ChevronDown className="w-3.5 h-3.5 text-[#64748b] dark:text-[#94a3b8] shrink-0" />
          <select
            value={activeConnection?.id || ''}
            onChange={(e) => {
              const found = connections.find((c) => c.id === e.target.value);
              if (found) selectConnection(found);
            }}
            className="bg-transparent font-medium text-[12px] text-[#0f172a] dark:text-white truncate outline-none cursor-pointer flex-1"
          >
            {connections.length === 0 && <option value="">.cansaas-project2.0</option>}
            {connections.map((c) => (
              <option key={c.id} value={c.id} className="bg-white dark:bg-[#181f2c] text-[#0f172a] dark:text-white">
                .{c.name.toLowerCase().replace(/\s+/g, '-')} ({c.db_type})
              </option>
            ))}
          </select>
        </div>

        {/* Quick Action Icons at top of sidebar */}
        <div className="flex items-center gap-1 shrink-0 text-[#64748b] dark:text-[#94a3b8]">
          <button
            onClick={onNewConnection}
            title="Nueva Carpeta / Conexión"
            className="p-1 hover:text-[#0f172a] dark:hover:text-white hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] rounded cursor-pointer transition-colors"
          >
            <FolderPlus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onNewConnection}
            title="Nuevo Archivo / Tabla"
            className="p-1 hover:text-[#0f172a] dark:hover:text-white hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] rounded cursor-pointer transition-colors"
          >
            <FilePlus className="w-3.5 h-3.5" />
          </button>
          {activeConnection && (
            <button
              onClick={onEditConnection}
              title="Editar Conexión"
              className="p-1 hover:text-[#0f172a] dark:hover:text-white hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] rounded cursor-pointer transition-colors"
            >
              <Edit2 className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Main File & Schema Tree */}
      <div className="flex-1 overflow-y-auto px-1.5 py-2 space-y-0.5 font-normal text-[#334155] dark:text-slate-300">
        {/* Loading Indicator */}
        {isLoadingSchema && (
          <div className="px-3 py-2 text-[11px] text-[#7c3aed] flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#7c3aed] animate-pulse" />
            <span>Cargando esquema...</span>
          </div>
        )}

        {/* Tables Group (matching DesignInspiration.png) */}
        <div>
          <button
            onClick={() => setExpandedTablesGroup(!expandedTablesGroup)}
            className="w-full flex items-center gap-1.5 px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-left font-medium transition-colors cursor-pointer"
          >
            {expandedTablesGroup ? (
              <ChevronDown className="w-3 h-3 text-[#64748b]" />
            ) : (
              <ChevronRight className="w-3 h-3 text-[#64748b]" />
            )}
            <span className="text-[12px] text-[#0f172a] dark:text-white">Tables</span>
            <span className="ml-auto text-[10px] text-[#94a3b8] px-1 rounded">
              {allTables.length}
            </span>
          </button>

          {expandedTablesGroup && (
            <div className="ml-3 pl-1.5 border-l border-[#e2e8f0] dark:border-[#2b364c]/60 space-y-0.5 mt-0.5">
              {allTables.map((table) => {
                const tableId = `${table.schema}.${table.name}`;
                const isTableOpen = expandedTables[tableId] ?? false;
                const isSelected = selectedTable?.name === table.name && selectedTable?.schema === table.schema;

                return (
                  <div key={tableId} className="space-y-0.5">
                    {/* Table Item */}
                    <div
                      onClick={() => {
                        toggleTable(tableId);
                        handleSelectTable(table);
                      }}
                      className={cn(
                        'flex items-center gap-1.5 px-2 py-1 rounded-md cursor-pointer transition-colors text-[11px]',
                        isSelected
                          ? 'bg-[#f1f5f9] dark:bg-[#222b3d] text-[#7c3aed] dark:text-[#a78bfa] font-semibold'
                          : 'hover:bg-[#f8fafc] dark:hover:bg-[#1e293b] text-[#334155] dark:text-slate-300'
                      )}
                    >
                      {isTableOpen ? (
                        <ChevronDown className="w-3 h-3 text-[#94a3b8]" />
                      ) : (
                        <ChevronRight className="w-3 h-3 text-[#94a3b8]" />
                      )}
                      <TableIcon className="w-3.5 h-3.5 text-[#6366f1] shrink-0" />
                      <span className="truncate">{table.schema}.{table.name}</span>
                    </div>

                    {/* Columns Tree (matching DesignInspiration.png › columns › CustomerName) */}
                    {isTableOpen && (
                      <div className="ml-3.5 pl-1.5 border-l border-[#e2e8f0] dark:border-[#2b364c]/60 space-y-0.5">
                        <div className="flex items-center gap-1 px-1.5 py-0.5 text-[10px] text-[#94a3b8] font-mono">
                          <ChevronDown className="w-2.5 h-2.5" />
                          <span>columns</span>
                        </div>
                        {table.columns.map((col) => (
                          <div
                            key={col.name}
                            className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] text-[#475569] dark:text-slate-400 hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] cursor-pointer"
                          >
                            {col.is_primary_key ? (
                              <Key className="w-3 h-3 text-amber-500 shrink-0" />
                            ) : (
                              <Columns className="w-3 h-3 text-[#94a3b8] shrink-0" />
                            )}
                            <span className="truncate font-mono">{col.name}</span>
                            <span className="ml-auto text-[9px] text-[#94a3b8] font-mono">
                              {col.data_type}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Project Files (Mock visual assets matching DesignInspiration.png) */}
        <div className="pt-1.5 space-y-0.5 text-[11px]">
          <div className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-[#475569] dark:text-slate-400 cursor-pointer">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            <span>.gitignore</span>
          </div>

          <div className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-[#475569] dark:text-slate-400 cursor-pointer">
            <FileCode className="w-3.5 h-3.5 text-sky-500" />
            <span>build.gradle</span>
          </div>

          <div className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-[#475569] dark:text-slate-400 cursor-pointer">
            <Settings className="w-3.5 h-3.5 text-[#64748b]" />
            <span>gradle.properties</span>
          </div>

          <div className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-[#475569] dark:text-slate-400 cursor-pointer">
            <FileText className="w-3.5 h-3.5 text-[#64748b]" />
            <span>settings.gradle</span>
          </div>

          <div className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-[#475569] dark:text-slate-400 cursor-pointer">
            <ChevronRight className="w-3 h-3 text-[#94a3b8]" />
            <Folder className="w-3.5 h-3.5 text-[#64748b]" />
            <span>assets</span>
          </div>

          <div className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-[#475569] dark:text-slate-400 cursor-pointer">
            <span className="w-2 h-2 rotate-45 bg-emerald-500" />
            <span>.inputcolumns</span>
          </div>

          <div className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-[#475569] dark:text-slate-400 cursor-pointer">
            <FileText className="w-3.5 h-3.5 text-[#94a3b8]" />
            <span>pubspec.lock</span>
          </div>

          <div className="flex items-center gap-2 px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-[#475569] dark:text-slate-400 cursor-pointer">
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            <span>firebase.json</span>
          </div>

          {/* Functions / Routines group */}
          {allRoutines.length > 0 && (
            <div>
              <button
                onClick={() => setExpandedFunctionsGroup(!expandedFunctionsGroup)}
                className="w-full flex items-center gap-1.5 px-2 py-1 rounded hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-left font-medium transition-colors cursor-pointer"
              >
                {expandedFunctionsGroup ? (
                  <ChevronDown className="w-3 h-3 text-[#64748b]" />
                ) : (
                  <ChevronRight className="w-3 h-3 text-[#64748b]" />
                )}
                <span>functions ({allRoutines.length})</span>
              </button>

              {expandedFunctionsGroup && (
                <div className="ml-3.5 pl-1.5 border-l border-[#e2e8f0] dark:border-[#2b364c]/60 space-y-0.5">
                  {allRoutines.map((r) => (
                    <div
                      key={r.name}
                      className="flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] text-[#475569] dark:text-slate-400 hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] cursor-pointer"
                    >
                      <Code2 className="w-3 h-3 text-violet-500" />
                      <span className="truncate">{r.name}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom Accordion Sections: TIMELINE and OUTLINE (matching DesignInspiration.png) */}
      <div className="border-t border-[#e2e8f0] dark:border-[#2b364c] bg-[#fafbfc] dark:bg-[#1a2232]">
        <button className="w-full flex items-center gap-2 px-3 py-1.5 text-[10px] font-semibold tracking-wider uppercase text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-left cursor-pointer">
          <ChevronRight className="w-3 h-3" />
          <span>TIMELINE</span>
        </button>
        <button className="w-full flex items-center gap-2 px-3 py-1.5 text-[10px] font-semibold tracking-wider uppercase text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] text-left cursor-pointer border-t border-[#e2e8f0] dark:border-[#2b364c]/50">
          <ChevronRight className="w-3 h-3" />
          <span>OUTLINE</span>
        </button>
      </div>
    </aside>
  );
}
