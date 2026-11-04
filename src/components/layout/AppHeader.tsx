import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Search, Table, X } from 'lucide-react';
import { useSchemaStore } from '../../features/schema-explorer';

interface AppHeaderProps {
  onOpenTable: (tableName: string) => void;
  onBack?: () => void;
}

export function AppHeader({ onOpenTable, onBack }: AppHeaderProps) {
  const schemas = useSchemaStore((state) => state.schemas);
  const [searchValue, setSearchValue] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isClearVisible, setIsClearVisible] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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
    <header className="fixed top-0 left-0 right-0 z-40 h-14 bg-surface/95 backdrop-blur-xl border-b border-outline-variant/20 flex items-center justify-between px-4">
      <div className="w-60 shrink-0 hidden md:flex items-center">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a bases de datos"
            title="Volver a bases de datos"
            className="h-8 w-8 rounded-lg bg-surface-container-high/80 hover:bg-surface-bright text-on-surface-variant hover:text-on-surface border border-outline-variant/30 flex items-center justify-center transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      <div className="flex-1 flex justify-center max-w-xl">
        <div className="relative w-full max-w-md" ref={containerRef}>
          <div className="flex items-center gap-2 px-3 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-[12px] border border-outline-variant/30 hover:border-outline-variant/60 focus-within:border-primary/70 transition-all cursor-text">
            <Search className="w-[15px] h-[15px] text-outline shrink-0" strokeWidth={1.75} />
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
              className="bg-transparent border-none outline-none text-on-surface text-[12px] placeholder:text-outline w-full focus:outline-none h-5"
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
                <X className="w-[14px] h-[14px]" strokeWidth={2} />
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

      <div className="flex items-center gap-3 w-60 justify-end" />
    </header>
  );
}
