"use client"

import React, { useState, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  Wand2, 
  Loader2, 
  History, 
  Clock, 
  Trash2,
  MessageSquare,
  Sparkles
} from 'lucide-react';
import { useQueryHistory, useQueryHistoryConfig } from '@/hooks/use-query-history';
import { useConnections } from '@/hooks/use-connections';
import { formatDistanceToNow } from 'date-fns';
import type { QueryHistory } from '@/lib/types';

interface NaturalLanguageQueryInputProps {
  onQueryGenerated: (sql: string, explanation: string, naturalLanguage: string) => void;
  onGenerateStart?: () => void;
  isLoading: boolean;
  disabled: boolean;
  selectedModel?: string | null;
}

export function NaturalLanguageQueryInput({ 
  onQueryGenerated, 
  onGenerateStart,
  isLoading, 
  disabled,
  selectedModel 
}: NaturalLanguageQueryInputProps) {
  const [query, setQuery] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { activeConnectionId, activeConnection } = useConnections();
  const { 
    connectionHistory, 
    addQuery, 
    getRecentQueries, 
    clearConnectionHistory 
  } = useQueryHistory();
  const { config } = useQueryHistoryConfig();

  const handleGenerate = async () => {
    if (!query.trim() || isLoading || disabled || !activeConnectionId || !activeConnection) return;
    
    // Notify parent component that generation is starting
    onGenerateStart?.();

    try {
      // Get similar queries from history for context
      const similarQueries = getSimilarQueriesForContext(query.trim());
      
      // Determine if we should use learning features
      const useLearning = config.enableHistory && config.enableLearning;
      
      const response = await fetch('/api/ollama/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          naturalLanguage: query.trim(),
          connection: activeConnection,
          selectedModel: selectedModel,
          queryHistory: config.enableHistory ? similarQueries : [],
          learningConfig: {
            enableLearning: useLearning,
            learningThreshold: config.learningThreshold || 3,
            applyPatterns: config.applyPatterns || true
          }
        }),
      });

      const result = await response.json();

      if (result.success) {
        // Save to query history using our hook
        if (config.enableHistory) {
          addQuery({
            naturalLanguage: query.trim(),
            generatedSQL: result.data.generatedSQL,
            finalSQL: result.data.generatedSQL,
            wasModified: false,
            connectionId: activeConnectionId
          });
        }
        
        onQueryGenerated(
          result.data.generatedSQL, 
          result.data.explanation, 
          query.trim()
        );
        setQuery(''); // Clear input after successful generation
      } else {
        // Handle error - show error message and notify parent that generation ended
        console.error('Error generating query:', result.error);
        
        // You can add a toast notification here if you have a toast system
        // toast.error(result.error || 'Error al generar la consulta');
        
        // Notify parent that generation has ended (even with error)
        onQueryGenerated('', `Error: ${result.error || 'No se pudo generar la consulta'}`, query.trim());
      }
    } catch (error) {
      console.error('Error generating query:', error);
      
      // You can add a toast notification here if you have a toast system
      // toast.error('Error de conexión al generar la consulta');
      
      // Notify parent that generation has ended (even with error)
      onQueryGenerated('', `Error: ${error instanceof Error ? error.message : 'Error de conexión'}`, query.trim());
    }
  };

  const handleHistoryItemClick = (item: QueryHistory) => {
    setQuery(item.naturalLanguage);
    setShowHistory(false);
    textareaRef.current?.focus();
  };
  
  // Get similar queries for context
  const getSimilarQueriesForContext = (naturalLanguage: string) => {
    if (!activeConnectionId) return [];
    
    // Use the QueryHistoryAnalyzer to find similar queries
    const { QueryHistoryAnalyzer } = require('@/lib/query-history-analyzer');
    const relevantHistory = connectionHistory.filter(item => 
      item.connectionId === activeConnectionId
    );
    
    // Return the most similar queries based on the natural language input
    return QueryHistoryAnalyzer.findSimilarQueries(naturalLanguage, relevantHistory, 5);
  };

  const handleClearHistory = () => {
    if (activeConnectionId) {
      clearConnectionHistory(activeConnectionId);
    }
  };

  const formatTimestamp = (timestamp: Date) => {
    return formatDistanceToNow(new Date(timestamp), { addSuffix: true });
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleGenerate();
    }
  };

  const exampleQueries = [
    "Muestra todos los usuarios registrados en el último mes",
    "¿Cuáles son los productos más vendidos?",
    "Lista las órdenes pendientes con sus clientes",
    "Encuentra usuarios que no han hecho pedidos",
    "Calcula el total de ventas por categoría"
  ];

  return (
    <Card className="bg-[#1f1f1f] border-[#333]">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-400" />
            <CardTitle className="text-gray-200">Consulta en Lenguaje Natural</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            {selectedModel && (
              <Badge variant="outline" className="text-xs text-blue-400 border-blue-400/30">
                {selectedModel}
              </Badge>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowHistory(!showHistory)}
              className="text-gray-400 hover:text-gray-200"
            >
              <History className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Query Input */}
        <div className="space-y-2">
          <Textarea
            ref={textareaRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Describe qué información necesitas de tu base de datos...&#10;&#10;Ejemplos:&#10;• Muestra todos los usuarios activos&#10;• ¿Cuáles son las ventas del último trimestre?&#10;• Lista los productos con stock bajo"
            className="bg-[#333333] border-[#444444] text-gray-200 placeholder:text-gray-500 min-h-[100px] resize-none"
            disabled={disabled}
          />
          
          <div className="flex items-center justify-between">
            <div className="text-xs text-gray-500">
              {disabled ? 'Conecta con Ollama para generar consultas' : 'Ctrl+Enter para generar'}
            </div>
            <div className="text-xs text-gray-500">
              {query.length}/500
            </div>
          </div>
        </div>

        {/* Generate Button */}
        <Button
          onClick={handleGenerate}
          disabled={!query.trim() || isLoading || disabled}
          className="w-full bg-purple-600 hover:bg-purple-700 text-white"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Generando consulta...
            </>
          ) : (
            <>
              <Wand2 className="w-4 h-4 mr-2" />
              Generar Consulta SQL
            </>
          )}
        </Button>

        {/* Example Queries */}
        {!showHistory && query.length === 0 && (
          <div className="space-y-2">
            <div className="text-sm font-medium text-gray-300">Ejemplos:</div>
            <div className="space-y-1">
              {exampleQueries.map((example, index) => (
                <button
                  key={index}
                  onClick={() => setQuery(example)}
                  disabled={disabled}
                  className="text-left text-xs text-gray-400 hover:text-gray-200 block w-full p-2 rounded bg-[#333333] hover:bg-[#444444] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <MessageSquare className="w-3 h-3 inline mr-2" />
                  {example}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* History Panel */}
        {showHistory && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium text-gray-300 flex items-center gap-2">
                <History className="w-4 h-4" />
                Historial de Consultas
              </div>
              {connectionHistory.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleClearHistory}
                  className="text-gray-400 hover:text-red-400"
                >
                  <Trash2 className="w-4 h-4" />
                </Button>
              )}
            </div>

            <Separator className="bg-[#333]" />

            {connectionHistory.length === 0 ? (
              <div className="text-center py-4 text-gray-500 text-sm">
                No hay consultas en el historial
              </div>
            ) : (
              <ScrollArea className="h-[200px]">
                <div className="space-y-2">
                  {getRecentQueries(10).map((item) => (
                    <button
                      key={item.id}
                      onClick={() => handleHistoryItemClick(item)}
                      className="w-full text-left p-3 rounded bg-[#333333] hover:bg-[#444444] transition-colors"
                    >
                      <div className="text-sm text-gray-200 mb-1">
                        {item.naturalLanguage}
                      </div>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Clock className="w-3 h-3" />
                        {formatTimestamp(item.timestamp)}
                        {item.wasModified && (
                          <Badge variant="outline" className="text-xs">
                            Modificada
                          </Badge>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              </ScrollArea>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}