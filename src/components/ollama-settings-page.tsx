"use client";

import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OllamaConfigPanel } from '@/components/ollama-config-panel';
import { PrivacyPreferencesPanel } from '@/components/privacy-preferences-panel';
import { SchemaFilterConfigPanel } from '@/components/schema-filter-config';
import { useOllamaConfig } from '@/hooks/use-ollama-config';
import { usePrivacyPreferences } from '@/hooks/use-privacy-preferences';
import { Connection, DatabaseSchema } from '@/lib/types';
import { SchemaFilterConfig } from '@/lib/schema-filter';

interface OllamaSettingsPageProps {
  connection?: Connection;
  schema?: DatabaseSchema;
  onSaveSchemaFilterConfig?: (config: SchemaFilterConfig) => void;
}

export function OllamaSettingsPage({ 
  connection, 
  schema,
  onSaveSchemaFilterConfig 
}: OllamaSettingsPageProps) {
  const [activeTab, setActiveTab] = useState('general');
  const { config: ollamaConfig } = useOllamaConfig();
  const { preferences } = usePrivacyPreferences();

  const handleSaveSchemaFilterConfig = (config: SchemaFilterConfig) => {
    if (onSaveSchemaFilterConfig) {
      onSaveSchemaFilterConfig(config);
    }
  };

  return (
    <div className="container mx-auto py-6 space-y-8">
      <div className="flex flex-col space-y-2">
        <h1 className="text-3xl font-bold">Configuración de Ollama</h1>
        <p className="text-muted-foreground">
          Configure la conexión a Ollama y las preferencias para la generación de consultas SQL
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="privacy">Privacidad</TabsTrigger>
          <TabsTrigger value="schema">Filtrado de Esquema</TabsTrigger>
        </TabsList>
        
        <TabsContent value="general" className="pt-6">
          <OllamaConfigPanel />
        </TabsContent>
        
        <TabsContent value="privacy" className="pt-6">
          <PrivacyPreferencesPanel />
        </TabsContent>
        
        <TabsContent value="schema" className="pt-6">
          {connection ? (
            <SchemaFilterConfigPanel 
              connection={connection} 
              schema={schema}
              onSaveConfig={handleSaveSchemaFilterConfig}
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-8 border rounded-lg">
              <p className="text-muted-foreground">
                Seleccione una conexión para configurar el filtrado de esquema
              </p>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <div className="bg-muted p-4 rounded-lg">
        <h3 className="font-medium mb-2">Configuración actual</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-sm font-medium">Conexión a Ollama</p>
            <p className="text-sm text-muted-foreground">{ollamaConfig.host}:{ollamaConfig.port}</p>
          </div>
          <div>
            <p className="text-sm font-medium">Modelo por defecto</p>
            <p className="text-sm text-muted-foreground">{ollamaConfig.defaultModel}</p>
          </div>
          <div>
            <p className="text-sm font-medium">Historial</p>
            <p className="text-sm text-muted-foreground">
              {preferences.queryHistory.enabled ? `Habilitado (máx. ${preferences.queryHistory.maxItems})` : 'Deshabilitado'}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium">Compartir esquema</p>
            <p className="text-sm text-muted-foreground">
              {preferences.schemaSharing.enabled ? 'Habilitado' : 'Deshabilitado'}
              {preferences.schemaSharing.enabled && preferences.schemaSharing.autoFilterSensitiveInfo ? ' (con filtrado automático)' : ''}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}