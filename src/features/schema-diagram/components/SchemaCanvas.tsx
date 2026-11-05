import React, { useState } from 'react';
import {
  Table as TableIcon,
  MoreVertical,
  Plus,
  Edit3,
  Eye,
  Copy,
  Flag,
  EyeOff,
  Trash2,
  X,
  FileText,
  Sliders,
} from 'lucide-react';
import { TableInfo } from '../../../types/database';
import { useSchemaStore } from '../../schema-explorer/stores/useSchemaStore';
import { useQueryTabsStore } from '../../query-editor/stores/useQueryTabsStore';
import { useAppStore } from '../../../stores/useAppStore';
import { databaseService } from '../../../services/platform/databaseService';
import { useConnectionStore } from '../../connection/stores/useConnectionStore';

export function SchemaCanvas() {
  const schemas = useSchemaStore((s) => s.schemas);
  const activeConnection = useConnectionStore((s) => s.activeConnection);
  const addTab = useQueryTabsStore((s) => s.addTab);
  const setTabRunning = useQueryTabsStore((s) => s.setTabRunning);
  const setTabResult = useQueryTabsStore((s) => s.setTabResult);
  const setTabError = useQueryTabsStore((s) => s.setTabError);
  const setActiveView = useAppStore((s) => s.setActiveView);
  const setSelectedTableForDetails = useAppStore((s) => s.setSelectedTableForDetails);
  const selectedTable = useAppStore((s) => s.selectedTableForDetails);
  const isRightPanelOpen = useAppStore((s) => s.isRightPanelOpen);
  const setIsRightPanelOpen = useAppStore((s) => s.setIsRightPanelOpen);

  // Context menu state
  const [activeMenuTable, setActiveMenuTable] = useState<string | null>('dbo.Customer');

  // Sample or real tables
  const realTables = schemas.flatMap((s) => s.tables);

  // Fallback demo tables if no database is connected yet, so the UI matches DesignInspiration.png identically out of the box
  const demoTables: TableInfo[] = [
    {
      schema: 'dbo',
      name: 'Customer',
      is_view: false,
      foreign_keys: [],
      columns: [
        { name: 'plan_id', data_type: 'Integer', is_nullable: false, is_primary_key: true },
        { name: 'name', data_type: 'Character', is_nullable: false, is_primary_key: false },
        { name: 'createdAt', data_type: 'Timestamp', is_nullable: false, is_primary_key: false },
        { name: 'creation_date', data_type: 'Date', is_nullable: true, is_primary_key: false },
        { name: 'version', data_type: 'Integer', is_nullable: true, is_primary_key: false },
      ],
    },
    {
      schema: 'dbo',
      name: 'OrderItem',
      is_view: false,
      foreign_keys: [],
      columns: [
        { name: 'subscription_id', data_type: 'Character', is_nullable: false, is_primary_key: true },
        { name: 'plan_id', data_type: 'Integer', is_nullable: false, is_primary_key: false },
        { name: 'integration_id', data_type: 'Numeric', is_nullable: true, is_primary_key: false },
        { name: 'createdAt', data_type: 'Integer', is_nullable: true, is_primary_key: false },
        { name: 'monthly price', data_type: 'Numeric', is_nullable: true, is_primary_key: false },
      ],
    },
    {
      schema: 'dbo',
      name: 'Supplies',
      is_view: false,
      foreign_keys: [],
      columns: [
        { name: 'item_id', data_type: 'Character', is_nullable: false, is_primary_key: true },
        { name: 'plan_id', data_type: 'Integer', is_nullable: false, is_primary_key: false },
        { name: 'monthly price', data_type: 'Numeric', is_nullable: true, is_primary_key: false },
        { name: 'createdAt', data_type: 'Integer', is_nullable: true, is_primary_key: false },
        { name: 'integration_id', data_type: 'Numeric', is_nullable: true, is_primary_key: false },
      ],
    },
    {
      schema: 'dbo',
      name: 'Users',
      is_view: false,
      foreign_keys: [],
      columns: [
        { name: 'user_id', data_type: 'Integer', is_nullable: false, is_primary_key: true },
        { name: 'first_name', data_type: 'Character', is_nullable: false, is_primary_key: false },
        { name: 'last_name', data_type: 'Numeric', is_nullable: true, is_primary_key: false },
        { name: 'integration_id', data_type: 'Numeric', is_nullable: true, is_primary_key: false },
        { name: 'createdAt', data_type: 'Integer', is_nullable: true, is_primary_key: false },
      ],
    },
  ];

  const displayTables = realTables.length > 0 ? realTables : demoTables;

  const handleOpenDataPreview = (table: TableInfo, e: React.MouseEvent) => {
    e.stopPropagation();
    setActiveMenuTable(null);
    const isSqlServer = activeConnection?.db_type === 'sqlserver';
    const sql = isSqlServer
      ? `SELECT TOP 100 *\nFROM [${table.schema}].[${table.name}];`
      : `SELECT *\nFROM "${table.schema}"."${table.name}"\nLIMIT 100;`;

    const tabId = addTab(sql, `Preview: ${table.name}`);
    setActiveView('table');

    if (activeConnection) {
      setTabRunning(tabId, true);
      databaseService
        .executeQuery(activeConnection, sql)
        .then((res) => setTabResult(tabId, res))
        .catch((err) => setTabError(tabId, err instanceof Error ? err.message : String(err)));
    }
  };

  const handleSelectTableNode = (table: TableInfo) => {
    setSelectedTableForDetails(table);
  };

  return (
    <div className="flex-1 h-full flex flex-col relative overflow-hidden bg-[#f8fafc] dark:bg-[#0b0f19] transition-colors">
      {/* Top Tabs Bar over Canvas matching DesignInspiration.png */}
      <div className="h-10 px-4 flex items-center justify-between border-b border-[#e2e8f0] dark:border-[#2b364c] bg-white dark:bg-[#181f2c] select-none shrink-0 z-10">
        <div className="flex items-center gap-2">
          {/* Active Tab 1: CustomerName */}
          <div className="flex items-center gap-2 px-3 py-1 rounded-lg bg-[#f1f5f9] dark:bg-[#222b3d] border border-[#e2e8f0] dark:border-[#2b364c] text-xs font-medium text-[#0f172a] dark:text-white cursor-pointer shadow-2xs">
            <TableIcon className="w-3.5 h-3.5 text-[#6366f1]" />
            <span>CustomerName</span>
            <button className="p-0.5 hover:bg-[#e2e8f0] dark:hover:bg-[#334155] rounded-full text-[#64748b] hover:text-black dark:hover:text-white">
              <X className="w-3 h-3" />
            </button>
          </div>

          {/* Active Tab 2: pubspec.lock */}
          <div className="flex items-center gap-2 px-3 py-1 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#222b3d]/50 text-xs text-[#64748b] dark:text-[#94a3b8] cursor-pointer">
            <FileText className="w-3.5 h-3.5" />
            <span>pubspec.lock</span>
            <button className="p-0.5 hover:bg-[#e2e8f0] dark:hover:bg-[#334155] rounded-full text-[#94a3b8]">
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        <button className="p-1 text-[#64748b] hover:text-[#0f172a] dark:text-[#94a3b8] dark:hover:text-white cursor-pointer">
          <MoreVertical className="w-4 h-4" />
        </button>
      </div>

      {/* Main Canvas with Dot-Grid & Relationship Diagram Nodes */}
      <div className="flex-1 flex overflow-hidden relative">
        <div
          className="flex-1 h-full canvas-dot-grid overflow-auto p-12 relative flex items-start justify-center min-w-[900px] min-h-[700px]"
          onClick={() => setActiveMenuTable(null)}
        >
          {/* SVG Connection Lines connecting the tables matching DesignInspiration.png */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-0">
            {/* Line 1: Customer to Supplies */}
            <path
              d="M 450 170 L 630 170"
              fill="none"
              stroke="#7c3aed"
              strokeWidth="2"
              strokeDasharray="none"
            />
            <polygon points="630,170 622,165 622,175" fill="#7c3aed" />

            {/* Line 2: Supplies to Users */}
            <path
              d="M 720 300 L 720 350 L 720 380"
              fill="none"
              stroke="#7c3aed"
              strokeWidth="2"
            />
            <polygon points="720,380 715,372 725,372" fill="#7c3aed" />

            {/* Line 3: OrderItem to Users */}
            <path
              d="M 450 500 L 580 500 L 580 460 L 630 460"
              fill="none"
              stroke="#7c3aed"
              strokeWidth="2"
            />
            <polygon points="630,460 622,455 622,465" fill="#7c3aed" />
          </svg>

          {/* Canvas Nodes Container */}
          <div className="relative w-full max-w-5xl h-[650px] z-10">
            {/* 1. Main Table Node: dbo.Customer */}
            {displayTables[0] && (
              <div
                className="absolute left-32 top-8 w-72"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectTableNode(displayTables[0]);
                }}
              >
                {/* Floating Purple Trigger Badge */}
                <div className="flex justify-start ml-4 mb-[-8px] z-20 relative">
                  <span className="px-3 py-0.5 rounded-full bg-[#6366f1] text-white text-[11px] font-semibold shadow-xs">
                    trigger
                  </span>
                </div>

                {/* Table Card Body */}
                <div className="bg-white dark:bg-[#181f2c] rounded-2xl border-2 border-[#7c3aed] shadow-lg p-4 relative transition-all">
                  {/* Card Header */}
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="text-sm font-bold text-[#0f172a] dark:text-white">
                        {displayTables[0].schema}.{displayTables[0].name}
                      </h4>
                      <p className="text-[10px] text-[#94a3b8] font-mono mt-0.5">
                        Node ID : Ka625-81710-87gf-9271d
                      </p>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveMenuTable(
                          activeMenuTable === `${displayTables[0].schema}.${displayTables[0].name}`
                            ? null
                            : `${displayTables[0].schema}.${displayTables[0].name}`
                        );
                      }}
                      className="p-1 rounded-md text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] cursor-pointer"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Context Action Menu (matching DesignInspiration.png exact popup) */}
                  {activeMenuTable === `${displayTables[0].schema}.${displayTables[0].name}` && (
                    <div
                      className="absolute right-[-140px] top-12 w-64 bg-white dark:bg-[#1e293b] rounded-2xl shadow-2xl border border-[#e2e8f0] dark:border-[#334155] p-2 z-50 text-xs animate-in fade-in zoom-in-95 duration-150"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="space-y-0.5">
                        <button
                          onClick={(e) => handleOpenDataPreview(displayTables[0], e)}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#283548] text-[#0f172a] dark:text-white font-medium cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5">
                            <Edit3 className="w-4 h-4 text-[#64748b]" />
                            <span>Edit</span>
                          </div>
                          <span className="text-[10px] bg-black text-white px-2 py-0.5 rounded-md font-mono">
                            Enter
                          </span>
                        </button>

                        <button
                          onClick={(e) => handleOpenDataPreview(displayTables[0], e)}
                          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#283548] text-[#0f172a] dark:text-white font-medium cursor-pointer"
                        >
                          <Eye className="w-4 h-4 text-[#64748b]" />
                          <span>+ Data Preview</span>
                        </button>

                        <button className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#283548] text-[#0f172a] dark:text-white font-medium cursor-pointer">
                          <div className="flex items-center gap-2.5">
                            <Sliders className="w-4 h-4 text-[#64748b]" />
                            <span>Add to column</span>
                          </div>
                          <span className="text-[10px] text-[#94a3b8] font-mono">Insert</span>
                        </button>

                        <button className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#283548] text-[#0f172a] dark:text-white font-medium cursor-pointer">
                          <Copy className="w-4 h-4 text-[#64748b]" />
                          <span>Copy Link</span>
                        </button>

                        <button className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#283548] text-[#0f172a] dark:text-white font-medium cursor-pointer">
                          <Flag className="w-4 h-4 text-[#64748b]" />
                          <span>Add Flag</span>
                        </button>

                        <button className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#283548] text-[#0f172a] dark:text-white font-medium cursor-pointer">
                          <EyeOff className="w-4 h-4 text-[#64748b]" />
                          <span>Hide</span>
                        </button>

                        <button className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-medium cursor-pointer border-t border-[#f1f5f9] dark:border-[#334155] mt-1 pt-2">
                          <div className="flex items-center gap-2.5">
                            <Trash2 className="w-4 h-4" />
                            <span>Delete</span>
                          </div>
                          <span className="text-[10px] text-[#94a3b8] font-mono">Del</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Columns List (matching DesignInspiration.png items) */}
                  <div className="space-y-1.5 my-2">
                    {displayTables[0].columns.slice(0, 5).map((col) => (
                      <div
                        key={col.name}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0]/60 dark:border-[#2b364c]/50 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[#94a3b8] text-[10px] font-mono">⠿</span>
                          <span className="font-mono text-[#6366f1] text-[11px] font-bold">
                            {col.data_type.toLowerCase().includes('int') || col.data_type.toLowerCase().includes('num') ? '#' : 'T'}
                          </span>
                          <span className="font-mono text-[#334155] dark:text-slate-200 text-[11px]">
                            {col.name}
                          </span>
                        </div>

                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-[#222b3d] text-[#64748b] dark:text-slate-300 font-mono shadow-2xs border border-[#e2e8f0]/60 dark:border-transparent">
                          {col.data_type}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Bottom Button inside Card */}
                  <button className="w-full mt-2 py-1.5 px-3 rounded-lg border border-dashed border-[#cbd5e1] dark:border-[#334155] text-[11px] text-[#64748b] dark:text-[#94a3b8] hover:border-[#7c3aed] hover:text-[#7c3aed] transition-colors flex items-center justify-center gap-1.5 cursor-pointer">
                    <Plus className="w-3.5 h-3.5" />
                    <span>Select an app</span>
                  </button>
                </div>
              </div>
            )}

            {/* 2. Secondary Table Node: dbo.Supplies */}
            {displayTables[2] && (
              <div
                className="absolute right-20 top-20 w-72"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectTableNode(displayTables[2]);
                }}
              >
                <div className="bg-white dark:bg-[#181f2c] rounded-2xl border border-[#e2e8f0] dark:border-[#2b364c] shadow-sm p-4 relative hover:border-[#7c3aed] transition-all">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="text-sm font-bold text-[#0f172a] dark:text-white">
                        {displayTables[2].schema}.{displayTables[2].name}
                      </h4>
                      <p className="text-[10px] text-[#94a3b8] font-mono mt-0.5">
                        Node ID : 9171H-81710-87gf-9271d
                      </p>
                    </div>
                    <button className="p-1 text-[#64748b]">
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-1.5 my-2">
                    {displayTables[2].columns.slice(0, 4).map((col) => (
                      <div
                        key={col.name}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0]/60 dark:border-[#2b364c]/50 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[#6366f1] text-[11px] font-bold">
                            {col.data_type.toLowerCase().includes('int') || col.data_type.toLowerCase().includes('num') ? '#' : 'T'}
                          </span>
                          <span className="font-mono text-[#334155] dark:text-slate-200 text-[11px]">
                            {col.name}
                          </span>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-[#222b3d] text-[#64748b] dark:text-slate-300 font-mono">
                          {col.data_type}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Integration Pill matching Zendesk in DesignInspiration.png */}
                  <div className="mt-3 pt-2 border-t border-[#f1f5f9] dark:border-[#2b364c] flex items-center gap-2 text-xs font-semibold text-[#0f172a] dark:text-white">
                    <span className="w-4 h-4 bg-emerald-500 rounded flex items-center justify-center text-white text-[9px] font-bold">Z</span>
                    <span>Zendesk</span>
                  </div>
                </div>
              </div>
            )}

            {/* 3. Third Table Node: dbo.OrderItem */}
            {displayTables[1] && (
              <div
                className="absolute left-36 bottom-6 w-72"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectTableNode(displayTables[1]);
                }}
              >
                <div className="bg-white dark:bg-[#181f2c] rounded-2xl border border-[#e2e8f0] dark:border-[#2b364c] shadow-sm p-4 relative hover:border-[#7c3aed] transition-all">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="text-sm font-bold text-[#0f172a] dark:text-white">
                        {displayTables[1].schema}.{displayTables[1].name}
                      </h4>
                      <p className="text-[10px] text-[#94a3b8] font-mono mt-0.5">
                        Node ID : 9171H-81710-87gf-9271d
                      </p>
                    </div>
                    <button className="p-1 text-[#64748b]">
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-1.5 my-2">
                    {displayTables[1].columns.slice(0, 4).map((col) => (
                      <div
                        key={col.name}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0]/60 dark:border-[#2b364c]/50 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[#6366f1] text-[11px] font-bold">
                            {col.data_type.toLowerCase().includes('int') || col.data_type.toLowerCase().includes('num') ? '#' : 'T'}
                          </span>
                          <span className="font-mono text-[#334155] dark:text-slate-200 text-[11px]">
                            {col.name}
                          </span>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-[#222b3d] text-[#64748b] dark:text-slate-300 font-mono">
                          {col.data_type}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Integration Pill matching Slack in DesignInspiration2.png */}
                  <div className="mt-3 pt-2 border-t border-[#f1f5f9] dark:border-[#2b364c] flex items-center justify-between text-xs text-[#0f172a] dark:text-white font-medium">
                    <div className="flex items-center gap-1.5">
                      <span className="w-3.5 h-3.5 rounded bg-amber-500 inline-block" />
                      <span>Slack</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4. Fourth Table Node: dbo.Users */}
            {displayTables[3] && (
              <div
                className="absolute right-24 bottom-2 w-72"
                onClick={(e) => {
                  e.stopPropagation();
                  handleSelectTableNode(displayTables[3]);
                }}
              >
                <div className="bg-white dark:bg-[#181f2c] rounded-2xl border border-[#e2e8f0] dark:border-[#2b364c] shadow-sm p-4 relative hover:border-[#7c3aed] transition-all">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h4 className="text-sm font-bold text-[#0f172a] dark:text-white">
                        {displayTables[3].schema}.{displayTables[3].name}
                      </h4>
                      <p className="text-[10px] text-[#94a3b8] font-mono mt-0.5">
                        Node ID : 9171H-81710-87gf-9271d
                      </p>
                    </div>
                    <button className="p-1 text-[#64748b]">
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-1.5 my-2">
                    {displayTables[3].columns.slice(0, 4).map((col) => (
                      <div
                        key={col.name}
                        className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0]/60 dark:border-[#2b364c]/50 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[#6366f1] text-[11px] font-bold">
                            {col.data_type.toLowerCase().includes('int') || col.data_type.toLowerCase().includes('num') ? '#' : 'T'}
                          </span>
                          <span className="font-mono text-[#334155] dark:text-slate-200 text-[11px]">
                            {col.name}
                          </span>
                        </div>
                        <span className="text-[10px] px-2 py-0.5 rounded-md bg-white dark:bg-[#222b3d] text-[#64748b] dark:text-slate-300 font-mono">
                          {col.data_type}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Input field matching Insert Url in DesignInspiration2.png */}
                  <div className="mt-3">
                    <input
                      type="text"
                      placeholder="Insert Url"
                      readOnly
                      className="w-full bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0] dark:border-[#2b364c] rounded-lg px-2.5 py-1 text-[11px] text-[#64748b]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Inspector Panel (matching DesignInspiration2.png) */}
        {isRightPanelOpen && selectedTable && (
          <aside className="w-80 h-full bg-white dark:bg-[#181f2c] border-l border-[#e2e8f0] dark:border-[#2b364c] flex flex-col p-4 text-xs select-none shrink-0 z-20 animate-in slide-in-from-right-4 duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-[#e2e8f0] dark:border-[#2b364c]">
              <span className="text-[11px] font-semibold text-[#64748b] dark:text-[#94a3b8] uppercase tracking-wider">
                Propiedades
              </span>
              <button
                onClick={() => setIsRightPanelOpen(false)}
                className="p-1 hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] rounded text-[#64748b]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-4">
              <div>
                <label className="text-[11px] text-[#64748b] block mb-1">Title</label>
                <input
                  type="text"
                  readOnly
                  value={`${selectedTable.schema}.${selectedTable.name}`}
                  className="w-full bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0] dark:border-[#2b364c] rounded-lg px-3 py-1.5 text-xs text-[#0f172a] dark:text-white font-medium"
                />
              </div>

              <div>
                <label className="text-[11px] text-[#64748b] block mb-1">Node ID</label>
                <p className="text-[11px] font-mono text-[#64748b] bg-[#f8fafc] dark:bg-[#0f141d] p-2 rounded-lg border border-[#e2e8f0] dark:border-[#2b364c]">
                  ka625-81710-87gf-9271d
                </p>
              </div>

              <div>
                <label className="text-[11px] text-[#64748b] block mb-1">Description</label>
                <textarea
                  readOnly
                  rows={2}
                  value="Address the issue in the summary, update the documentation."
                  className="w-full bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0] dark:border-[#2b364c] rounded-lg p-2.5 text-[11px] text-[#334155] dark:text-slate-300 resize-none"
                />
              </div>

              <div className="space-y-2 pt-2 border-t border-[#e2e8f0] dark:border-[#2b364c]">
                <label className="text-[11px] font-semibold text-[#64748b] uppercase tracking-wider block">
                  VALUE
                </label>

                <div className="flex items-center justify-between p-2 rounded-lg bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0] dark:border-[#2b364c]">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-[#7c3aed]" />
                    <span className="text-[11px] font-medium text-[#0f172a] dark:text-white">Default Value</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#64748b]">&#123; &#125; output</span>
                </div>

                <div className="flex items-center justify-between p-2 rounded-lg bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0] dark:border-[#2b364c]">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-slate-400" />
                    <span className="text-[11px] text-[#64748b]">Fallback Values</span>
                  </div>
                  <span className="text-[10px] font-mono text-[#64748b]">&#123; &#125; mark</span>
                </div>
              </div>

              <div className="pt-2">
                <button
                  onClick={(e) => handleOpenDataPreview(selectedTable, e)}
                  className="w-full py-2 bg-[#7c3aed] hover:bg-[#6d28d9] text-white rounded-xl font-semibold transition-colors flex items-center justify-center gap-2 shadow-xs cursor-pointer"
                >
                  <Eye className="w-4 h-4" />
                  <span>Ver Datos de la Tabla</span>
                </button>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
