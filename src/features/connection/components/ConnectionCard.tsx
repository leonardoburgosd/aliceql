import { useState } from 'react';
import {
  MoreVertical,
  Play,
  Edit3,
  CheckCircle2,
  Trash2,
  Lock,
  User,
  Hash,
  Globe,
  Loader2,
} from 'lucide-react';
import { ConnectionConfig } from '../../../types/database';
import { useConnectionStore } from '../stores/useConnectionStore';

interface ConnectionCardProps {
  connection: ConnectionConfig;
  isActive: boolean;
  onConnect: (conn: ConnectionConfig) => void;
  onEdit: (conn: ConnectionConfig) => void;
  onDelete: (id: string) => void;
}

export function ConnectionCard({
  connection,
  isActive,
  onConnect,
  onEdit,
  onDelete,
}: ConnectionCardProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const testConnection = useConnectionStore((s) => s.testConnection);
  const isTesting = useConnectionStore((s) => s.isTesting);
  const [localTesting, setLocalTesting] = useState(false);
  const [testStatus, setTestStatus] = useState<{ success: boolean; message: string } | null>(null);

  const handleTest = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsMenuOpen(false);
    setLocalTesting(true);
    setTestStatus(null);
    const ok = await testConnection(connection);
    setLocalTesting(false);
    setTestStatus({
      success: ok,
      message: ok ? 'Conexión verificada con éxito' : 'No se pudo conectar',
    });
    setTimeout(() => setTestStatus(null), 3000);
  };

  const isSqlServer = connection.db_type === 'sqlserver';

  return (
    <div className="relative w-80 group">
      {/* Top Floating Badge matching DesignInspiration.png */}
      <div className="flex justify-between items-center px-4 mb-[-8px] z-20 relative">
        <span
          className={`px-3 py-0.5 rounded-full text-[10px] font-semibold tracking-wide text-white shadow-xs uppercase ${
            isSqlServer ? 'bg-[#7c3aed]' : 'bg-[#0d9488]'
          }`}
        >
          {isSqlServer ? 'SQL Server' : 'PostgreSQL'}
        </span>

        {isActive && (
          <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 border border-emerald-300 dark:border-emerald-700/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-semibold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span>Activa</span>
          </span>
        )}
      </div>

      {/* Main Card Body */}
      <div
        onClick={() => onConnect(connection)}
        className={`bg-white dark:bg-[#181f2c] rounded-2xl p-4 transition-all duration-200 cursor-pointer relative shadow-sm hover:shadow-md ${
          isActive
            ? 'border-2 border-[#7c3aed] ring-2 ring-[#7c3aed]/15'
            : 'border border-[#e2e8f0] dark:border-[#2b364c] hover:border-[#7c3aed]/60'
        }`}
      >
        {/* Header: Title and Options Menu Button */}
        <div className="flex items-start justify-between mb-3 pt-1">
          <div className="min-w-0 pr-2">
            <h3 className="text-sm font-bold text-[#0f172a] dark:text-white truncate">
              {connection.name}
            </h3>
            <p className="text-[11px] font-mono text-[#64748b] dark:text-[#94a3b8] truncate mt-0.5">
              {connection.host}:{connection.port} / {connection.database || 'default'}
            </p>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsMenuOpen(!isMenuOpen);
            }}
            className="p-1 rounded-md text-[#64748b] hover:text-[#0f172a] hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] dark:hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <MoreVertical className="w-4 h-4" />
          </button>
        </div>

        {/* Floating Context Menu matching DesignInspiration.png */}
        {isMenuOpen && (
          <div
            className="absolute right-2 top-12 w-56 bg-white dark:bg-[#1e293b] rounded-2xl shadow-2xl border border-[#e2e8f0] dark:border-[#334155] p-2 z-50 text-xs animate-in fade-in zoom-in-95 duration-150 select-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-0.5">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMenuOpen(false);
                  onConnect(connection);
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#283548] text-[#0f172a] dark:text-white font-medium cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Play className="w-4 h-4 text-[#7c3aed] fill-current" />
                  <span>Conectar</span>
                </div>
                <span className="text-[10px] bg-black text-white px-1.5 py-0.5 rounded font-mono">
                  Enter
                </span>
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMenuOpen(false);
                  onEdit(connection);
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#283548] text-[#0f172a] dark:text-white font-medium cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <Edit3 className="w-4 h-4 text-[#64748b]" />
                  <span>Editar</span>
                </div>
                <span className="text-[10px] text-[#94a3b8] font-mono">Edit</span>
              </button>

              <button
                onClick={handleTest}
                disabled={localTesting || isTesting}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-[#f8fafc] dark:hover:bg-[#283548] text-[#0f172a] dark:text-white font-medium cursor-pointer disabled:opacity-50"
              >
                {localTesting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-[#7c3aed]" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                )}
                <span>Probar Conexión</span>
              </button>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setIsMenuOpen(false);
                  onDelete(connection.id);
                }}
                className="w-full flex items-center justify-between px-3 py-2 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 text-rose-600 dark:text-rose-400 font-medium cursor-pointer border-t border-[#f1f5f9] dark:border-[#334155] mt-1 pt-2"
              >
                <div className="flex items-center gap-2.5">
                  <Trash2 className="w-4 h-4" />
                  <span>Eliminar</span>
                </div>
                <span className="text-[10px] text-[#94a3b8] font-mono">Del</span>
              </button>
            </div>
          </div>
        )}

        {/* Attribute Rows with Type Badges matching DesignInspiration.png */}
        <div className="space-y-1.5 my-3">
          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0]/60 dark:border-[#2b364c]/50 text-xs">
            <div className="flex items-center gap-2">
              <Globe className="w-3.5 h-3.5 text-[#6366f1]" />
              <span className="text-[#64748b] dark:text-slate-400 font-mono text-[11px]">Host</span>
            </div>
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-[#222b3d] text-[#0f172a] dark:text-slate-200 font-mono shadow-2xs border border-[#e2e8f0]/60 dark:border-transparent max-w-[120px] truncate">
              {connection.host}
            </span>
          </div>

          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0]/60 dark:border-[#2b364c]/50 text-xs">
            <div className="flex items-center gap-2">
              <Hash className="w-3.5 h-3.5 text-[#6366f1]" />
              <span className="text-[#64748b] dark:text-slate-400 font-mono text-[11px]">Puerto</span>
            </div>
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-[#222b3d] text-[#0f172a] dark:text-slate-200 font-mono shadow-2xs border border-[#e2e8f0]/60 dark:border-transparent">
              {connection.port}
            </span>
          </div>

          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0]/60 dark:border-[#2b364c]/50 text-xs">
            <div className="flex items-center gap-2">
              <User className="w-3.5 h-3.5 text-[#6366f1]" />
              <span className="text-[#64748b] dark:text-slate-400 font-mono text-[11px]">Usuario</span>
            </div>
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-[#222b3d] text-[#0f172a] dark:text-slate-200 font-mono shadow-2xs border border-[#e2e8f0]/60 dark:border-transparent">
              {connection.user}
            </span>
          </div>

          <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#f8fafc] dark:bg-[#0f141d] border border-[#e2e8f0]/60 dark:border-[#2b364c]/50 text-xs">
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-[#6366f1]" />
              <span className="text-[#64748b] dark:text-slate-400 font-mono text-[11px]">Seguridad</span>
            </div>
            <span className="text-[11px] px-2 py-0.5 rounded-md bg-white dark:bg-[#222b3d] text-[#0f172a] dark:text-slate-200 font-mono shadow-2xs border border-[#e2e8f0]/60 dark:border-transparent">
              {connection.ssl ? 'SSL Activo' : 'Sin SSL'}
            </span>
          </div>
        </div>

        {/* Temporary Test Result Pill */}
        {testStatus && (
          <div
            className={`mb-2 px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1.5 ${
              testStatus.success
                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
            }`}
          >
            {testStatus.success ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            )}
            <span className="truncate">{testStatus.message}</span>
          </div>
        )}

        {/* Action Button matching bottom of card in DesignInspiration.png */}
        <div className="pt-2 border-t border-[#f1f5f9] dark:border-[#2b364c] flex items-center justify-between">
          <span className="text-[11px] text-[#64748b] font-mono">
            {isSqlServer ? 'TDS v7.3' : 'PgProtocol'}
          </span>

          <button
            onClick={(e) => {
              e.stopPropagation();
              onConnect(connection);
            }}
            className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
              isActive
                ? 'bg-[#7c3aed] text-white hover:bg-[#6d28d9]'
                : 'bg-[#ede9fe] dark:bg-[#7c3aed]/20 text-[#7c3aed] dark:text-[#a78bfa] hover:bg-[#ddd6fe]'
            }`}
          >
            <Play className="w-3 h-3 fill-current" />
            <span>{isActive ? 'Explorar' : 'Conectar'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

