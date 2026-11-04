import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, LayoutGrid, Minus, Search, X } from 'lucide-react';
import { cn } from '../../../utils/cn';
import { useSchemaStore } from '../../schema-explorer/stores/useSchemaStore';

interface ErdTablePickerProps {
  isOpen: boolean;
  initialSelection: string[];
  onClose: () => void;
  onConfirm: (tableNames: string[]) => void;
}

export function ErdTablePicker({
  isOpen,
  initialSelection,
  onClose,
  onConfirm,
}: ErdTablePickerProps) {
  const schemas = useSchemaStore((state) => state.schemas);
  const isLoading = useSchemaStore((state) => state.isLoading);
  const [searchValue, setSearchValue] = useState('');
  const [selection, setSelection] = useState<string[]>(initialSelection);

  const availableTables = useMemo(
    () => schemas.flatMap((schema) => schema.tables.map((table) => `${table.schema}.${table.name}`)),
    [schemas]
  );

  if (!isOpen) {
    return null;
  }

  const normalizedSearch = searchValue.trim().toLowerCase();
  const filteredSchemas = schemas
    .map((schema) => ({
      name: schema.name,
      tables: schema.tables.filter((table) => {
        const tableName = `${table.schema}.${table.name}`;
        return normalizedSearch.length === 0 || tableName.toLowerCase().includes(normalizedSearch);
      }),
    }))
    .filter((schema) => schema.tables.length > 0);

  const toggleTable = (tableName: string) => {
    setSelection((current) =>
      current.includes(tableName)
        ? current.filter((name) => name !== tableName)
        : [...current, tableName]
    );
  };

  const allSelected =
    availableTables.length > 0 && availableTables.every((table) => selection.includes(table));
  const someSelected = selection.length > 0 && !allSelected;

  const toggleAllTables = () => {
    setSelection(allSelected ? [] : [...availableTables]);
  };

  const clearSelection = () => setSelection([]);

  const handleConfirm = () => {
    if (selection.length === 0) {
      return;
    }
    onConfirm(selection);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-surface-container-lowest/80 backdrop-blur-sm p-4"
      id="erd-table-picker"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full max-w-xl bg-surface-container-low rounded-hub-xl shadow-xl flex flex-col max-h-[80vh]">
        <div className="flex items-start justify-between gap-4 p-5 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-hub-xl bg-surface-container text-primary flex items-center justify-center">
              <LayoutGrid className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="font-display text-headline-md font-semibold text-on-surface">
                Tablas del diagrama
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                Elige las tablas que quieres ver en el modelo entidad-relación.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-hub flex items-center justify-center text-outline hover:text-on-surface hover:bg-surface-container transition-colors shrink-0"
            aria-label="Cerrar"
          >
            <X className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </div>

        <div className="px-5 pb-3">
          <div className="relative w-full">
            <Search
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-outline w-4 h-4"
              strokeWidth={1.75}
            />
            <input
              type="text"
              value={searchValue}
              onChange={(event) => setSearchValue(event.target.value)}
              placeholder="Buscar tabla..."
              className="w-full pl-8 pr-3 py-1.5 h-9 bg-surface-container-lowest text-on-surface placeholder:text-outline text-code-sm font-mono rounded-lg border border-transparent focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 pb-3 min-h-[160px]">
          {isLoading && (
            <p className="py-6 text-center text-body-sm text-on-surface-variant">
              Cargando esquema...
            </p>
          )}

          {!isLoading && availableTables.length === 0 && (
            <p className="py-6 text-center text-body-sm text-on-surface-variant">
              No hay tablas disponibles en esta conexión.
            </p>
          )}

          {!isLoading && availableTables.length > 0 && filteredSchemas.length === 0 && (
            <p className="py-6 text-center text-body-sm text-on-surface-variant">
              Ninguna tabla coincide con “{searchValue.trim()}”.
            </p>
          )}

          {availableTables.length > 0 && (
            <button
              type="button"
              onClick={toggleAllTables}
              className={cn(
                'w-full flex items-center gap-2.5 px-2.5 py-1.5 mb-2 rounded-lg text-left transition-colors border',
                allSelected || someSelected
                  ? 'bg-surface-container text-on-surface border-transparent'
                  : 'text-on-surface-variant border-transparent hover:bg-surface-container/70'
              )}
            >
              <span
                className={cn(
                  'w-4 h-4 rounded border flex items-center justify-center shrink-0',
                  allSelected
                    ? 'bg-primary border-primary text-on-primary'
                    : someSelected
                      ? 'bg-primary/20 border-primary text-primary'
                      : 'border-outline-variant/60'
                )}
              >
                {allSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                {someSelected && <Minus className="w-3 h-3" strokeWidth={3} />}
              </span>
              <span className="text-[12.5px] font-medium">Todas las tablas</span>
              <span className="ml-auto text-[10px] font-mono text-outline">
                {allSelected ? selection.length : availableTables.length}
              </span>
            </button>
          )}

          <div className="flex flex-col gap-4">
            {filteredSchemas.map((schema) => (
              <div key={schema.name} className="flex flex-col gap-1">
                <span className="text-[11px] font-mono uppercase text-outline px-1">
                  {schema.name}
                </span>
                {schema.tables.map((table) => {
                  const tableName = `${table.schema}.${table.name}`;
                  const isSelected = selection.includes(tableName);

                  return (
                    <label
                      key={tableName}
                      className={cn(
                        'flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg cursor-pointer select-none transition-colors',
                        isSelected
                          ? 'bg-surface-container-high text-on-surface'
                          : 'text-on-surface-variant hover:bg-surface-container/70'
                      )}
                    >
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={isSelected}
                        onChange={() => toggleTable(tableName)}
                      />
                      <span
                        className={cn(
                          'w-4 h-4 rounded border flex items-center justify-center shrink-0',
                          isSelected
                            ? 'bg-primary border-primary text-on-primary'
                            : 'border-outline-variant/60'
                        )}
                      >
                        {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                      <span className="font-mono text-[12.5px] truncate">{tableName}</span>
                      <span className="ml-auto text-[10px] font-mono text-outline shrink-0">
                        {table.columns.length} col.
                      </span>
                    </label>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 p-5 pt-3 border-t border-card-border/50">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={clearSelection}
              disabled={selection.length === 0}
              className="text-[12px] text-on-surface-variant hover:text-on-surface transition-colors disabled:opacity-40 disabled:hover:text-on-surface-variant"
            >
              Limpiar selección
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono text-outline mr-1">
              {selection.length} seleccionada{selection.length === 1 ? '' : 's'}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3 rounded-hub-xl bg-surface-container text-on-surface font-display text-body-sm hover:bg-surface-container-high transition-colors"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={selection.length === 0}
              className="h-9 px-4 rounded-hub-xl bg-primary text-on-primary font-display text-body-sm font-medium hover:bg-primary-container transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Ver diagrama
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
