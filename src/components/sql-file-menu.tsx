'use client';

import React, { useState } from 'react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Save, Upload, FileCode, Plus, Bookmark, Library } from "lucide-react";
import { useSqlFileHandler } from "@/lib/sql-file-utils";
import { useSavedQueries } from "@/hooks/use-saved-queries";
import { toast } from "@/hooks/use-toast";
import { SaveQueryDialog } from "./save-query-dialog";
import { SavedQueriesPanel } from "./saved-queries-panel";

interface SqlFileMenuProps {
  query: string;
  onLoadQuery: (query: string) => void;
  onNewQuery: () => void;
}

export function SqlFileMenu({ query, onLoadQuery, onNewQuery }: SqlFileMenuProps) {
  const { saveQuery, loadQuery } = useSqlFileHandler();
  const { saveQuery: saveQueryToApp } = useSavedQueries();
  
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showSavedQueries, setShowSavedQueries] = useState(false);

  const handleSaveQuery = async () => {
    if (!query.trim()) {
      toast({
        title: "No hay consulta para guardar",
        description: "Escribe una consulta SQL antes de guardar",
        variant: "destructive",
      });
      return;
    }

    try {
      const saved = await saveQuery(query);
      if (saved) {
        toast({
          title: "Consulta guardada",
          description: "La consulta SQL se ha guardado exitosamente",
          variant: "default",
        });
      }
    } catch (error) {
      console.error('Error saving query:', error);
      toast({
        title: "Error al guardar",
        description: "No se pudo guardar la consulta SQL",
        variant: "destructive",
      });
    }
  };

  const handleLoadQuery = async () => {
    try {
      const loadedQuery = await loadQuery();
      if (loadedQuery) {
        onLoadQuery(loadedQuery);
        toast({
          title: "Consulta cargada",
          description: "La consulta SQL se ha cargado exitosamente",
          variant: "default",
        });
      }
    } catch (error) {
      console.error('Error loading query:', error);
      toast({
        title: "Error al cargar",
        description: "No se pudo cargar la consulta SQL",
        variant: "destructive",
      });
    }
  };

  const handleSaveToApp = () => {
    if (!query.trim()) {
      toast({
        title: "No hay consulta para guardar",
        description: "Escribe una consulta SQL antes de guardar",
        variant: "destructive",
      });
      return;
    }
    setShowSaveDialog(true);
  };

  const handleSaveQueryToApp = async (queryData: any) => {
    const result = await saveQueryToApp(queryData);
    if (result.success) {
      toast({
        title: "Consulta guardada",
        description: `"${queryData.name}" se ha guardado en la aplicación`,
        variant: "default",
      });
    } else {
      toast({
        title: "Error al guardar",
        description: result.error || "No se pudo guardar la consulta",
        variant: "destructive",
      });
    }
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button 
            variant="outline" 
            size="sm"
            className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
          >
            <FileCode className="w-4 h-4 mr-2" />
            Archivo
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="bg-[#1f1f1f] border-[#333333] text-gray-100">
          <DropdownMenuItem 
            onClick={onNewQuery}
            className="hover:bg-[#333] cursor-pointer"
          >
            <Plus className="w-4 h-4 mr-2 text-blue-400" />
            Nueva Consulta
          </DropdownMenuItem>
          
          <DropdownMenuSeparator className="bg-[#444]" />
          
          <DropdownMenuItem 
            onClick={handleSaveToApp}
            className="hover:bg-[#333] cursor-pointer"
          >
            <Bookmark className="w-4 h-4 mr-2 text-purple-400" />
            Guardar en App
          </DropdownMenuItem>
          
          <DropdownMenuItem 
            onClick={() => setShowSavedQueries(true)}
            className="hover:bg-[#333] cursor-pointer"
          >
            <Library className="w-4 h-4 mr-2 text-purple-400" />
            Consultas Guardadas
          </DropdownMenuItem>
          
          <DropdownMenuSeparator className="bg-[#444]" />
          
          <DropdownMenuItem 
            onClick={handleSaveQuery}
            className="hover:bg-[#333] cursor-pointer"
          >
            <Save className="w-4 h-4 mr-2 text-green-400" />
            Guardar Archivo
          </DropdownMenuItem>
          
          <DropdownMenuItem 
            onClick={handleLoadQuery}
            className="hover:bg-[#333] cursor-pointer"
          >
            <Upload className="w-4 h-4 mr-2 text-yellow-400" />
            Cargar Archivo
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {/* Diálogo para guardar consulta en la app */}
      <SaveQueryDialog
        open={showSaveDialog}
        onOpenChange={setShowSaveDialog}
        query={query}
        onSave={handleSaveQueryToApp}
      />

      {/* Panel de consultas guardadas */}
      <SavedQueriesPanel
        open={showSavedQueries}
        onOpenChange={setShowSavedQueries}
        onSelectQuery={onLoadQuery}
      />
    </>
  );
}