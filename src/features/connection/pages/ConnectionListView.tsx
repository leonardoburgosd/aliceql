import { useState } from 'react';
import { Plus, Database, Search, Layers } from 'lucide-react';
import { ConnectionCard } from '../components/ConnectionCard';
import { DeleteConnectionModal } from '../components/DeleteConnectionModal';
import { useConnectionStore } from '../stores/useConnectionStore';
import { useAppStore } from '../../../stores/useAppStore';
import { ConnectionConfig } from '../../../types/database';

export function ConnectionListView() {
  const connections = useConnectionStore((s) => s.connections);
  const activeConnection = useConnectionStore((s) => s.activeConnection);
  const selectConnection = useConnectionStore((s) => s.selectConnection);
  const deleteConnection = useConnectionStore((s) => s.deleteConnection);

  const goToCreateConnection = useAppStore((s) => s.goToCreateConnection);
  const goToEditConnection = useAppStore((s) => s.goToEditConnection);
  const setActiveView = useAppStore((s) => s.setActiveView);

  const [searchQuery, setSearchQuery] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const connectionToDelete = connections.find((c) => c.id === deletingId) ?? null;

  const filtered = connections.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.host.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.database.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const handleConnect = (conn: ConnectionConfig) => {
    selectConnection(conn);
    setActiveView('diagram');
  };

  const handleConfirmDelete = () => {
    if (deletingId) {
      deleteConnection(deletingId);
      setDeletingId(null);
    }
  };

  return (
    <div className="flex-1 h-full canvas-dot-grid overflow-y-auto relative bg-[#fafbfc] dark:bg-[#0a0f1a]">
      {/* Page Header */}
      <div className="sticky top-0 z-10 bg-white/80 dark:bg-[#0a0f1a]/90 backdrop-blur-sm border-b border-[#e2e8f0] dark:border-[#1e2a3d] px-8 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          {/* Title */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-xl bg-[#ede9fe] dark:bg-[#7c3aed]/20 shrink-0">
              <Layers className="w-5 h-5 text-[#7c3aed]" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base font-bold text-[#0f172a] dark:text-white leading-tight">
                Conexiones de Base de Datos
              </h1>
              <p className="text-[11px] text-[#64748b] dark:text-[#94a3b8] mt-0.5">
                {connections.length === 0
                  ? 'Sin conexiones configuradas'
                  : `${connections.length} conexión${connections.length !== 1 ? 'es' : ''} guardada${connections.length !== 1 ? 's' : ''}`}
              </p>
            </div>
          </div>

          {/* Search + New Button */}
          <div className="flex items-center gap-2 shrink-0">
            {connections.length > 0 && (
              <div className="relative hidden sm:block">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#94a3b8]" />
                <input
                  type="text"
                  placeholder="Buscar conexión..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-[#e2e8f0] dark:border-[#2b364c] bg-white dark:bg-[#181f2c] text-[#0f172a] dark:text-white placeholder:text-[#94a3b8] focus:outline-none focus:ring-2 focus:ring-[#7c3aed]/40 w-44 transition-all"
                />
              </div>
            )}

            <button
              onClick={goToCreateConnection}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-xs font-semibold transition-colors shadow-sm hover:shadow-md cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Nueva Conexión</span>
            </button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-6xl mx-auto px-8 py-8">
        {connections.length === 0 ? (
          /* Empty State */
          <div className="flex flex-col items-center justify-center min-h-[420px] select-none">
            <div className="p-6 rounded-3xl bg-white dark:bg-[#181f2c] border border-[#e2e8f0] dark:border-[#2b364c] shadow-sm mb-6">
              <Database className="w-12 h-12 text-[#cbd5e1] dark:text-[#475569]" />
            </div>
            <h2 className="text-base font-bold text-[#0f172a] dark:text-white mb-2">
              Sin conexiones configuradas
            </h2>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8] text-center max-w-xs leading-relaxed mb-6">
              Crea tu primera conexión para empezar a explorar y consultar tus bases de datos desde
              AliceQL.
            </p>
            <button
              onClick={goToCreateConnection}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7c3aed] hover:bg-[#6d28d9] text-white text-xs font-semibold transition-colors shadow-md hover:shadow-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Crear primera conexión</span>
            </button>
          </div>
        ) : filtered.length === 0 ? (
          /* No search results */
          <div className="flex flex-col items-center justify-center min-h-[320px] select-none">
            <Search className="w-10 h-10 text-[#cbd5e1] dark:text-[#475569] mb-4" />
            <h2 className="text-sm font-semibold text-[#0f172a] dark:text-white mb-1">
              Sin resultados
            </h2>
            <p className="text-xs text-[#64748b] dark:text-[#94a3b8]">
              No se encontraron conexiones para "{searchQuery}"
            </p>
          </div>
        ) : (
          /* Connection Grid */
          <div className="flex flex-wrap gap-5">
            {filtered.map((conn) => (
              <ConnectionCard
                key={conn.id}
                connection={conn}
                isActive={activeConnection?.id === conn.id}
                onConnect={handleConnect}
                onEdit={goToEditConnection}
                onDelete={(id) => setDeletingId(id)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      <DeleteConnectionModal
        isOpen={!!deletingId}
        onClose={() => setDeletingId(null)}
        onConfirm={handleConfirmDelete}
        connectionName={connectionToDelete?.name ?? ''}
      />
    </div>
  );
}

