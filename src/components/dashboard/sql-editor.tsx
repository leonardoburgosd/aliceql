"use client"

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Play, CornerUpLeft, Sparkles, History, PlaySquare, RefreshCw, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocalStorage } from '@/hooks/use-local-storage';
import type { Connection } from '@/lib/types';
import { QueryHistoryPanel } from './query-history-panel';
import { Badge } from '@/components/ui/badge';
import { useQueryHistory, useQueryHistoryConfig } from '@/hooks/use-query-history';
import { RightPanel } from './right-panel';
import { ExportResultsMenu } from '@/components/export-results-menu';
import { SqlFileMenu } from '@/components/sql-file-menu';
import { useSavedQueries } from '@/hooks/use-saved-queries';

// Mantener los datos simulados como fallback
const mockResults = [
  { id: 1, name: 'John Doe', email: 'john@example.com' },
  { id: 2, name: 'Jane Smith', email: 'jane@example.com' },
  { id: 3, name: 'Peter Jones', email: 'peter@example.com' },
];

interface SqlEditorProps {
  ollamaConnected?: boolean;
  selectedModel?: string | null;
}

export function SqlEditor({ ollamaConnected = false, selectedModel = null }: SqlEditorProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [activeConnectionId] = useLocalStorage<string | null>('activeConnectionId', null);
  const [connections] = useLocalStorage<Connection[]>('connections', []);
  const { config: historyConfig } = useQueryHistoryConfig();

  // Ollama integration states
  const [isGeneratingQuery, setIsGeneratingQuery] = useState(false);
  const [isAIGenerated, setIsAIGenerated] = useState(false);

  // History panel state
  const [showHistoryPanel, setShowHistoryPanel] = useState(false);

  // Right panel state
  const [isRightPanelOpen, setIsRightPanelOpen] = useState(true);

  // Resizable splitter state
  const [editorHeight, setEditorHeight] = useState(200);
  const [isResizing, setIsResizing] = useState(false);

  // Ref para el textarea
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const handleExecute = async () => {
    setIsLoading(true);
    setError(null);
    setResults(null);

    try {
      // Obtener la conexión activa
      const connection = connections.find(c => c.id === activeConnectionId);

      if (!connection) {
        throw new Error('No hay una conexión activa');
      }

      // Ejecutar la consulta
      const response = await fetch('/api/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ connection, query }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Error al ejecutar la consulta');
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(data.message || 'Error en la consulta');
      }

      setResults(data.rows || []);
    } catch (err) {
      console.error('Error executing query:', err);
      setError(err instanceof Error ? err.message : 'Error desconocido');

      // Si la consulta contiene "error" para propósitos de demostración, mostrar datos simulados
      if (query.toLowerCase().includes("error")) {
        setError('Syntax error near "error"');
      } else if (query.toLowerCase().includes("mock")) {
        // Usar datos simulados como fallback para demostración
        setResults(mockResults);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Función para obtener el texto seleccionado del textarea
  const getSelectedText = (): string => {
    const textarea = textareaRef.current;
    if (!textarea) return '';

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    if (start === end) {
      // No hay selección, devolver cadena vacía
      return '';
    }

    return textarea.value.substring(start, end);
  };

  // Función para ejecutar SQL (ya sea selección o todo)
  const executeSQL = async (sqlToExecute: string) => {
    if (!sqlToExecute.trim()) {
      setError('No hay consulta para ejecutar');
      return;
    }

    setIsLoading(true);
    setError(null);
    setResults(null);

    try {
      // Obtener la conexión activa
      const connection = connections.find(c => c.id === activeConnectionId);

      if (!connection) {
        throw new Error('No hay una conexión activa');
      }

      // Ejecutar la consulta
      const response = await fetch('/api/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ connection, query: sqlToExecute }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Error al ejecutar la consulta');
      }

      const data = await response.json();

      if (data.error) {
        throw new Error(data.message || 'Error en la consulta');
      }

      setResults(data.rows || []);
    } catch (err) {
      console.error('Error executing query:', err);
      setError(err instanceof Error ? err.message : 'Error desconocido');

      // Si la consulta contiene "error" para propósitos de demostración, mostrar datos simulados
      if (sqlToExecute.toLowerCase().includes("error")) {
        setError('Syntax error near "error"');
      } else if (sqlToExecute.toLowerCase().includes("mock")) {
        // Usar datos simulados como fallback para demostración
        setResults(mockResults);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleExecuteSelection = () => {
    const selectedText = getSelectedText();
    if (selectedText.trim()) {
      executeSQL(selectedText);
    } else {
      setError('No hay texto seleccionado para ejecutar');
    }
  };

  // Función para manejar F5
  const handleF5Execute = () => {
    const selectedText = getSelectedText();
    if (selectedText.trim()) {
      // Si hay texto seleccionado, ejecutar solo la selección
      executeSQL(selectedText);
    } else {
      // Si no hay selección, ejecutar todo el contenido
      executeSQL(query);
    }
  };

  // Handle query generation from natural language
  const handleQueryGenerated = (sql: string, explanation: string, naturalLanguage: string) => {
    setIsGeneratingQuery(false); // Reset loading state when query is generated

    // Check if this is an error response
    if (explanation.startsWith('Error:')) {
      // Show error directly without modal
      setError(explanation);
      setResults(null);
      return;
    }

    // If we have valid SQL, append it to the existing content
    if (sql && sql.trim()) {
      const cleanedSQL = sql.trim();

      // If there's existing content, add the new query with proper separation
      if (query.trim()) {
        // Add a separator and the new query
        const separator = query.trim().endsWith(';') ? '\n\n' : ';\n\n';
        const newContent = query + separator + `-- ${naturalLanguage}\n${cleanedSQL}`;
        setQuery(newContent);
      } else {
        // If editor is empty, just add the new query with a comment
        setQuery(`-- ${naturalLanguage}\n${cleanedSQL}`);
      }

      setIsAIGenerated(true);
      setError(null); // Clear any previous errors

      // Optionally show a brief success message or explanation
      if (explanation && explanation !== 'Generated SQL query') {
        // You could show this in a toast or temporary message
        console.log('Query explanation:', explanation);
      }
    } else {
      // If no SQL was generated, show an error
      setError('No se pudo generar una consulta SQL válida');
      setResults(null);
    }
  };

  // Resizable splitter handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    setIsResizing(true);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isResizing) return;

    const container = document.querySelector('[data-sql-editor-container]') as HTMLElement;
    if (!container) return;

    const containerRect = container.getBoundingClientRect();
    const headerHeight = 60; // Approximate height of buttons and padding
    const minHeight = 100;
    const maxHeight = containerRect.height - headerHeight - 200; // Leave space for results

    const newHeight = Math.max(minHeight, Math.min(maxHeight, e.clientY - containerRect.top - headerHeight));
    setEditorHeight(newHeight);
  };

  const handleMouseUp = () => {
    setIsResizing(false);
  };

  // Add event listeners for mouse move and up
  React.useEffect(() => {
    if (isResizing) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = 'row-resize';
      document.body.style.userSelect = 'none';
    } else {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing]);

  // Event listener para F5
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Detectar F5 (keyCode 116 o key 'F5')
      if (event.key === 'F5' || event.keyCode === 116) {
        event.preventDefault(); // Prevenir el refresh de la página
        handleF5Execute();
      }
    };

    // Agregar el event listener al documento
    document.addEventListener('keydown', handleKeyDown);

    // Cleanup function
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [query, connections, activeConnectionId]); // Dependencias necesarias para el closure

  return (
    <>
      <div
        data-sql-editor-container
        className={`flex flex-col h-full bg-background p-2 gap-2 transition-all duration-300 ${ollamaConnected ? (isRightPanelOpen ? 'mr-96' : 'mr-12') : ''
          }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button onClick={handleExecute} disabled={isLoading}>
              <Play className="w-4 h-4 mr-2" /> Ejecutar todo
            </Button>
            <Button variant="outline" onClick={handleExecuteSelection}>
              <CornerUpLeft className="w-4 h-4 mr-2" /> Ejecutar seleccionado
            </Button>
          </div>

          {ollamaConnected && historyConfig.enableHistory && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowHistoryPanel(!showHistoryPanel)}
              className={showHistoryPanel ? "bg-slate-100" : ""}
            >
              <History className="w-4 h-4 mr-2" /> Historial
            </Button>
          )}
        </div>
        <div className="flex-1 flex flex-col min-h-0 gap-2">
          <div className="flex gap-2 min-h-0">
            {/* Query History Panel (conditionally shown) */}
            {showHistoryPanel && (
              <div className="w-80 border rounded-md bg-card overflow-hidden flex-shrink-0">
                <QueryHistoryPanel
                  onSelectQuery={(selectedQuery) => {
                    if (selectedQuery.naturalLanguage) {
                      // If we have natural language, show it in the input
                      setQuery(selectedQuery.generatedSQL);
                      setIsAIGenerated(true);
                    } else {
                      // Otherwise just set the SQL directly
                      setQuery(selectedQuery.generatedSQL);
                      setIsAIGenerated(false);
                    }
                    // Close the history panel after selection
                    setShowHistoryPanel(false);
                  }}
                />
              </div>
            )}

            <div className="flex flex-col gap-2 flex-1">
              {/* SQL Editor with AI Generated indicator */}
              <div className="relative" style={{ height: `${editorHeight}px` }}>
                {/* Editor toolbar */}
                <div className="absolute top-0 right-0 z-10 flex items-center gap-2 p-2">
                  {/* Menú de archivo SQL */}
                  <SqlFileMenu 
                    query={query} 
                    onLoadQuery={(loadedQuery) => setQuery(loadedQuery)}
                    onNewQuery={() => setQuery('')}
                  />

                  {ollamaConnected && (
                    <Button 
                      variant="outline" 
                      size="sm" 
                      onClick={() => setIsRightPanelOpen(true)}
                      className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
                      disabled={isGeneratingQuery}
                    >
                      {isGeneratingQuery ? (
                        <>
                          <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                          Generando...
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-4 h-4 mr-2" />
                          Generar con IA
                        </>
                      )}
                    </Button>
                  )}
                  
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={handleExecuteSelection}
                    className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
                  >
                    <PlaySquare className="w-4 h-4 mr-2" />
                    Ejecutar Seleccionado
                  </Button>
                  
                  <Button 
                    variant="default" 
                    size="sm" 
                    onClick={handleF5Execute}
                    className="bg-[#2a7ad4] hover:bg-[#2468b8] text-white"
                    disabled={isLoading}
                  >
                    {isLoading ? (
                      <>
                        <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                        Ejecutando...
                      </>
                    ) : (
                      <>
                        <Play className="w-4 h-4 mr-2" />
                        Ejecutar
                      </>
                    )}
                  </Button>
                </div>

                {isAIGenerated && (
                  <div className="absolute top-2 left-2 z-10 bg-purple-500/20 text-purple-400 text-xs px-2 py-1 rounded-sm flex items-center">
                    <Sparkles className="w-3 h-3 mr-1" />
                    Generado por IA
                  </div>
                )}
                <Textarea
                  ref={textareaRef}
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    // If user modifies the AI-generated query, remove the badge
                    if (isAIGenerated) {
                      setIsAIGenerated(false);
                    }
                  }}
                  placeholder="-- Escribe tu consulta (Presiona F5 para ejecutar)"
                  className="w-full h-full font-code text-base resize-none bg-card border-card"
                />
              </div>


            </div>
          </div>

          <div
            className="h-[2px] bg-border cursor-row-resize hover:bg-blue-500 transition-colors"
            onMouseDown={handleMouseDown}
          ></div>

          <div className="flex-1 flex flex-col bg-card rounded-md border border-card">
            <div className="p-2 border-b font-medium text-sm flex items-center justify-between">
              <span>Resultados</span>
              {results && results.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">{results.length} filas</span>
                  <ExportResultsMenu results={results} query={query} />
                </div>
              )}
            </div>
            <div className="flex-1 overflow-auto">
              {isLoading && <p className="p-4 text-muted-foreground">Ejecutando consulta...</p>}
              {error && <p className="p-4 text-destructive">{error}</p>}
              {results && results.length > 0 && (
                <Table>
                  <TableHeader>
                    <TableRow>
                      {Object.keys(results[0]).map(key => (
                        <TableHead key={key}>{key}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {results.map((row, index) => (
                      <TableRow key={index}>
                        {Object.values(row).map((value: any, i) => (
                          <TableCell key={i}>{value !== null && value !== undefined ? String(value) : 'NULL'}</TableCell>
                        ))}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              {results && results.length === 0 && (
                <p className="p-4 text-muted-foreground">La consulta se ejecutó correctamente pero no devolvió resultados.</p>
              )}
              {!isLoading && !error && !results && <p className="p-4 text-muted-foreground">Los resultados de la consulta aparecerán aquí.</p>}
            </div>
          </div>
        </div>
      </div>

      {/* Right Panel for Natural Language Query Input */}
      {ollamaConnected && (
        <RightPanel
          onQueryGenerated={handleQueryGenerated}
          onGenerateStart={() => setIsGeneratingQuery(true)}
          isLoading={isGeneratingQuery}
          disabled={!ollamaConnected}
          selectedModel={selectedModel}
          onPanelStateChange={setIsRightPanelOpen}
        />
      )}
    </>
  );
}
