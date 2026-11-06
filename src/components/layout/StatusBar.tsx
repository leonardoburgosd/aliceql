import { useEditorStore } from '../../stores/useEditorStore';
import { useWorkspaceStore } from '../../features/workspace/stores/useWorkspaceStore';

interface StatusBarProps {
  tableName?: string;
  rowCount?: string;
  queryTimeMs?: number;
  queryStatus?: 'idle' | 'running' | 'success' | 'error';
  statementCount?: number;
  isReadOnly?: boolean;
  databaseEngine?: string;
  showEditorInfo?: boolean;
}

export function StatusBar({
  tableName = 'dbo.Customer',
  rowCount = '54,120 registros',
  queryTimeMs = 0,
  queryStatus = 'idle',
  statementCount = 0,
  isReadOnly = true,
  databaseEngine = 'PostgreSQL',
  showEditorInfo = false,
}: StatusBarProps) {
  const showQueryInfo = queryStatus !== 'idle' && statementCount > 0;
  const activeTabId = useWorkspaceStore((state) => state.activeTabId);
  const editorStatus = useEditorStore((state) =>
    activeTabId ? state.statusByTab[activeTabId] : undefined
  );

  const cursorLabel = `Ln ${editorStatus?.line ?? 1}, col ${editorStatus?.column ?? 1}`;
  const indentationLabel = editorStatus
    ? editorStatus.insertSpaces
      ? `Spaces: ${editorStatus.tabSize}`
      : `Tab Size: ${editorStatus.tabSize}`
    : 'Spaces: 4';
  const eolLabel = editorStatus?.eol ?? 'LF';
  
  return (
    <footer
      id="app-status-bar"
      className="fixed bottom-0 left-0 right-0 z-40 h-7 bg-surface-container-lowest border-t border-outline-variant/20 px-4 flex items-center justify-between text-[11px] text-on-surface-variant select-none tracking-normal"
    >
      <div className="flex items-center gap-3" id="footer-left-status">
        <div className="flex items-center gap-1.5">
          <span className="text-white font-medium" id="footer-active-table-name">
            {tableName}
          </span>
        </div>
        <span className="text-outline-variant/60">•</span>
        <span className="text-on-surface-variant font-mono" id="footer-row-count">
          {rowCount}
        </span>
        
        {showQueryInfo && (
          <>
            <span className="text-outline-variant/60">•</span>
            <div className="flex items-center gap-1.5">
              {queryStatus === 'running' && (
                <div className="w-2 h-2 rounded-full bg-primary animate-pulse" title="Ejecutando consulta" />
              )}
              {queryStatus === 'success' && (
                <div className="w-2 h-2 rounded-full bg-secondary" title="Ejecutado correctamente" />
              )}
              {queryStatus === 'error' && (
                <div className="w-2 h-2 rounded-full bg-error" title="Error en ejecución" />
              )}
              <span className="text-outline">
                Query time: {queryTimeMs} ms
              </span>
            </div>
            {statementCount > 1 && (
              <>
                <span className="text-outline-variant/60">•</span>
                <span className="text-outline">
                  {statementCount} {statementCount === 1 ? 'sentencia' : 'sentencias'}
                </span>
              </>
            )}
          </>
        )}
        
        {!showQueryInfo && (
          <>
            <span className="text-outline-variant/60">•</span>
            <span className="text-outline">Query time: 0 ms</span>
          </>
        )}
        
        <span className="text-outline-variant/60">•</span>
        <span className="px-1.5 py-0.2 rounded text-outline text-[10px] font-mono">
          {isReadOnly ? 'Solo lectura' : 'Escritura'}
        </span>
      </div>

      <div className="flex items-center gap-4 ml-auto text-[11px]">
        {showEditorInfo && (
          <>
            <span className="cursor-pointer hover:text-white transition-colors" id="status-cursor-pos">
              {cursorLabel}
            </span>
            <button
              type="button"
              className="hover:text-white px-1.5 py-0.5 rounded transition-colors text-on-surface-variant"
              id="status-indent-btn"
            >
              {indentationLabel}
            </button>
            <button
              type="button"
              className="hover:text-white px-1.5 py-0.5 rounded transition-colors text-on-surface-variant"
              id="status-encoding-btn"
            >
              UTF-8
            </button>
            <button
              type="button"
              className="hover:text-white px-1.5 py-0.5 rounded transition-colors text-on-surface-variant"
              id="status-eol-btn"
            >
              {eolLabel}
            </button>
            <span className="font-medium text-tertiary" id="status-language-label">
              SQL
            </span>
          </>
        )}
        <span className="px-2 py-0.5 rounded text-tertiary text-[11px] font-medium bg-transparent">
          {databaseEngine}
        </span>
      </div>
    </footer>
  );
}
