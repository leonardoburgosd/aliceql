"use client";

import { useState } from 'react';
import { useQueryHistory, useQueryHistoryConfig } from '@/hooks/use-query-history';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Checkbox } from '@/components/ui/checkbox';
import { formatDistanceToNow } from 'date-fns';
import { Trash2, Clock, Star, Search, Settings, Brain } from 'lucide-react';
import { QueryLearningConfig } from './query-learning-config';

interface QueryHistoryPanelProps {
  onSelectQuery?: (query: { naturalLanguage: string; generatedSQL: string }) => void;
}

export function QueryHistoryPanel({ onSelectQuery }: QueryHistoryPanelProps) {
  const { 
    connectionHistory, 
    getRecentQueries, 
    clearConnectionHistory,
    removeQuery
  } = useQueryHistory();
  
  const [selectedTab, setSelectedTab] = useState('recent');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedItems, setSelectedItems] = useState<string[]>([]);
  
  const recentQueries = getRecentQueries(20);
  
  // Filtrar historial por término de búsqueda
  const filteredHistory = connectionHistory.filter(query => 
    query.naturalLanguage.toLowerCase().includes(searchTerm.toLowerCase()) ||
    query.generatedSQL.toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  // Manejar selección de consulta
  const handleSelectQuery = (query: typeof connectionHistory[0]) => {
    if (onSelectQuery) {
      onSelectQuery({
        naturalLanguage: query.naturalLanguage,
        generatedSQL: query.finalSQL || query.generatedSQL
      });
    }
  };
  
  // Manejar selección de items para eliminar
  const handleToggleSelect = (id: string) => {
    setSelectedItems(prev => 
      prev.includes(id) 
        ? prev.filter(item => item !== id)
        : [...prev, id]
    );
  };
  
  // Eliminar items seleccionados
  const handleDeleteSelected = () => {
    selectedItems.forEach(id => removeQuery(id));
    setSelectedItems([]);
  };
  
  // Renderizar item de historial
  const renderHistoryItem = (query: typeof connectionHistory[0]) => {
    const isSelected = selectedItems.includes(query.id);
    const wasModified = query.wasModified;
    const timeAgo = formatDistanceToNow(new Date(query.timestamp), { addSuffix: true });
    
    return (
      <div 
        key={query.id}
        className={`p-3 border-b hover:bg-slate-50 cursor-pointer flex items-start gap-2 ${
          isSelected ? 'bg-blue-50' : ''
        }`}
      >
        <div className="pt-1">
          <Checkbox 
            checked={isSelected}
            onCheckedChange={() => handleToggleSelect(query.id)}
            aria-label="Select query"
          />
        </div>
        <div 
          className="flex-1"
          onClick={() => handleSelectQuery(query)}
        >
          <div className="font-medium line-clamp-2">{query.naturalLanguage}</div>
          <div className="text-xs text-slate-500 mt-1 line-clamp-1 font-mono">
            {query.finalSQL || query.generatedSQL}
          </div>
          <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
            <span>{timeAgo}</span>
            {wasModified && (
              <span className="text-amber-600 flex items-center gap-1">
                <Star className="h-3 w-3" /> Modificada
              </span>
            )}
          </div>
        </div>
      </div>
    );
  };
  
  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b">
        <h3 className="text-lg font-medium">Historial de Consultas</h3>
        <p className="text-sm text-slate-500">
          {connectionHistory.length} consultas guardadas
        </p>
      </div>
      
      <div className="p-3 border-b">
        <div className="relative">
          <Search className="absolute left-2 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar en el historial..."
            className="w-full pl-8 pr-4 py-2 border rounded-md text-sm"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>
      
      <Tabs 
        defaultValue="recent" 
        value={selectedTab}
        onValueChange={setSelectedTab}
        className="flex-1 flex flex-col"
      >
        <div className="px-3 border-b">
          <TabsList className="w-full justify-start">
            <TabsTrigger value="recent" className="flex items-center gap-1">
              <Clock className="h-4 w-4" /> Recientes
            </TabsTrigger>
            <TabsTrigger value="all" className="flex items-center gap-1">
              Todas
            </TabsTrigger>
            <TabsTrigger value="learning" className="flex items-center gap-1 ml-auto">
              <Brain className="h-4 w-4" /> Aprendizaje
            </TabsTrigger>
          </TabsList>
        </div>
        
        <TabsContent value="recent" className="flex-1 flex flex-col">
          <ScrollArea className="flex-1">
            {recentQueries.length > 0 ? (
              recentQueries.map(renderHistoryItem)
            ) : (
              <div className="p-6 text-center text-slate-500">
                No hay consultas recientes
              </div>
            )}
          </ScrollArea>
        </TabsContent>
        
        <TabsContent value="all" className="flex-1 flex flex-col">
          <ScrollArea className="flex-1">
            {filteredHistory.length > 0 ? (
              filteredHistory.map(renderHistoryItem)
            ) : (
              <div className="p-6 text-center text-slate-500">
                {searchTerm ? 'No se encontraron resultados' : 'No hay consultas guardadas'}
              </div>
            )}
          </ScrollArea>
        </TabsContent>
        
        <TabsContent value="learning" className="flex-1 flex flex-col p-4">
          <QueryLearningConfig />
        </TabsContent>
      </Tabs>
      
      <div className="p-3 border-t flex justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => clearConnectionHistory(connectionHistory[0]?.connectionId || '')}
          disabled={connectionHistory.length === 0}
          className="text-red-500 hover:text-red-700"
        >
          <Trash2 className="h-4 w-4 mr-1" /> Limpiar historial
        </Button>
        
        {selectedItems.length > 0 && (
          <Button
            variant="outline"
            size="sm"
            onClick={handleDeleteSelected}
          >
            Eliminar seleccionados ({selectedItems.length})
          </Button>
        )}
      </div>
    </div>
  );
}