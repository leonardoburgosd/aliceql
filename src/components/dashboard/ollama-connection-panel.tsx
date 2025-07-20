"use client"

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import {
  CheckCircle,
  XCircle,
  Loader2,
  Bot,
  RefreshCw,
  Info,
  Zap,
  HardDrive
} from 'lucide-react';
import type { OllamaModel, OllamaConnection } from '@/lib/types';

interface OllamaConnectionPanelProps {
  onConnectionChange: (connected: boolean) => void;
  onModelChange?: (model: string | null) => void;
}

export function OllamaConnectionPanel({
  onConnectionChange,
  onModelChange
}: OllamaConnectionPanelProps) {
  const [connection, setConnection] = useState<OllamaConnection>({
    isConnected: false,
    host: 'localhost',
    port: 11434,
    availableModels: [],
    selectedModel: null
  });
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check connection status on component mount
  useEffect(() => {
    checkConnection();
  }, []);

  const checkConnection = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/ollama/status');
      const result = await response.json();

      if (result.success) {
        setConnection(prev => ({
          ...prev,
          isConnected: true
        }));
        onConnectionChange(true);
        await loadModels();
      } else {
        setConnection(prev => ({
          ...prev,
          isConnected: false,
          availableModels: [],
          selectedModel: null
        }));
        onConnectionChange(false);
        setError(result.error || 'No se pudo conectar con Ollama');
      }
    } catch (err) {
      setConnection(prev => ({
        ...prev,
        isConnected: false,
        availableModels: [],
        selectedModel: null
      }));
      onConnectionChange(false);
      setError('Error al verificar la conexión con Ollama');
    } finally {
      setIsLoading(false);
    }
  };

  const loadModels = async () => {
    setIsLoadingModels(true);

    try {
      const response = await fetch('/api/ollama/models');
      const result = await response.json();

      if (result.success) {
        const models = result.data?.models || [];

        // Buscar el modelo llama3 automáticamente
        const llama3Model = models.find(model =>
          model.name.toLowerCase().includes('llama3') ||
          model.name.toLowerCase() === 'llama3'
        );

        // Si encontramos llama3, seleccionarlo automáticamente
        const selectedModel = llama3Model ? llama3Model.name : connection.selectedModel;

        setConnection(prev => ({
          ...prev,
          availableModels: models,
          selectedModel: selectedModel
        }));

        // Notificar el cambio de modelo si encontramos llama3
        if (llama3Model && onModelChange) {
          onModelChange(llama3Model.name);
        }
      } else {
        setError(result.error?.message || result.error || 'Error al cargar los modelos');
      }
    } catch (err) {
      setError('Error al cargar los modelos disponibles');
    } finally {
      setIsLoadingModels(false);
    }
  };

  const handleModelSelect = (modelName: string) => {
    setConnection(prev => ({
      ...prev,
      selectedModel: modelName
    }));
    onModelChange?.(modelName);
  };

  const formatModelSize = (size: number): string => {
    const gb = size / (1024 * 1024 * 1024);
    return `${gb.toFixed(1)} GB`;
  };

  const getModelInfo = (model: OllamaModel) => {
    const info = [];
    if (model.details?.parameter_size) {
      info.push(model.details.parameter_size);
    }
    if (model.details?.quantization_level) {
      info.push(`Q${model.details.quantization_level}`);
    }
    return info.join(' • ');
  };

  return (
    <Card className="bg-[#1f1f1f] border-[#333]">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-blue-400" />
            <CardTitle className="text-gray-200">Ollama AI</CardTitle>
          </div>
          <div className="flex items-center gap-2">
            {connection.isConnected ? (
              <Badge variant="secondary" className="bg-green-500/20 text-green-400 border-green-500/30">
                <CheckCircle className="w-3 h-3 mr-1" />
                Conectado
              </Badge>
            ) : (
              <Badge variant="secondary" className="bg-red-500/20 text-red-400 border-red-500/30">
                <XCircle className="w-3 h-3 mr-1" />
                Desconectado
              </Badge>
            )}
          </div>
        </div>
        <CardDescription className="text-gray-400">
          Conecta con Ollama para generar consultas SQL usando IA
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Connection Status and Actions */}
        <div className="flex items-center gap-2">
          <Button
            onClick={checkConnection}
            disabled={isLoading}
            variant="outline"
            size="sm"
            className="bg-[#333333] text-gray-200 hover:bg-[#444444] border-[#444444]"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="w-4 h-4 mr-2" />
            )}
            {isLoading ? 'Verificando...' : 'Verificar Conexión'}
          </Button>

          {connection.isConnected && (
            <Button
              onClick={loadModels}
              disabled={isLoadingModels}
              variant="outline"
              size="sm"
              className="bg-[#333333] text-gray-200 hover:bg-[#444444] border-[#444444]"
            >
              {isLoadingModels ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4 mr-2" />
              )}
              Actualizar Modelos
            </Button>
          )}
        </div>

        {/* Error Display */}
        {error && (
          <Alert className="border-red-500/50 bg-red-500/10">
            <XCircle className="w-4 h-4 text-red-400" />
            <AlertDescription className="text-red-400">
              {error}
            </AlertDescription>
          </Alert>
        )}

        {/* Connection Info */}
        {connection.isConnected && (
          <div className="space-y-3">
            <Separator className="bg-[#333]" />

            <div className="text-sm text-gray-400">
              <div className="flex items-center gap-2 mb-2">
                <Info className="w-4 h-4" />
                <span>Información de Conexión</span>
              </div>
              <div className="ml-6 space-y-1">
                <div>Host: {connection.host}:{connection.port}</div>
                <div>Modelos disponibles: {connection.availableModels.length}</div>
              </div>
            </div>

            {/* Model Selection */}
            {connection.availableModels.length > 0 && (
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-200">
                  Seleccionar Modelo
                </label>
                <Select
                  value={connection.selectedModel || ""}
                  onValueChange={handleModelSelect}
                >
                  <SelectTrigger className="bg-[#333333] border-[#444444] text-gray-200">
                    <SelectValue placeholder="Selecciona un modelo..." />
                  </SelectTrigger>
                  <SelectContent className="bg-[#333333] border-[#444444]">
                    {connection.availableModels.map((model) => (
                      <SelectItem
                        key={model.name}
                        value={model.name}
                        className="text-gray-200 focus:bg-[#444444] focus:text-white"
                      >
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{model.name}</span>
                            <Badge variant="outline" className="text-xs">
                              <HardDrive className="w-3 h-3 mr-1" />
                              {formatModelSize(model.size)}
                            </Badge>
                          </div>
                          {getModelInfo(model) && (
                            <div className="text-xs text-gray-400 mt-1">
                              {getModelInfo(model)}
                            </div>
                          )}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Selected Model Info */}
            {connection.selectedModel && (
              <div className="bg-[#333333] rounded-lg p-3">
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="w-4 h-4 text-blue-400" />
                  <span className="text-sm font-medium text-gray-200">
                    Modelo Activo
                  </span>
                </div>
                <div className="text-sm text-gray-300">
                  {connection.selectedModel}
                </div>
                {(() => {
                  const selectedModelData = connection.availableModels.find(
                    m => m.name === connection.selectedModel
                  );
                  return selectedModelData && (
                    <div className="text-xs text-gray-400 mt-1">
                      {formatModelSize(selectedModelData.size)} • {getModelInfo(selectedModelData)}
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        )}

        {/* No Models Available */}
        {connection.isConnected && connection.availableModels.length === 0 && !isLoadingModels && (
          <Alert className="border-yellow-500/50 bg-yellow-500/10">
            <Info className="w-4 h-4 text-yellow-400" />
            <AlertDescription className="text-yellow-400">
              No hay modelos disponibles. Ejecuta <code className="bg-[#333] px-1 rounded">ollama pull llama3</code> para descargar el modelo recomendado.
            </AlertDescription>
          </Alert>
        )}

        {/* Not Connected Help */}
        {!connection.isConnected && !isLoading && (
          <Alert className="border-blue-500/50 bg-blue-500/10">
            <Info className="w-4 h-4 text-blue-400" />
            <AlertDescription className="text-blue-400">
              <div className="space-y-2">
                <div>Para usar Ollama, asegúrate de que esté instalado y ejecutándose:</div>
                <div className="text-xs bg-[#333] p-2 rounded font-mono">
                  # Instalar Ollama<br />
                  curl -fsSL https://ollama.ai/install.sh | sh<br /><br />
                  # Ejecutar Ollama<br />
                  ollama serve<br /><br />
                  # Descargar el modelo recomendado<br />
                  ollama pull llama3
                </div>
              </div>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}