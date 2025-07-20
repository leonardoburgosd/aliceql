import { useState, useEffect, useCallback } from 'react';
import { useConnections } from './use-connections';
import { SchemaContextProvider, type SchemaContext } from '@/lib/schema-context-provider';
import type { Connection, DatabaseSchema } from '@/lib/types';

interface UseSchemaContextReturn {
  schema: DatabaseSchema | null;
  schemaContext: SchemaContext | null;
  loading: boolean;
  error: string | null;
  refreshSchema: () => Promise<void>;
  getContextForQuery: (naturalLanguageQuery: string) => Promise<SchemaContext | null>;
  getRelevantTables: (naturalLanguageQuery: string) => Promise<any[]>;
  buildContextString: () => Promise<string>;
  isSchemaAvailable: boolean;
}

export function useSchemaContext(): UseSchemaContextReturn {
  const { activeConnection, updateOllamaConfig } = useConnections();
  
  const [schema, setSchema] = useState<DatabaseSchema | null>(null);
  const [schemaContext, setSchemaContext] = useState<SchemaContext | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [schemaProvider, setSchemaProvider] = useState<SchemaContextProvider | null>(null);

  // Inicializar el proveedor de esquema cuando cambie la conexión
  useEffect(() => {
    if (activeConnection) {
      const provider = new SchemaContextProvider(activeConnection);
      setSchemaProvider(provider);
    } else {
      setSchemaProvider(null);
      setSchema(null);
      setSchemaContext(null);
      setError(null);
    }
  }, [activeConnection]);

  // Cargar esquema cuando se inicialice el proveedor
  useEffect(() => {
    async function loadSchema() {
      if (!schemaProvider || !activeConnection) {
        setSchema(null);
        setSchemaContext(null);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        console.log('Cargando esquema para conexión:', activeConnection.name);
        const loadedSchema = await schemaProvider.getSchema();
        
        setSchema(loadedSchema);
        
        // Crear contexto básico
        const contextString = await schemaProvider.buildContextString();
        const basicContext: SchemaContext = {
          schema: loadedSchema,
          formattedForPrompt: contextString,
          relevantTables: loadedSchema.tables,
          lastUpdated: new Date()
        };
        
        setSchemaContext(basicContext);
        
        console.log('Esquema cargado exitosamente:', {
          tables: loadedSchema.tables.length,
          relations: loadedSchema.relations.length,
          procedures: loadedSchema.procedures.length
        });
        
        // Actualizar la configuración de Ollama en la conexión si está habilitada
        if (activeConnection.ollamaEnabled) {
          updateOllamaConfig(activeConnection.id, {
            lastSchemaUpdate: new Date()
          });
        }
        
      } catch (err) {
        console.error('Error cargando esquema:', err);
        setError(err instanceof Error ? err.message : 'Error desconocido');
        setSchema(null);
        setSchemaContext(null);
      } finally {
        setLoading(false);
      }
    }

    loadSchema();
  }, [schemaProvider, activeConnection]);

  // Función para refrescar el esquema
  const refreshSchema = useCallback(async () => {
    if (!schemaProvider) {
      throw new Error('No hay proveedor de esquema disponible');
    }

    setLoading(true);
    setError(null);

    try {
      await schemaProvider.refreshSchema();
      const refreshedSchema = await schemaProvider.getSchema();
      
      setSchema(refreshedSchema);
      
      // Actualizar contexto
      const contextString = await schemaProvider.buildContextString();
      const refreshedContext: SchemaContext = {
        schema: refreshedSchema,
        formattedForPrompt: contextString,
        relevantTables: refreshedSchema.tables,
        lastUpdated: new Date()
      };
      
      setSchemaContext(refreshedContext);
      
      console.log('Esquema refrescado exitosamente');
    } catch (err) {
      console.error('Error refrescando esquema:', err);
      setError(err instanceof Error ? err.message : 'Error refrescando esquema');
      throw err;
    } finally {
      setLoading(false);
    }
  }, [schemaProvider]);

  // Función para obtener contexto específico para una consulta
  const getContextForQuery = useCallback(async (naturalLanguageQuery: string): Promise<SchemaContext | null> => {
    if (!schemaProvider) {
      console.warn('No hay proveedor de esquema disponible para obtener contexto');
      return null;
    }

    try {
      const queryContext = await schemaProvider.getContextForQuery(naturalLanguageQuery);
      return queryContext;
    } catch (err) {
      console.error('Error obteniendo contexto para consulta:', err);
      return null;
    }
  }, [schemaProvider]);

  // Función para obtener tablas relevantes
  const getRelevantTables = useCallback(async (naturalLanguageQuery: string) => {
    if (!schemaProvider) {
      console.warn('No hay proveedor de esquema disponible para obtener tablas relevantes');
      return [];
    }

    try {
      const relevantTables = await schemaProvider.getRelevantTables(naturalLanguageQuery);
      return relevantTables;
    } catch (err) {
      console.error('Error obteniendo tablas relevantes:', err);
      return [];
    }
  }, [schemaProvider]);

  // Función para construir cadena de contexto
  const buildContextString = useCallback(async (): Promise<string> => {
    if (!schemaProvider) {
      return 'No hay esquema disponible';
    }

    try {
      return await schemaProvider.buildContextString();
    } catch (err) {
      console.error('Error construyendo cadena de contexto:', err);
      return 'Error obteniendo esquema de base de datos';
    }
  }, [schemaProvider]);

  return {
    schema,
    schemaContext,
    loading,
    error,
    refreshSchema,
    getContextForQuery,
    getRelevantTables,
    buildContextString,
    isSchemaAvailable: schema !== null && !loading
  };
}

// Hook específico para componentes que solo necesitan verificar si Ollama está habilitado
export function useOllamaIntegration() {
  const { activeConnection, updateOllamaConfig, enableOllamaForConnection } = useConnections();

  const isOllamaEnabled = activeConnection?.ollamaEnabled ?? false;
  const ollamaConfig = activeConnection?.ollamaConfig;

  const toggleOllamaForConnection = useCallback((enabled: boolean) => {
    if (activeConnection) {
      enableOllamaForConnection(activeConnection.id, enabled);
    }
  }, [activeConnection, enableOllamaForConnection]);

  const updateCurrentConnectionOllamaConfig = useCallback((
    config: Partial<Connection['ollamaConfig']>
  ) => {
    if (activeConnection) {
      updateOllamaConfig(activeConnection.id, config);
    }
  }, [activeConnection, updateOllamaConfig]);

  return {
    activeConnection,
    isOllamaEnabled,
    ollamaConfig,
    updateOllamaConfig: updateCurrentConnectionOllamaConfig,
    toggleOllamaForConnection,
    hasActiveConnection: activeConnection !== null
  };
}