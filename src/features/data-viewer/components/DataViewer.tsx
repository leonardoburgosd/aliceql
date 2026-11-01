import { useState } from 'react';
import {
  Download,
  Clock,
  CheckCircle,
  Search,
  Table as TableIcon,
} from 'lucide-react';
import { QueryResult } from '../../../types/database';
import { LoadingSpinner } from '../../../components/feedback/LoadingSpinner';
import { EmptyState } from '../../../components/feedback/EmptyState';
import { ErrorBanner } from '../../../components/feedback/ErrorBanner';

interface DataViewerProps {
  result?: QueryResult | null;
  error?: string | null;
  isRunning?: boolean;
}

export function DataViewer({
  result,
  error,
  isRunning,
}: DataViewerProps) {
  const [filterText, setFilterText] = useState('');
  const [copiedCell, setCopiedCell] = useState<string | null>(null);

  if (isRunning) {
    return (
      <div className="h-full flex items-center justify-center bg-[#0f141d]">
        <LoadingSpinner message="Ejecutando consulta en la base de datos..." size="lg" />
      </div>
    );
  }

  if (error) {
    const errorLower = error.toLowerCase();
    const hints: string[] = [];
    if (errorLower.includes('login failed') || errorLower.includes('authentication')) {
      hints.push('Comprueba usuario, contraseña y permisos de la base de datos.');
    } else if (errorLower.includes('not accessible') || errorLower.includes('connection refused')) {
      hints.push('Verifica que el servicio esté activo y los puertos (1433/5432) abiertos en el firewall.');
    } else if (errorLower.includes('syntax')) {
      hints.push('Revisa la sintaxis SQL específica para el motor conectado (PostgreSQL vs SQL Server).');
    } else {
      hints.push('Revisa la consola o logs del servidor de base de datos para detalles adicionales.');
    }

    return (
      <div className="h-full overflow-y-auto p-4 bg-[#0f141d]">
        <ErrorBanner title="Error en la ejecución de la consulta" message={error} hints={hints} />
      </div>
    );
  }

  if (!result) {
    return (
      <div className="h-full flex items-center justify-center bg-[#0f141d]">
        <EmptyState
          icon={<TableIcon className="w-10 h-10" />}
          title="Sin resultados"
          description="Ejecuta una consulta SQL para visualizar las filas devueltas aquí."
        />
      </div>
    );
  }

  // Filter rows based on search text
  const filteredRows = result.rows.filter((row) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return row.some((val) => String(val ?? '').toLowerCase().includes(q));
  });

  const handleCopyCell = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCell(key);
    setTimeout(() => setCopiedCell(null), 1500);
  };

  const exportToCSV = () => {
    if (!result || result.columns.length === 0) return;
    const header = result.columns.map((c) => `"${c.replace(/"/g, '""')}"`).join(',');
    const rowsStr = result.rows
      .map((row) =>
        row
          .map((cell) => {
            if (cell === null || cell === undefined) return '';
            const str = typeof cell === 'object' ? JSON.stringify(cell) : String(cell);
            return `"${str.replace(/"/g, '""')}"`;
          })
          .join(',')
      )
      .join('\n');

    const csvContent = `${header}\n${rowsStr}`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `query_result_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportToJSON = () => {
    if (!result) return;
    const data = result.rows.map((row) => {
      const obj: Record<string, unknown> = {};
      result.columns.forEach((col, idx) => {
        obj[col] = row[idx];
      });
      return obj;
    });

    const jsonStr = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `query_result_${Date.now()}.json`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="h-full flex flex-col bg-[#0f141d] text-xs">
      {/* Metrics Bar */}
      <div className="h-9 px-3 bg-[#141b27] border-b border-[#2b364c] flex items-center justify-between text-[#94a3b8] select-none">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
            <CheckCircle className="w-3.5 h-3.5" />
            <span>Consulta completada</span>
          </div>

          <div className="flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-[#64748b]" />
            <span className="font-mono">{result.execution_time_ms} ms</span>
          </div>

          <div>
            <span>
              {result.rows.length} {result.rows.length === 1 ? 'fila' : 'filas'}
            </span>
            {result.rows_affected > 0 && result.rows.length === 0 && (
              <span className="ml-1 text-slate-400">({result.rows_affected} afectadas)</span>
            )}
          </div>
        </div>

        {/* Search & Export Actions */}
        <div className="flex items-center gap-2">
          {result.rows.length > 0 && (
            <div className="relative">
              <Search className="w-3 h-3 absolute left-2 top-2 text-[#64748b]" />
              <input
                type="text"
                value={filterText}
                onChange={(e) => setFilterText(e.target.value)}
                placeholder="Filtrar resultados..."
                className="bg-[#0f141d] border border-[#2b364c] rounded pl-6 pr-2 py-0.5 text-[11px] text-white focus:outline-none focus:border-[#4dc0b5]"
              />
            </div>
          )}

          {result.columns.length > 0 && (
            <div className="flex items-center gap-1">
              <button
                onClick={exportToCSV}
                title="Descargar como CSV"
                className="flex items-center gap-1 px-2 py-0.5 rounded hover:bg-[#222b3d] text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span className="text-[11px]">CSV</span>
              </button>
              <button
                onClick={exportToJSON}
                title="Descargar como JSON"
                className="flex items-center gap-1 px-2 py-0.5 rounded hover:bg-[#222b3d] text-slate-300 hover:text-white transition-colors cursor-pointer"
              >
                <Download className="w-3 h-3" />
                <span className="text-[11px]">JSON</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Grid Table */}
      <div className="flex-1 overflow-auto relative">
        {result.columns.length === 0 ? (
          <div className="p-4 text-[#94a3b8] italic">
            Comando ejecutado exitosamente. No devolvió filas.
          </div>
        ) : (
          <table className="w-full border-collapse font-mono text-[11px] select-text">
            <thead className="sticky top-0 bg-[#181f2c] z-10 select-none shadow-xs">
              <tr className="border-b border-[#2b364c]">
                <th className="w-10 px-2 py-1.5 text-center text-[#64748b] bg-[#141b27] border-r border-[#2b364c] font-normal">
                  #
                </th>
                {result.columns.map((col) => (
                  <th
                    key={col}
                    className="px-3 py-1.5 text-left text-slate-200 font-semibold border-r border-[#2b364c]/70 truncate max-w-xs"
                  >
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222b3d]/60">
              {filteredRows.map((row, rowIdx) => (
                <tr key={rowIdx} className="hover:bg-[#18202d] transition-colors">
                  <td className="px-2 py-1 text-center text-[#64748b] bg-[#141b27]/60 border-r border-[#2b364c] select-none text-[10px]">
                    {rowIdx + 1}
                  </td>
                  {row.map((cell, colIdx) => {
                    const cellKey = `${rowIdx}-${colIdx}`;
                    const isNull = cell === null || cell === undefined;
                    const isBoolean = typeof cell === 'boolean';
                    const displayValue = isNull
                      ? 'null'
                      : typeof cell === 'object'
                      ? JSON.stringify(cell)
                      : String(cell);

                    return (
                      <td
                        key={colIdx}
                        onClick={() => handleCopyCell(displayValue, cellKey)}
                        title="Clic para copiar celda"
                        className="px-3 py-1 border-r border-[#2b364c]/40 truncate max-w-sm text-slate-300 hover:text-white cursor-pointer relative group"
                      >
                        {isNull ? (
                          <span className="italic text-[#64748b] text-[10px]">&lt;null&gt;</span>
                        ) : isBoolean ? (
                          <span
                            className={`px-1 py-0.2 rounded text-[10px] font-bold ${
                              cell ? 'bg-emerald-950 text-emerald-400' : 'bg-rose-950 text-rose-400'
                            }`}
                          >
                            {cell ? 'TRUE' : 'FALSE'}
                          </span>
                        ) : (
                          <span>{displayValue}</span>
                        )}

                        {copiedCell === cellKey && (
                          <span className="absolute right-1 top-1 bg-[#4dc0b5] text-[#0f141d] text-[9px] px-1 rounded font-bold">
                            Copiado
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

