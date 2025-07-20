"use client";

import { useState } from 'react';
import { useOllamaConfig } from '@/hooks/use-ollama-config';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Slider } from '@/components/ui/slider';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { InfoCircledIcon } from '@radix-ui/react-icons';

export function OllamaConfigPanel() {
  const {
    config,
    advancedConfig,
    updateConfig,
    updateAdvancedConfig,
    resetConfig,
    resetAdvancedConfig,
    envOverrides,
  } = useOllamaConfig();

  const [activeTab, setActiveTab] = useState('basic');

  const handleBasicConfigSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Form submission is handled by the hook in real-time
    // This is just to prevent default form submission
  };

  const handleAdvancedConfigSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Form submission is handled by the hook in real-time
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Configuración de Ollama</CardTitle>
        <CardDescription>
          Configura la conexión y opciones de Ollama para la generación de consultas SQL
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="basic">Básica</TabsTrigger>
            <TabsTrigger value="advanced">Avanzada</TabsTrigger>
          </TabsList>
          
          <TabsContent value="basic">
            <form onSubmit={handleBasicConfigSubmit} className="space-y-4 pt-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="host">Host</Label>
                    {envOverrides.host && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Configurado por variable de entorno</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </div>
                  <Input
                    id="host"
                    value={config.host}
                    onChange={(e) => updateConfig({ host: e.target.value })}
                    disabled={envOverrides.host}
                    placeholder="localhost"
                  />
                </div>
                
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="port">Puerto</Label>
                    {envOverrides.port && (
                      <TooltipProvider>
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                          </TooltipTrigger>
                          <TooltipContent>
                            <p>Configurado por variable de entorno</p>
                          </TooltipContent>
                        </Tooltip>
                      </TooltipProvider>
                    )}
                  </div>
                  <Input
                    id="port"
                    type="number"
                    value={config.port}
                    onChange={(e) => updateConfig({ port: parseInt(e.target.value, 10) })}
                    disabled={envOverrides.port}
                    placeholder="11434"
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="defaultModel">Modelo por defecto</Label>
                  {envOverrides.defaultModel && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Configurado por variable de entorno</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
                <Input
                  id="defaultModel"
                  value={config.defaultModel}
                  onChange={(e) => updateConfig({ defaultModel: e.target.value })}
                  disabled={envOverrides.defaultModel}
                  placeholder="llama3"
                />
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="timeout">Timeout (ms)</Label>
                  {envOverrides.timeout && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Configurado por variable de entorno</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
                <Input
                  id="timeout"
                  type="number"
                  value={config.timeout}
                  onChange={(e) => updateConfig({ timeout: parseInt(e.target.value, 10) })}
                  disabled={envOverrides.timeout}
                  placeholder="30000"
                />
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch
                  id="autoConnect"
                  checked={config.autoConnect}
                  onCheckedChange={(checked) => updateConfig({ autoConnect: checked })}
                  disabled={envOverrides.autoConnect}
                />
                <div className="flex items-center space-x-2">
                  <Label htmlFor="autoConnect">Conectar automáticamente</Label>
                  {envOverrides.autoConnect && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Configurado por variable de entorno</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch
                  id="enableHistory"
                  checked={config.enableHistory}
                  onCheckedChange={(checked) => updateConfig({ enableHistory: checked })}
                  disabled={envOverrides.enableHistory}
                />
                <div className="flex items-center space-x-2">
                  <Label htmlFor="enableHistory">Habilitar historial</Label>
                  {envOverrides.enableHistory && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Configurado por variable de entorno</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="maxHistoryItems">Máximo de elementos en historial</Label>
                  {envOverrides.maxHistoryItems && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Configurado por variable de entorno</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                </div>
                <Input
                  id="maxHistoryItems"
                  type="number"
                  value={config.maxHistoryItems}
                  onChange={(e) => updateConfig({ maxHistoryItems: parseInt(e.target.value, 10) })}
                  disabled={envOverrides.maxHistoryItems}
                  placeholder="100"
                />
              </div>
            </form>
          </TabsContent>
          
          <TabsContent value="advanced">
            <form onSubmit={handleAdvancedConfigSubmit} className="space-y-4 pt-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="temperature">Temperatura: {advancedConfig.temperature}</Label>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Controla la aleatoriedad de las respuestas (0.0 - 1.0)</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <Slider
                  id="temperature"
                  min={0}
                  max={1}
                  step={0.01}
                  value={[advancedConfig.temperature]}
                  onValueChange={(value) => updateAdvancedConfig({ temperature: value[0] })}
                />
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="topP">Top P: {advancedConfig.topP}</Label>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Probabilidad acumulativa para muestreo de núcleo (0.0 - 1.0)</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <Slider
                  id="topP"
                  min={0}
                  max={1}
                  step={0.01}
                  value={[advancedConfig.topP]}
                  onValueChange={(value) => updateAdvancedConfig({ topP: value[0] })}
                />
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="topK">Top K: {advancedConfig.topK}</Label>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Limita la selección a los K tokens más probables</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <Slider
                  id="topK"
                  min={0}
                  max={100}
                  step={1}
                  value={[advancedConfig.topK]}
                  onValueChange={(value) => updateAdvancedConfig({ topK: value[0] })}
                />
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="repeatPenalty">Penalización de repetición: {advancedConfig.repeatPenalty}</Label>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Penaliza la repetición de tokens (1.0 = sin penalización)</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <Slider
                  id="repeatPenalty"
                  min={1}
                  max={2}
                  step={0.01}
                  value={[advancedConfig.repeatPenalty]}
                  onValueChange={(value) => updateAdvancedConfig({ repeatPenalty: value[0] })}
                />
              </div>
              
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="numPredict">Número máximo de tokens: {advancedConfig.numPredict}</Label>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Número máximo de tokens a generar</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
                <Slider
                  id="numPredict"
                  min={64}
                  max={2048}
                  step={64}
                  value={[advancedConfig.numPredict]}
                  onValueChange={(value) => updateAdvancedConfig({ numPredict: value[0] })}
                />
              </div>
              
              <div className="flex items-center space-x-2">
                <Switch
                  id="debugMode"
                  checked={advancedConfig.debugMode}
                  onCheckedChange={(checked) => updateAdvancedConfig({ debugMode: checked })}
                />
                <div className="flex items-center space-x-2">
                  <Label htmlFor="debugMode">Modo debug</Label>
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <InfoCircledIcon className="h-4 w-4 text-muted-foreground" />
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>Muestra información adicional de depuración</p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                </div>
              </div>
            </form>
          </TabsContent>
        </Tabs>
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button 
          variant="outline" 
          onClick={() => activeTab === 'basic' ? resetConfig() : resetAdvancedConfig()}
        >
          Restaurar valores predeterminados
        </Button>
        <Button type="submit">Guardar cambios</Button>
      </CardFooter>
    </Card>
  );
}