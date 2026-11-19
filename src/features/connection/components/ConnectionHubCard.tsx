import {
  Database,
  Loader2,
  Pencil,
  Server,
  Terminal,
  Trash2,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../../../utils/cn';
import type { ConnectionConfig } from '../../../types/database';

const ENGINE_LABEL: Record<ConnectionConfig['db_type'], string> = {
  postgres: 'PostgreSQL',
  sqlserver: 'SQL Server',
};

const ENGINE_ICON: Record<ConnectionConfig['db_type'], LucideIcon> = {
  postgres: Database,
  sqlserver: Server,
};

interface ConnectionHubCardProps {
  connection: ConnectionConfig;
  isConnecting: boolean;
  isLoadingSchema?: boolean;
  onOpen: (connection: ConnectionConfig) => void;
  onEdit: (connection: ConnectionConfig) => void;
  onDelete: (connection: ConnectionConfig) => void;
}

export function ConnectionHubCard({
  connection,
  isConnecting,
  isLoadingSchema = false,
  onOpen,
  onEdit,
  onDelete,
}: ConnectionHubCardProps) {
  const isPostgres = connection.db_type === 'postgres';
  const accentText = isPostgres ? 'text-primary' : 'text-secondary';
  const hoverBorder = isPostgres ? 'hover:border-primary/40' : 'hover:border-card-border/80';
  const Icon = ENGINE_ICON[connection.db_type];

  return (
    <article
      className={cn(
        'connection-card flex flex-col justify-between p-5 rounded-2xl bg-surface-container-low border border-card-border transition-colors group',
        hoverBorder
      )}
      data-engine={connection.db_type}
      data-connection={connection.id}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <div
            className={cn(
              'w-10 h-10 rounded-hub-xl bg-surface-container flex items-center justify-center',
              accentText
            )}
          >
            <Icon className="w-5 h-5" strokeWidth={1.75} />
          </div>
        </div>

        <div className="min-w-0">
          <h3 className="font-display text-headline-md font-semibold text-on-surface truncate mb-1">
            {connection.name}
          </h3>
          <p
            className={cn(
              'font-mono text-code-sm truncate',
              isPostgres ? 'text-secondary' : 'text-on-surface-variant'
            )}
            title={`${connection.host}:${connection.port}/${connection.database}`}
          >
            {connection.host}:{connection.port}/{connection.database}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded-md bg-surface-container font-mono text-code-sm text-on-surface-variant">
            {ENGINE_LABEL[connection.db_type]}
          </span>
          <span className={cn('px-2 py-0.5 rounded-md bg-surface-container font-mono text-code-sm truncate', accentText)}>
            {connection.user}
          </span>
        </div>
      </div>

      <div className="pt-4 mt-2 border-t border-card-border/60 flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onOpen(connection)}
          disabled={isConnecting || isLoadingSchema}
          className={cn(
            'action-btn w-full h-8 px-3 rounded-hub-pill bg-surface-container hover:bg-surface-container-high font-display text-body-sm font-medium transition-colors flex items-center justify-center gap-1.5',
            isConnecting || isLoadingSchema
              ? 'text-on-surface-variant cursor-wait'
              : 'text-on-surface hover:text-on-surface'
          )}
        >
          {isConnecting || isLoadingSchema ? (
            <Loader2 className="w-4 h-4 text-primary animate-spin" strokeWidth={1.75} />
          ) : (
            <Terminal className="w-4 h-4 text-primary" strokeWidth={1.75} />
          )}
          <span>
            {isLoadingSchema 
              ? 'Leyendo esquema…' 
              : isConnecting 
              ? 'Conectando…' 
              : 'Conectar'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onEdit(connection)}
          disabled={isConnecting}
          className="h-8 w-8 rounded-hub-pill bg-transparent hover:bg-surface-container text-outline hover:text-on-surface flex items-center justify-center shrink-0 transition-colors disabled:opacity-50 disabled:cursor-wait"
          title="Editar conexión"
          aria-label={`Editar ${connection.name}`}
          data-action="edit-connection"
        >
          <Pencil className="w-4 h-4" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={() => onDelete(connection)}
          className="h-8 w-8 rounded-hub-pill bg-transparent hover:bg-surface-container text-outline hover:text-error flex items-center justify-center shrink-0 transition-colors"
          title="Eliminar conexión"
          aria-label={`Eliminar ${connection.name}`}
        >
          <Trash2 className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>
    </article>
  );
}

