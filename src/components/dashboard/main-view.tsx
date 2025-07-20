"use client"

import React, { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DatabaseDiagram } from './database-diagram';
import { SqlEditor } from './sql-editor';
import { Button } from '../ui/button';
import { Network, FileCode, Sparkles } from 'lucide-react';
import { OllamaConnectionPanel } from './ollama-connection-panel';

export function MainView() {

  const [isOllamaDialogOpen, setOllamaDialogOpen] = useState(false);
  const [ollamaConnected, setOllamaConnected] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string | null>(null);

  const handleOllamaConnectionChange = (connected: boolean) => {
    setOllamaConnected(connected);
  };

  const handleModelChange = (model: string | null) => {
    setSelectedModel(model);
  };

  return (
    <div className="flex-1 flex flex-col h-screen">
      <Tabs defaultValue="diagram" className="flex-1 flex flex-col h-full">
        <div className="flex items-center justify-between p-2 border-b border-[#333]">
          <TabsList className="bg-[#1f1f1f]">
            <TabsTrigger value="diagram" className="data-[state=active]:bg-[#2a7ad4] data-[state=active]:text-white">
              <Network className="w-4 h-4 mr-2"/>Diagram
            </TabsTrigger>
            <TabsTrigger value="editor" className="data-[state=active]:bg-[#2a7ad4] data-[state=active]:text-white">
              <FileCode className="w-4 h-4 mr-2" />SQL Editor
            </TabsTrigger>
          </TabsList>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              onClick={() => setOllamaDialogOpen(true)} 
              className={`${ollamaConnected ? 'bg-blue-600/20 border-blue-500/30 text-blue-400 hover:bg-blue-600/30' : 'bg-[#1f1f1f] border-[#333] hover:bg-[#333] text-gray-200'}`}
            >
              <Sparkles className="w-4 h-4 mr-2" /> 
              {ollamaConnected ? `Generar con IA${selectedModel ? ` (${selectedModel})` : ''}` : 'Conectar a Ollama'}
            </Button>

          </div>
        </div>
        <TabsContent value="diagram" className="flex-1 overflow-hidden mt-0 relative h-full min-h-0">
          <DatabaseDiagram />
        </TabsContent>
        <TabsContent value="editor" className="flex-1 flex flex-col mt-0 h-full">
          <SqlEditor ollamaConnected={ollamaConnected} selectedModel={selectedModel} />
        </TabsContent>
      </Tabs>

      
      {/* Ollama Connection Dialog */}
      {isOllamaDialogOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-[#1f1f1f] rounded-lg shadow-lg w-full max-w-md max-h-[90vh] overflow-auto">
            <div className="p-4 border-b border-[#333] flex justify-between items-center">
              <h2 className="text-lg font-semibold text-gray-200">Conexión a Ollama</h2>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setOllamaDialogOpen(false)}
                className="text-gray-400 hover:text-white"
              >
                ✕
              </Button>
            </div>
            <div className="p-4">
              <OllamaConnectionPanel 
                onConnectionChange={handleOllamaConnectionChange} 
                onModelChange={handleModelChange}
              />
            </div>
            <div className="p-4 border-t border-[#333] flex justify-end">
              <Button 
                variant="default" 
                onClick={() => setOllamaDialogOpen(false)}
                className="bg-blue-600 hover:bg-blue-700"
              >
                Cerrar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
