import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Search, Table, X as XIcon, Minus, Square, Server } from 'lucide-react';
import { useSchemaStore } from '../../features/schema-explorer';
import { useMcpStore } from '../../features/mcp';
import { useAppStore } from '../../stores/useAppStore';
import { cn } from '../../utils/cn';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { FileMenu } from './FileMenu';
import { UpdateIcon } from './UpdateIcon';

interface AppHeaderProps {
  onOpenTable: (tableName: string) => void;
  onBack?: () => void;
}

export function AppHeader({ onOpenTable, onBack }: AppHeaderProps) {
  const schemas = useSchemaStore((state) => state.schemas);
  const setMcpSettingsOpen = useAppStore((state) => state.setMcpSettingsOpen);
  const mcpRunning = useMcpStore((state) => state.status?.running ?? false);
  const [searchValue, setSearchValue] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isClearVisible, setIsClearVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);

  const appWindow = getCurrentWindow();

  const handleMinimize = async () => {
    try {
      await appWindow.minimize();
    } catch (error) {
      console.error('Error al minimizar:', error);
    }
  };

  const handleMaximize = async () => {
    try {
      await appWindow.toggleMaximize();
    } catch (error) {
      console.error('Error al maximizar:', error);
    }
  };

  const handleClose = async () => {
    try {
      await appWindow.close();
    } catch (error) {
      console.error('Error al cerrar:', error);
    }
  };

  // Doble clic en la titlebar para maximizar/restaurar
  const handleHeaderDoubleClick = (event: React.MouseEvent<HTMLElement>) => {
    // Solo si el doble clic es en el área draggable (no en botones o inputs)
    const target = event.target as HTMLElement;
    const isInteractiveElement = target.closest('button, input, a, [role="button"]');
    
    if (!isInteractiveElement) {
      void handleMaximize();
    }
  };

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  const searchableTables = useMemo(() => {
    const normalized = searchValue.trim().toLowerCase();

    return schemas
      .flatMap((schema) => schema.tables.map((table) => `${table.schema}.${table.name}`))
      .filter((tableName) => normalized.length === 0 || tableName.toLowerCase().includes(normalized))
      .slice(0, 8);
  }, [schemas, searchValue]);

  const handleSelectTable = (tableName: string) => {
    onOpenTable(tableName);
    setSearchValue('');
    setIsClearVisible(false);
    setIsDropdownOpen(false);
  };

  return (
    <header 
      ref={headerRef}
      className="fixed top-0 left-0 right-0 z-[100] h-8 bg-surface-container flex items-center justify-between border-b border-outline-variant/20"
      data-tauri-drag-region
      onDoubleClick={handleHeaderDoubleClick}
      style={{ 
        paddingLeft: '8px',
        paddingRight: '8px',
      }}
    >
      {/* Botón de navegación */}
      <div className="shrink-0 flex items-center gap-2" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a bases de datos"
            title="Volver a bases de datos"
            className="h-6 w-6 bg-transparent text-on-surface-variant hover:text-on-surface flex items-center justify-center transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" strokeWidth={2} />
          </button>
        )}
        <FileMenu />
        <button
          type="button"
          onClick={() => setMcpSettingsOpen(true)}
          aria-label="Configurar servidor MCP"
          title={mcpRunning ? 'Servidor MCP en ejecución' : 'Configurar servidor MCP'}
          className="h-6 px-2 rounded text-[11px] font-medium flex items-center gap-1.5 text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
        >
          <Server className="w-3.5 h-3.5" strokeWidth={1.75} />
          <span>MCP</span>
          <span
            className={cn(
              'w-1.5 h-1.5 rounded-full',
              mcpRunning ? 'bg-primary' : 'bg-outline/50'
            )}
            aria-hidden="true"
          />
        </button>
        <UpdateIcon />
      </div>

      {/* Barra de búsqueda centrada */}
      <div 
        className="flex-1 flex justify-center max-w-xl px-2" 
        style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
      >
        <div className="relative w-full max-w-md" ref={containerRef}>
          <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[11px] border border-outline-variant/30 hover:border-outline-variant/60 focus-within:border-primary/70 transition-all cursor-text">
            <Search className="w-3.5 h-3.5 text-outline shrink-0" strokeWidth={1.75} />
            <input
              id="header-search-input"
              type="text"
              value={searchValue}
              onChange={(event) => {
                setSearchValue(event.target.value);
                setIsClearVisible(event.target.value.trim().length > 0);
              }}
              onFocus={() => setIsDropdownOpen(true)}
              placeholder="Buscar tablas, columnas o consultas..."
              className="bg-transparent border-none outline-none text-on-surface text-[11px] placeholder:text-outline w-full focus:outline-none h-4"
              autoComplete="off"
            />
            {isClearVisible && (
              <button
                type="button"
                aria-label="Limpiar búsqueda"
                onClick={() => {
                  setSearchValue('');
                  setIsClearVisible(false);
                }}
                className="text-outline hover:text-white transition-colors shrink-0"
              >
                <XIcon className="w-3.5 h-3.5" strokeWidth={2} />
              </button>
            )}
          </div>

          {isDropdownOpen && (
            <div className="absolute left-0 right-0 top-full mt-2 bg-surface-container-high border border-outline-variant/40 rounded-xl shadow-2xl p-2 z-50 text-[12px]">
              <div className="text-[11px] font-mono text-outline px-2 py-1 uppercase">
                Tablas
              </div>
              {searchableTables.length === 0 && (
                <div className="px-2 py-1.5 text-outline">Sin tablas para mostrar.</div>
              )}
              {searchableTables.map((tableName) => (
                <button
                  key={tableName}
                  type="button"
                  onClick={() => handleSelectTable(tableName)}
                  className="search-item w-full px-2 py-1.5 rounded-lg hover:bg-surface-bright cursor-pointer flex items-center justify-between text-left transition-colors"
                >
                  <span className="flex items-center gap-2">
                    <Table className="w-[15px] h-[15px] text-tertiary" strokeWidth={1.75} />
                    {tableName}
                  </span>
                  <span className="text-outline font-mono text-[10px]">Tabla</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Botones de control de ventana */}
      <div className="shrink-0 flex items-center" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
        <button
          type="button"
          onClick={handleMinimize}
          aria-label="Minimizar"
          className="h-8 w-12 flex items-center justify-center hover:bg-surface-bright text-on-surface-variant hover:text-on-surface transition-colors"
        >
          <Minus className="w-4 h-4" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          onClick={handleMaximize}
          aria-label="Maximizar"
          className="h-8 w-12 flex items-center justify-center hover:bg-surface-bright text-on-surface-variant hover:text-on-surface transition-colors"
        >
          <Square className="w-3.5 h-3.5" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          onClick={handleClose}
          aria-label="Cerrar"
          className="h-8 w-12 flex items-center justify-center hover:bg-error text-on-surface-variant hover:text-on-error transition-colors"
        >
          <XIcon className="w-4 h-4" strokeWidth={1.5} />
        </button>
      </div>
    </header>
  );
}
