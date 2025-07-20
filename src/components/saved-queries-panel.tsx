'use client';

import React, { useState, useMemo } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { 
  Search, 
  Star, 
  Play, 
  Edit, 
  Trash2, 
  Tag, 
  Calendar,
  Copy,
  Download,
  Upload
} from "lucide-react";
import { SavedQuery } from '@/lib/saved-queries';
import { useSavedQueries } from '@/hooks/use-saved-queries';
import { toast } from "@/hooks/use-toast";
import { SaveQueryDialog } from './save-query-dialog';

interface SavedQueriesPanelProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelectQuery: (query: string) => void;
}

export function SavedQueriesPanel({ open, onOpenChange, onSelectQuery }: SavedQueriesPanelProps) {
  const {
    queries,
    isLoading,
    deleteQuery,
    toggleFavorite,
    updateQuery,
    exportQueries,
    importQueries,
  } = useSavedQueries();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [editingQuery, setEditingQuery] = useState<SavedQuery | null>(null);

  // Filtrar consultas
  const filteredQueries = useMemo(() => {
    let filtered = queries;

    // Filtrar por término de búsqueda
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(query => 
        query.name.toLowerCase().includes(term) ||
        query.query.toLowerCase().includes(term) ||
        query.description?.toLowerCase().includes(term) ||
        query.tags.some(tag => tag.toLowerCase().includes(term))
      );
    }

    // Filtrar por etiqueta
    if (selectedTag) {
      filtered = filtered.filter(query => query.tags.includes(selectedTag));
    }

    // Filtrar solo favoritos
    if (showFavoritesOnly) {
      filtered = filtered.filter(query => query.isFavorite);
    }

    // Ordenar por fecha de actualización (más recientes primero)
    return filtered.sort((a, b) => 
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  }, [queries, searchTerm, selectedTag, showFavoritesOnly]);

  // Obtener todas las etiquetas únicas
  const allTags = useMemo(() => {
    const tags = queries.flatMap(q => q.tags);
    return Array.from(new Set(tags)).sort();
  }, [queries]);

  const handleSelectQuery = (query: SavedQuery) => {
    onSelectQuery(query.query);
    onOpenChange(false);
    toast({
      title: "Consulta cargada",
      description: `"${query.name}" se ha cargado en el editor`,
      variant: "default",
    });
  };

  const handleDeleteQuery = async (query: SavedQuery) => {
    if (confirm(`¿Estás seguro de que quieres eliminar "${query.name}"?`)) {
      const result = await deleteQuery(query.id);
      if (result.success) {
        toast({
          title: "Consulta eliminada",
          description: `"${query.name}" ha sido eliminada`,
          variant: "default",
        });
      } else {
        toast({
          title: "Error",
          description: result.error || "No se pudo eliminar la consulta",
          variant: "destructive",
        });
      }
    }
  };

  const handleToggleFavorite = async (query: SavedQuery) => {
    const result = await toggleFavorite(query.id);
    if (result.success) {
      toast({
        title: query.isFavorite ? "Removido de favoritos" : "Agregado a favoritos",
        description: `"${query.name}"`,
        variant: "default",
      });
    }
  };

  const handleCopyQuery = (query: SavedQuery) => {
    navigator.clipboard.writeText(query.query);
    toast({
      title: "Consulta copiada",
      description: `"${query.name}" copiada al portapapeles`,
      variant: "default",
    });
  };

  const handleExport = () => {
    try {
      const data = exportQueries();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `consultas-guardadas-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      toast({
        title: "Consultas exportadas",
        description: "Las consultas se han exportado exitosamente",
        variant: "default",
      });
    } catch (error) {
      toast({
        title: "Error al exportar",
        description: "No se pudieron exportar las consultas",
        variant: "destructive",
      });
    }
  };

  const handleImport = () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = (event) => {
      const file = (event.target as HTMLInputElement).files?.[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const content = e.target?.result as string;
          const result = importQueries(content);
          
          if (result.success) {
            toast({
              title: "Consultas importadas",
              description: `${result.imported} consultas importadas exitosamente`,
              variant: "default",
            });
          } else {
            toast({
              title: "Error al importar",
              description: result.errors.join(', '),
              variant: "destructive",
            });
          }
        } catch (error) {
          toast({
            title: "Error al importar",
            description: "Archivo inválido",
            variant: "destructive",
          });
        }
      };
      reader.readAsText(file);
    };

    input.click();
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('es-ES', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="bg-[#1f1f1f] border-[#333333] text-gray-100 max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="text-white flex items-center justify-between">
              <span>Consultas Guardadas</span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleImport}
                  className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Importar
                </Button>
                {queries.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExport}
                    className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
                  >
                    <Download className="w-4 h-4 mr-2" />
                    Exportar
                  </Button>
                )}
              </div>
            </DialogTitle>
            <DialogDescription className="text-gray-400">
              Gestiona y reutiliza tus consultas SQL guardadas
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Filtros */}
            <div className="flex flex-col sm:flex-row gap-4">
              {/* Búsqueda */}
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar consultas..."
                  className="bg-[#333] border-[#555] text-gray-100 placeholder-gray-500 pl-10"
                />
              </div>

              {/* Filtro de favoritos */}
              <Button
                variant={showFavoritesOnly ? "default" : "outline"}
                size="sm"
                onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
                className={showFavoritesOnly 
                  ? "bg-yellow-600 hover:bg-yellow-700 text-white" 
                  : "bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
                }
              >
                <Star className={`w-4 h-4 mr-2 ${showFavoritesOnly ? 'fill-current' : ''}`} />
                Favoritos
              </Button>
            </div>

            {/* Etiquetas */}
            {allTags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                <Button
                  variant={selectedTag === null ? "default" : "outline"}
                  size="sm"
                  onClick={() => setSelectedTag(null)}
                  className={selectedTag === null 
                    ? "bg-blue-600 hover:bg-blue-700 text-white" 
                    : "bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
                  }
                >
                  Todas
                </Button>
                {allTags.map((tag) => (
                  <Button
                    key={tag}
                    variant={selectedTag === tag ? "default" : "outline"}
                    size="sm"
                    onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                    className={selectedTag === tag 
                      ? "bg-blue-600 hover:bg-blue-700 text-white" 
                      : "bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
                    }
                  >
                    <Tag className="w-3 h-3 mr-1" />
                    {tag}
                  </Button>
                ))}
              </div>
            )}

            {/* Lista de consultas */}
            <div className="space-y-2 max-h-96 overflow-auto">
              {isLoading ? (
                <div className="text-center py-8 text-gray-400">
                  Cargando consultas...
                </div>
              ) : filteredQueries.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  {queries.length === 0 
                    ? "No tienes consultas guardadas aún" 
                    : "No se encontraron consultas con los filtros aplicados"
                  }
                </div>
              ) : (
                filteredQueries.map((query) => (
                  <div
                    key={query.id}
                    className="bg-[#333] border border-[#555] rounded-lg p-4 hover:bg-[#3a3a3a] transition-colors"
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-medium text-white truncate">
                            {query.name}
                          </h3>
                          {query.isFavorite && (
                            <Star className="w-4 h-4 text-yellow-400 fill-current flex-shrink-0" />
                          )}
                        </div>
                        
                        {query.description && (
                          <p className="text-sm text-gray-400 mb-2 line-clamp-2">
                            {query.description}
                          </p>
                        )}

                        <div className="flex items-center gap-4 text-xs text-gray-500 mb-2">
                          <div className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatDate(query.updatedAt)}
                          </div>
                        </div>

                        {query.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mb-2">
                            {query.tags.map((tag) => (
                              <Badge
                                key={tag}
                                variant="secondary"
                                className="bg-blue-900/30 text-blue-300 border-blue-700/50 text-xs"
                              >
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        )}

                        <div className="bg-[#2a2a2a] rounded p-2 mt-2">
                          <pre className="text-xs text-gray-300 whitespace-pre-wrap font-mono overflow-hidden">
                            {query.query.substring(0, 150)}
                            {query.query.length > 150 && '...'}
                          </pre>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1 ml-4 flex-shrink-0">
                        <Button
                          size="sm"
                          onClick={() => handleSelectQuery(query)}
                          className="bg-[#2a7ad4] hover:bg-[#2468b8] text-white"
                        >
                          <Play className="w-4 h-4 mr-1" />
                          Usar
                        </Button>
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleCopyQuery(query)}
                          className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleToggleFavorite(query)}
                          className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
                        >
                          <Star className={`w-4 h-4 ${query.isFavorite ? 'fill-current text-yellow-400' : ''}`} />
                        </Button>
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setEditingQuery(query)}
                          className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDeleteQuery(query)}
                          className="bg-[#333] border-[#555] text-red-400 hover:bg-red-900/20"
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Diálogo de edición */}
      {editingQuery && (
        <SaveQueryDialog
          open={!!editingQuery}
          onOpenChange={(open) => !open && setEditingQuery(null)}
          query={editingQuery.query}
          existingQuery={editingQuery}
          onSave={async (queryData) => {
            const result = await updateQuery(editingQuery.id, queryData);
            if (result.success) {
              toast({
                title: "Consulta actualizada",
                description: `"${queryData.name}" ha sido actualizada`,
                variant: "default",
              });
              setEditingQuery(null);
            } else {
              toast({
                title: "Error",
                description: result.error || "No se pudo actualizar la consulta",
                variant: "destructive",
              });
            }
          }}
        />
      )}
    </>
  );
}