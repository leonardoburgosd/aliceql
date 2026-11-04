import { Database, Plus, RefreshCw, Server, HelpCircle } from 'lucide-react';
import { useConnectionStore } from '../../features/connection/stores/useConnectionStore';
import { useSchemaStore } from '../../features/schema-explorer/stores/useSchemaStore';
import { Button } from '../../components/ui/button';
import { Badge } from '../../components/ui/badge';

interface HeaderProps {
  onOpenNewConnection: () => void;
  onOpenTroubleshooting: () => void;
}

export function Header({
  onOpenNewConnection,
  onOpenTroubleshooting,
}: HeaderProps) {
  const activeConnection = useConnectionStore((s) => s.activeConnection);
  const fetchSchema = useSchemaStore((s) => s.fetchSchema);
  const isLoadingSchema = useSchemaStore((s) => s.isLoading);

  const handleRefresh = () => {
    if (activeConnection) {
      fetchSchema(activeConnection);
    }
  };

  return (
    <header className="h-12 border-b border-[#2b364c] bg-[#181f2c] flex items-center justify-between px-4 select-none">
      {/* Brand & Project Info */}
      <div className="flex items-center gap-3">
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#4dc0b5]/15 border border-[#4dc0b5]/30">
          <Database className="w-4 h-4 text-[#4dc0b5]" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm tracking-wide text-white">Data Weaver</span>
            <Badge variant="outline" size="sm">v2.0 (Tauri 2)</Badge>
          </div>
        </div>
      </div>

      {/* Active Connection Status & Actions */}
      <div className="flex items-center gap-3">
        {activeConnection ? (
          <div className="flex items-center gap-2 bg-[#0f141d] border border-[#2b364c] px-3 py-1 rounded-md text-xs">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <Server className="w-3.5 h-3.5 text-[#94a3b8]" />
            <span className="font-medium text-slate-200">{activeConnection.name}</span>
            <Badge variant="teal" size="sm" className="uppercase font-bold">
              {activeConnection.db_type}
            </Badge>
            <span className="text-[#64748b]">|</span>
            <span className="text-[#94a3b8] font-mono">{activeConnection.database || 'default'}</span>

            <button
              onClick={handleRefresh}
              disabled={isLoadingSchema}
              title="Refrescar Esquema"
              className="ml-1 p-1 hover:bg-[#222b3d] rounded text-[#94a3b8] hover:text-[#4dc0b5] transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoadingSchema ? 'animate-spin text-[#4dc0b5]' : ''}`} />
            </button>
          </div>
        ) : (
          <div className="text-xs text-[#94a3b8] flex items-center gap-2 bg-[#0f141d]/50 px-3 py-1 rounded-md border border-dashed border-[#2b364c]">
            <span className="w-2 h-2 rounded-full bg-amber-500/70" />
            <span>Sin conexión activa</span>
          </div>
        )}

        <Button variant="primary" size="sm" onClick={onOpenNewConnection}>
          <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
          <span>Nueva Conexión</span>
        </Button>

        <button
          onClick={onOpenTroubleshooting}
          title="Guía de Solución de Problemas (Troubleshooting)"
          className="p-1.5 hover:bg-[#222b3d] text-[#94a3b8] hover:text-white rounded-md transition-colors cursor-pointer"
        >
          <HelpCircle className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

