import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Database,
  Table as TableIcon,
  Columns,
  Key,
  Code2,
  Eye,
  Search,
  Play,
  Copy,
  Server,
  Trash2,
  Edit2,
  Plus,
} from 'lucide-react';
import { TableInfo } from '../../../types/database';
import { useConnectionStore } from '../../connection/stores/useConnectionStore';
import { useSchemaStore } from '../stores/useSchemaStore';
import { useQueryTabsStore } from '../../query-editor/stores/useQueryTabsStore';
import { useAppStore } from '../../../stores/useAppStore';
import { databaseService } from '../../../services/platform/databaseService';

interface SidebarProps {
  onNewConnection: () => void;
  onEditConnection: () => void;
}

export function Sidebar({ onNewConnection, onEditConnection }: SidebarProps) {
  const connections = useConnectionStore((s) => s.connections);
  const activeConnection = useConnectionStore((s) => s.activeConnection);
  const selectConnection = useConnectionStore((s) => s.selectConnection);
  const deleteConnection = useConnectionStore((s) => s.deleteConnection);

  const schemas = useSchemaStore((s) => s.schemas);
  const isLoadingSchema = useSchemaStore((s) => s.isLoading);
  const filterText = useSchemaStore((s) => s.filterText);
  const setFilterText = useSchemaStore((s) => s.setFilterText);

  const addTab = useQueryTabsStore((s) => s.addTab);
  const setTabRunning = useQueryTabsStore((s) => s.setTabRunning);
  const setTabResult = useQueryTabsStore((s) => s.setTabResult);
  const setTabError = useQueryTabsStore((s) => s.setTabError);

  const sidebarWidth = useAppStore((s) => s.sidebarWidth);

  const [expandedSchemas, setExpandedSchemas] = useState<Record<string, boolean>>({
    public: true,
    dbo: true,
  });
  const [expandedTables, setExpandedTables] = useState<Record<string, boolean>>({});

  const toggleSchema = (name: string) => {
    setExpandedSchemas((prev) => ({ ...prev, [name]: !prev[name] }));
  };

  const toggleTable = (id: string) => {
    setExpandedTables((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const executeQuickQuery = (sql: string, title: string) => {
    const tabId = addTab(sql, title);
    if (!activeConnection) return;

    setTabRunning(tabId, true);
    databaseService
      .executeQuery(activeConnection, sql)
      .then((res) => setTabResult(tabId, res))
      .catch((err) => setTabError(tabId, err instanceof Error ? err.message : String(err)));
  };

  const handleSelectTable100 = (table: TableInfo, e: React.MouseEvent) => {
    e.stopPropagation();
    const isSqlServer = activeConnection?.db_type === 'sqlserver';
    const query = isSqlServer
      ? `SELECT TOP 100 *\nFROM [${table.schema}].[${table.name}];`
      : `SELECT *\nFROM "${table.schema}"."${table.name}"\nLIMIT 100;`;
    executeQuickQuery(query, `Ver: ${table.name}`);
  };

  const handleGenerateSelect = (table: TableInfo, e: React.MouseEvent) => {
    e.stopPropagation();
    const isSqlServer = activeConnection?.db_type === 'sqlserver';
    const cols = table.columns
      .map((c) => (isSqlServer ? `    [${c.name}]` : `    "${c.name}"`))
      .join(',\n');
    const query = isSqlServer
      ? `SELECT\n${cols}\nFROM [${table.schema}].[${table.name}];`
      : `SELECT\n${cols}\nFROM "${table.schema}"."${table.name}";`;
    addTab(query, `SELECT ${table.name}`);
  };

  const handleCopyName = (tableName: string, e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(tableName);
  };

  // Filter schemas/tables
  const filteredSchemas = schemas
    .map((sch) => {
      const q = filterText.toLowerCase();
      const matchedTables = sch.tables.filter(
        (t) => t.name.toLowerCase().includes(q) || sch.name.toLowerCase().includes(q)
      );
      const matchedRoutines = sch.routines.filter(
        (r) => r.name.toLowerCase().includes(q) || sch.name.toLowerCase().includes(q)
      );
      return {
        ...sch,
        tables: matchedTables,
        routines: matchedRoutines,
      };
    })
    .filter((sch) => sch.tables.length > 0 || sch.routines.length > 0 || filterText === '');

  return (
    <aside
      style={{ width: sidebarWidth }}
      className="h-full bg-[#181f2c] border-r border-[#2b364c] flex flex-col shrink-0 text-xs select-none"
    >
      {/* Connections Dropdown Selector */}
      <div className="p-3 border-b border-[#2b364c] bg-[#1a2232]/80">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-[#94a3b8] uppercase tracking-wider flex items-center gap-1.5">
            <Server className="w-3.5 h-3.5 text-[#4dc0b5]" />
            <span>Conexión</span>
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={onNewConnection}
              title="Nueva Conexión"
              className="p-1 rounded hover:bg-[#222b3d] text-[#94a3b8] hover:text-[#4dc0b5] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            {activeConnection && (
              <>
                <button
                  onClick={onEditConnection}
                  title="Editar Conexión Activa"
                  className="p-1 rounded hover:bg-[#222b3d] text-[#94a3b8] hover:text-white transition-colors cursor-pointer"
                >
                  <Edit2 className="w-3 h-3" />
                </button>
                <button
                  onClick={() => deleteConnection(activeConnection.id)}
                  title="Eliminar Conexión"
                  className="p-1 rounded hover:bg-[#222b3d] text-[#94a3b8] hover:text-rose-400 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </>
            )}
          </div>
        </div>

        <select
          value={activeConnection?.id || ''}
          onChange={(e) => {
            const found = connections.find((c) => c.id === e.target.value);
            if (found) selectConnection(found);
          }}
          className="w-full bg-[#0f141d] border border-[#2b364c] rounded px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#4dc0b5] cursor-pointer"
        >
          {connections.length === 0 && <option value="">Sin conexiones guardadas</option>}
          {connections.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.db_type.toUpperCase()} - {c.database})
            </option>
          ))}
        </select>
      </div>

      {/* Search / Filter Box */}
      <div className="p-2 border-b border-[#2b364c]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-[#64748b]" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Buscar tablas, columnas o sp..."
            className="w-full bg-[#0f141d] border border-[#2b364c] rounded pl-8 pr-2.5 py-1 text-xs text-white placeholder-[#64748b] focus:outline-none focus:border-[#4dc0b5]"
          />
        </div>
      </div>

      {/* Schema Tree Header */}
      <div className="px-3 py-1.5 bg-[#141b27] border-b border-[#2b364c] flex items-center justify-between text-[11px] text-[#94a3b8] font-semibold">
        <span>EXPLORADOR DE ESQUEMA</span>
        {isLoadingSchema && <span className="text-[10px] text-[#4dc0b5] animate-pulse">Cargando...</span>}
      </div>

      {/* Schema Tree Content */}
      <div className="flex-1 overflow-y-auto p-1.5 space-y-1">
        {!activeConnection && (
          <div className="p-4 text-center text-[#64748b]">
            <Database className="w-8 h-8 mx-auto mb-2 opacity-40 text-slate-400" />
            <p className="text-xs">Selecciona o crea una conexión para explorar el esquema.</p>
          </div>
        )}

        {activeConnection && !isLoadingSchema && filteredSchemas.length === 0 && (
          <div className="p-4 text-center text-[#64748b]">
            <p>No se encontraron tablas ni procedimientos en el esquema.</p>
          </div>
        )}

        {filteredSchemas.map((schema) => {
          const isSchemaOpen = expandedSchemas[schema.name] ?? false;

          return (
            <div key={schema.name} className="space-y-0.5">
              {/* Schema Node */}
              <button
                onClick={() => toggleSchema(schema.name)}
                className="w-full flex items-center gap-1.5 px-2 py-1 rounded hover:bg-[#222b3d] text-left text-slate-300 font-medium transition-colors"
              >
                {isSchemaOpen ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[#94a3b8]" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[#94a3b8]" />
                )}
                <Database className="w-3.5 h-3.5 text-[#4dc0b5]" />
                <span className="truncate">{schema.name}</span>
                <span className="ml-auto text-[10px] text-[#64748b] bg-[#222b3d] px-1 rounded">
                  {schema.tables.length}
                </span>
              </button>

              {/* Schema Children */}
              {isSchemaOpen && (
                <div className="ml-3 pl-2 border-l border-[#2b364c] space-y-0.5">
                  {/* Tables and Views */}
                  {schema.tables.map((table) => {
                    const tableId = `${schema.name}.${table.name}`;
                    const isTableOpen = expandedTables[tableId] ?? false;

                    return (
                      <div key={tableId} className="group relative">
                        <div
                          onClick={() => toggleTable(tableId)}
                          className={`flex items-center gap-1.5 px-2 py-1 rounded hover:bg-[#222b3d] cursor-pointer text-slate-300 transition-colors ${
                            isTableOpen ? 'bg-[#222b3d]/60 text-white' : ''
                          }`}
                        >
                          {isTableOpen ? (
                            <ChevronDown className="w-3 h-3 text-[#94a3b8]" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-[#94a3b8]" />
                          )}
                          {table.is_view ? (
                            <Eye className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                          ) : (
                            <TableIcon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          )}
                          <span className="truncate flex-1 font-mono text-[11px]">{table.name}</span>

                          {/* Quick Actions */}
                          <div className="opacity-0 group-hover:opacity-100 flex items-center gap-1">
                            <button
                              onClick={(e) => handleSelectTable100(table, e)}
                              title="Ver primeras 100 filas"
                              className="p-0.5 hover:bg-[#4dc0b5]/20 hover:text-[#4dc0b5] rounded text-slate-400 cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-current" />
                            </button>
                            <button
                              onClick={(e) => handleGenerateSelect(table, e)}
                              title="Generar SELECT"
                              className="p-0.5 hover:bg-[#4dc0b5]/20 hover:text-[#4dc0b5] rounded text-slate-400 cursor-pointer"
                            >
                              <Code2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={(e) => handleCopyName(table.name, e)}
                              title="Copiar nombre"
                              className="p-0.5 hover:bg-[#4dc0b5]/20 hover:text-[#4dc0b5] rounded text-slate-400 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        {/* Columns Tree */}
                        {isTableOpen && (
                          <div className="ml-4 pl-2 border-l border-[#2b364c]/70 space-y-0.5 my-0.5">
                            {table.columns.map((col) => (
                              <div
                                key={col.name}
                                className="flex items-center gap-1.5 px-1.5 py-0.5 rounded text-[11px] text-slate-300 hover:bg-[#222b3d]/50"
                              >
                                {col.is_primary_key ? (
                                  <Key className="w-3 h-3 text-amber-400 shrink-0" />
                                ) : (
                                  <Columns className="w-3 h-3 text-[#64748b] shrink-0" />
                                )}
                                <span
                                  className={`truncate font-mono ${
                                    col.is_primary_key ? 'text-amber-200 font-semibold' : ''
                                  }`}
                                >
                                  {col.name}
                                </span>
                                <span className="ml-auto text-[10px] text-[#64748b] font-mono">
                                  {col.data_type}
                                  {col.is_nullable ? '?' : ''}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {/* Stored Procedures / Routines */}
                  {schema.routines.length > 0 && (
                    <div className="pt-1">
                      <div className="text-[10px] uppercase font-semibold text-[#64748b] px-2 py-0.5">
                        Procedimientos ({schema.routines.length})
                      </div>
                      {schema.routines.map((routine) => (
                        <div
                          key={routine.name}
                          className="flex items-center gap-1.5 px-2 py-1 rounded text-slate-300 hover:bg-[#222b3d] cursor-pointer text-[11px]"
                          onClick={() => {
                            const isSqlServer = activeConnection?.db_type === 'sqlserver';
                            const execSql = isSqlServer
                              ? `EXEC [${schema.name}].[${routine.name}];`
                              : `CALL "${schema.name}"."${routine.name}"();`;
                            addTab(execSql, `EXEC ${routine.name}`);
                          }}
                        >
                          <Code2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
                          <span className="truncate font-mono">{routine.name}</span>
                          <span className="ml-auto text-[9px] text-[#64748b] uppercase">
                            {routine.routine_type}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}

