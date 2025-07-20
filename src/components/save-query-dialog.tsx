'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { X, Plus, Star } from "lucide-react";
import { SavedQuery } from '@/lib/saved-queries';

interface SaveQueryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  query: string;
  onSave: (queryData: Omit<SavedQuery, 'id' | 'createdAt' | 'updatedAt'>) => void;
  existingQuery?: SavedQuery; // Para editar consulta existente
}

export function SaveQueryDialog({ 
  open, 
  onOpenChange, 
  query, 
  onSave, 
  existingQuery 
}: SaveQueryDialogProps) {
  const [name, setName] = useState(existingQuery?.name || '');
  const [description, setDescription] = useState(existingQuery?.description || '');
  const [tags, setTags] = useState<string[]>(existingQuery?.tags || []);
  const [newTag, setNewTag] = useState('');
  const [isFavorite, setIsFavorite] = useState(existingQuery?.isFavorite || false);
  const [isLoading, setIsLoading] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;

    setIsLoading(true);
    try {
      const queryData = {
        name: name.trim(),
        query,
        description: description.trim() || undefined,
        tags,
        isFavorite,
      };

      onSave(queryData);
      
      // Limpiar formulario
      setName('');
      setDescription('');
      setTags([]);
      setNewTag('');
      setIsFavorite(false);
      
      onOpenChange(false);
    } catch (error) {
      console.error('Error saving query:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const addTag = () => {
    const tag = newTag.trim().toLowerCase();
    if (tag && !tags.includes(tag)) {
      setTags([...tags, tag]);
      setNewTag('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setTags(tags.filter(tag => tag !== tagToRemove));
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (newTag.trim()) {
        addTag();
      } else if (name.trim()) {
        handleSave();
      }
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-[#1f1f1f] border-[#333333] text-gray-100 max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white">
            {existingQuery ? 'Editar Consulta' : 'Guardar Consulta'}
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            {existingQuery 
              ? 'Modifica los detalles de tu consulta guardada'
              : 'Guarda esta consulta para reutilizarla más tarde'
            }
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Nombre */}
          <div className="space-y-2">
            <Label htmlFor="query-name" className="text-gray-200">
              Nombre *
            </Label>
            <Input
              id="query-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ej: Consulta de usuarios activos"
              className="bg-[#333] border-[#555] text-gray-100 placeholder-gray-500"
              autoFocus
            />
          </div>

          {/* Descripción */}
          <div className="space-y-2">
            <Label htmlFor="query-description" className="text-gray-200">
              Descripción
            </Label>
            <Textarea
              id="query-description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Descripción opcional de la consulta..."
              className="bg-[#333] border-[#555] text-gray-100 placeholder-gray-500 resize-none"
              rows={2}
            />
          </div>

          {/* Etiquetas */}
          <div className="space-y-2">
            <Label className="text-gray-200">Etiquetas</Label>
            
            {/* Etiquetas existentes */}
            {tags.length > 0 && (
              <div className="flex flex-wrap gap-1 mb-2">
                {tags.map((tag) => (
                  <Badge
                    key={tag}
                    variant="secondary"
                    className="bg-blue-900/30 text-blue-300 border-blue-700/50 text-xs"
                  >
                    {tag}
                    <button
                      onClick={() => removeTag(tag)}
                      className="ml-1 hover:text-blue-100"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </Badge>
                ))}
              </div>
            )}

            {/* Agregar nueva etiqueta */}
            <div className="flex gap-2">
              <Input
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="Agregar etiqueta..."
                className="bg-[#333] border-[#555] text-gray-100 placeholder-gray-500 text-sm"
              />
              <Button
                type="button"
                onClick={addTag}
                disabled={!newTag.trim()}
                size="sm"
                variant="outline"
                className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
              >
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </div>

          {/* Favorito */}
          <div className="flex items-center space-x-2">
            <button
              type="button"
              onClick={() => setIsFavorite(!isFavorite)}
              className={`flex items-center space-x-2 p-2 rounded-md transition-colors ${
                isFavorite 
                  ? 'bg-yellow-900/30 text-yellow-300 border border-yellow-700/50' 
                  : 'bg-[#333] text-gray-400 border border-[#555] hover:bg-[#444]'
              }`}
            >
              <Star className={`w-4 h-4 ${isFavorite ? 'fill-current' : ''}`} />
              <span className="text-sm">Marcar como favorito</span>
            </button>
          </div>

          {/* Vista previa de la consulta */}
          <div className="space-y-2">
            <Label className="text-gray-200">Vista previa</Label>
            <div className="bg-[#333] border border-[#555] rounded-md p-3 max-h-32 overflow-auto">
              <pre className="text-xs text-gray-300 whitespace-pre-wrap font-mono">
                {query.substring(0, 200)}
                {query.length > 200 && '...'}
              </pre>
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleSave}
            disabled={!name.trim() || isLoading}
            className="bg-[#2a7ad4] hover:bg-[#2468b8] text-white"
          >
            {isLoading ? 'Guardando...' : (existingQuery ? 'Actualizar' : 'Guardar')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}