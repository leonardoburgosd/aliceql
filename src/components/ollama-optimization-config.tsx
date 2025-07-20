/**
 * Ollama Optimization Configuration Component
 * Allows users to configure optimization settings for Ollama
 */

import React, { useState, useEffect } from 'react';
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardFooter, 
  CardHeader, 
  CardTitle 
} from '@/components/ui/card';
import { 
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { queryResponseCache } from '@/lib/ollama-response-cache';
import { promptOptimizer } from '@/lib/ollama-prompt-optimizer';

interface OptimizationConfig {
  cache: {
    enabled: boolean;
    ttl: number;
    maxEntries: number;
  };
  prompt: {
    maxSchemaSize: number;
    maxTableColumns: number;
    maxRelations: number;
    maxHistoryItems: number;
    includeTableSamples: boolean;
    compressInstructions: boolean;
  };
  lazyLoading: {
    enabled: boolean;
    preloadComponents: boolean;
  };
}

const defaultConfig: OptimizationConfig = {
  cache: {
    enabled: true,
    ttl: 30 * 60 * 1000, // 30 minutes
    maxEntries: 100,
  },
  prompt: {
    maxSchemaSize: 10,
    maxTableColumns: 15,
    maxRelations: 20,
    maxHistoryItems: 3,
    includeTableSamples: false,
    compressInstructions: true,
  },
  lazyLoading: {
    enabled: true,
    preloadComponents: true,
  },
};

export function OllamaOptimizationConfig() {
  const [config, setConfig] = useState<OptimizationConfig>(defaultConfig);
  const [cacheStats, setCacheStats] = useState({ size: 0 });
  const [activeTab, setActiveTab] = useState('cache');
  const [isSaved, setIsSaved] = useState(false);

  // Load config from localStorage on mount
  useEffect(() => {
    try {
      const savedConfig = localStorage.getItem('ollama-optimization-config');
      if (savedConfig) {
        setConfig(JSON.parse(savedConfig));
      }
    } catch (error) {
      console.error('Error loading optimization config:', error);
    }

    // Update cache stats
    updateCacheStats();
  }, []);

  // Update cache stats
  const updateCacheStats = () => {
    setCacheStats({
      size: queryResponseCache.size(),
    });
  };

  // Save config to localStorage
  const saveConfig = () => {
    try {
      localStorage.setItem('ollama-optimization-config', JSON.stringify(config));
      
      // Apply config to cache and optimizer
      queryResponseCache.setConfig({
        enabled: config.cache.enabled,
        ttl: config.cache.ttl,
        maxEntries: config.cache.maxEntries,
      });
      
      promptOptimizer.setConfig({
        maxSchemaSize: config.prompt.maxSchemaSize,
        maxTableColumns: config.prompt.maxTableColumns,
        maxRelations: config.prompt.maxRelations,
        maxHistoryItems: config.prompt.maxHistoryItems,
        includeTableSamples: config.prompt.includeTableSamples,
        compressInstructions: config.prompt.compressInstructions,
      });
      
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2000);
      
      // Update cache stats
      updateCacheStats();
    } catch (error) {
      console.error('Error saving optimization config:', error);
    }
  };

  // Clear cache
  const clearCache = () => {
    queryResponseCache.clear();
    updateCacheStats();
  };

  // Reset config to defaults
  const resetConfig = () => {
    setConfig(defaultConfig);
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Optimización de Rendimiento</CardTitle>
        <CardDescription>
          Configura las opciones de optimización para mejorar el rendimiento de Ollama
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="cache">Cache</TabsTrigger>
            <TabsTrigger value="prompt">Prompts</TabsTrigger>
            <TabsTrigger value="lazyLoading">Carga Diferida</TabsTrigger>
          </TabsList>
          
          <TabsContent value="cache">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="cache-enabled">Habilitar Cache</Label>
                  <p className="text-sm text-muted-foreground">
                    Almacena respuestas para consultas similares
                  </p>
                </div>
                <Switch
                  id="cache-enabled"
                  checked={config.cache.enabled}
                  onCheckedChange={(checked) => 
                    setConfig({...config, cache: {...config.cache, enabled: checked}})
                  }
                />
              </div>
              
              <div>
                <Label htmlFor="cache-ttl">Tiempo de Vida (minutos)</Label>
                <div className="flex items-center gap-2">
                  <Slider
                    id="cache-ttl"
                    disabled={!config.cache.enabled}
                    min={1}
                    max={120}
                    step={1}
                    value={[config.cache.ttl / (60 * 1000)]}
                    onValueChange={(value) => 
                      setConfig({...config, cache: {...config.cache, ttl: value[0] * 60 * 1000}})
                    }
                  />
                  <span className="w-12 text-right">{config.cache.ttl / (60 * 1000)}</span>
                </div>
              </div>
              
              <div>
                <Label htmlFor="cache-max-entries">Entradas Máximas</Label>
                <div className="flex items-center gap-2">
                  <Slider
                    id="cache-max-entries"
                    disabled={!config.cache.enabled}
                    min={10}
                    max={500}
                    step={10}
                    value={[config.cache.maxEntries]}
                    onValueChange={(value) => 
                      setConfig({...config, cache: {...config.cache, maxEntries: value[0]}})
                    }
                  />
                  <span className="w-12 text-right">{config.cache.maxEntries}</span>
                </div>
              </div>
              
              <div className="pt-4 border-t">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h4 className="font-medium">Estadísticas de Cache</h4>
                    <p className="text-sm text-muted-foreground">
                      Entradas actuales: {cacheStats.size}
                    </p>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={clearCache}
                    disabled={!config.cache.enabled || cacheStats.size === 0}
                  >
                    Limpiar Cache
                  </Button>
                </div>
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="prompt">
            <div className="space-y-4">
              <div>
                <Label htmlFor="max-schema-size">Tablas Máximas en Esquema</Label>
                <div className="flex items-center gap-2">
                  <Slider
                    id="max-schema-size"
                    min={5}
                    max={50}
                    step={1}
                    value={[config.prompt.maxSchemaSize]}
                    onValueChange={(value) => 
                      setConfig({...config, prompt: {...config.prompt, maxSchemaSize: value[0]}})
                    }
                  />
                  <span className="w-12 text-right">{config.prompt.maxSchemaSize}</span>
                </div>
              </div>
              
              <div>
                <Label htmlFor="max-table-columns">Columnas Máximas por Tabla</Label>
                <div className="flex items-center gap-2">
                  <Slider
                    id="max-table-columns"
                    min={5}
                    max={50}
                    step={1}
                    value={[config.prompt.maxTableColumns]}
                    onValueChange={(value) => 
                      setConfig({...config, prompt: {...config.prompt, maxTableColumns: value[0]}})
                    }
                  />
                  <span className="w-12 text-right">{config.prompt.maxTableColumns}</span>
                </div>
              </div>
              
              <div>
                <Label htmlFor="max-relations">Relaciones Máximas</Label>
                <div className="flex items-center gap-2">
                  <Slider
                    id="max-relations"
                    min={5}
                    max={50}
                    step={1}
                    value={[config.prompt.maxRelations]}
                    onValueChange={(value) => 
                      setConfig({...config, prompt: {...config.prompt, maxRelations: value[0]}})
                    }
                  />
                  <span className="w-12 text-right">{config.prompt.maxRelations}</span>
                </div>
              </div>
              
              <div>
                <Label htmlFor="max-history-items">Elementos de Historial Máximos</Label>
                <div className="flex items-center gap-2">
                  <Slider
                    id="max-history-items"
                    min={0}
                    max={10}
                    step={1}
                    value={[config.prompt.maxHistoryItems]}
                    onValueChange={(value) => 
                      setConfig({...config, prompt: {...config.prompt, maxHistoryItems: value[0]}})
                    }
                  />
                  <span className="w-12 text-right">{config.prompt.maxHistoryItems}</span>
                </div>
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="include-table-samples">Incluir Muestras de Datos</Label>
                  <p className="text-sm text-muted-foreground">
                    Incluir ejemplos de datos en el contexto
                  </p>
                </div>
                <Switch
                  id="include-table-samples"
                  checked={config.prompt.includeTableSamples}
                  onCheckedChange={(checked) => 
                    setConfig({...config, prompt: {...config.prompt, includeTableSamples: checked}})
                  }
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="compress-instructions">Comprimir Instrucciones</Label>
                  <p className="text-sm text-muted-foreground">
                    Usar instrucciones más compactas para reducir tokens
                  </p>
                </div>
                <Switch
                  id="compress-instructions"
                  checked={config.prompt.compressInstructions}
                  onCheckedChange={(checked) => 
                    setConfig({...config, prompt: {...config.prompt, compressInstructions: checked}})
                  }
                />
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="lazyLoading">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="lazy-loading-enabled">Habilitar Carga Diferida</Label>
                  <p className="text-sm text-muted-foreground">
                    Cargar componentes solo cuando sean necesarios
                  </p>
                </div>
                <Switch
                  id="lazy-loading-enabled"
                  checked={config.lazyLoading.enabled}
                  onCheckedChange={(checked) => 
                    setConfig({...config, lazyLoading: {...config.lazyLoading, enabled: checked}})
                  }
                />
              </div>
              
              <div className="flex items-center justify-between">
                <div>
                  <Label htmlFor="preload-components">Precargar Componentes</Label>
                  <p className="text-sm text-muted-foreground">
                    Precargar componentes en segundo plano
                  </p>
                </div>
                <Switch
                  id="preload-components"
                  disabled={!config.lazyLoading.enabled}
                  checked={config.lazyLoading.preloadComponents}
                  onCheckedChange={(checked) => 
                    setConfig({...config, lazyLoading: {...config.lazyLoading, preloadComponents: checked}})
                  }
                />
              </div>
              
              <div className="pt-4 border-t">
                <Accordion type="single" collapsible>
                  <AccordionItem value="components">
                    <AccordionTrigger>Componentes con Carga Diferida</AccordionTrigger>
                    <AccordionContent>
                      <ul className="space-y-1 text-sm">
                        <li>• Panel de Configuración de Ollama</li>
                        <li>• Diálogo de Revisión de Consultas</li>
                        <li>• Panel de Preferencias de Privacidad</li>
                        <li>• Visualizador de Esquema</li>
                        <li>• Editor de Consultas Avanzado</li>
                      </ul>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button variant="outline" onClick={resetConfig}>
          Restaurar Valores
        </Button>
        <div className="flex items-center gap-2">
          {isSaved && (
            <span className="text-sm text-green-600">Configuración guardada</span>
          )}
          <Button onClick={saveConfig}>
            Guardar Configuración
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}