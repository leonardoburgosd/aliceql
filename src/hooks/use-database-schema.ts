import { useState, useEffect } from 'react';
import { useLocalStorage } from './use-local-storage';
import type { Connection, DatabaseSchema } from '@/lib/types';
import { mockTables, mockRelations, mockStoredProcedures } from '@/lib/mock-data';

export function useDatabaseSchema() {
  const [activeConnectionId] = useLocalStorage<string | null>('activeConnectionId', null);
  const [connections] = useLocalStorage<Connection[]>('connections', []);
  const [schema, setSchema] = useState<DatabaseSchema>({
    tables: [],
    relations: [],
    procedures: []
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadSchema() {
      if (!activeConnectionId) {
        setSchema({ tables: [], relations: [], procedures: [] });
        return;
      }

      const connection = connections.find(c => c.id === activeConnectionId);
      if (!connection) {
        setError('Conexión no encontrada');
        return;
      }

      setLoading(true);
      setError(null);

      try {
        // Usar endpoint específico para SQL Server si es necesario
        if (connection.type === 'sqlserver') {
          console.log('Intentando obtener esquema de SQL Server...');
          const sqlServerResponse = await fetch('/api/sqlserver-schema', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(connection),
          });
          
          if (sqlServerResponse.ok) {
            const schemaData = await sqlServerResponse.json();
            console.log('Esquema de SQL Server obtenido exitosamente:', {
              tables: schemaData.tables?.length || 0,
              relations: schemaData.relations?.length || 0,
              procedures: schemaData.procedures?.length || 0
            });
            setSchema(schemaData);
            return; // Salir si el esquema de SQL Server se obtuvo correctamente
          } else {
            console.warn('Error obteniendo esquema de SQL Server, intentando con endpoint simplificado...');
          }
        }
        
        // Intentar con el endpoint simplificado genérico
        console.log('Intentando obtener esquema simplificado...');
        const schemaResponse = await fetch('/api/schema-simple', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(connection),
        });

        if (!schemaResponse.ok) {
          const errorData = await schemaResponse.json();
          throw new Error(errorData.message || 'Error al obtener esquema de base de datos');
        }

        const schemaData = await schemaResponse.json();
        console.log('Esquema obtenido exitosamente:', {
          tables: schemaData.tables?.length || 0,
          relations: schemaData.relations?.length || 0,
          procedures: schemaData.procedures?.length || 0
        });
        setSchema(schemaData);
      } catch (err) {
        console.error('Error loading schema:', err);
        
        // Obtener más detalles del error
        let errorMessage = 'Error desconocido';
        if (err instanceof Error) {
          errorMessage = err.message;
        }
        
        // Si es un error de respuesta HTTP, intentar obtener más detalles
        if (err instanceof Response) {
          try {
            const errorData = await err.json();
            errorMessage = errorData.message || errorData.error || 'Error de conexión';
          } catch {
            errorMessage = `Error HTTP ${err.status}: ${err.statusText}`;
          }
        }
        
        setError(errorMessage);
        
        // Intentar cargar componentes individuales si el esquema completo falla
        try {
          console.log('Intentando cargar componentes individuales...');
          
          // Cargar tablas (usando endpoint específico para SQL Server si es necesario)
          const tablesPromise = connection.type === 'sqlserver' 
            ? fetch('/api/sqlserver-tables', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(connection),
              }).then(async res => {
                if (!res.ok) {
                  const errorData = await res.json();
                  console.warn('Error loading SQL Server tables:', errorData);
                  // Intentar con el endpoint genérico como fallback
                  console.log('Trying generic tables endpoint as fallback...');
                  return fetch('/api/tables', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(connection),
                  }).then(res => res.ok ? res.json() : []);
                }
                return res.json();
              })
            : fetch('/api/tables', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(connection),
              }).then(async res => {
                if (!res.ok) {
                  const errorData = await res.json();
                  console.warn('Error loading tables:', errorData);
                  return [];
                }
                return res.json();
              });
          
          // Cargar relaciones
          const relationsPromise = fetch('/api/relations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(connection),
          }).then(async res => {
            if (!res.ok) {
              const errorData = await res.json();
              console.warn('Error loading relations:', errorData);
              return [];
            }
            return res.json();
          });
          
          // Cargar procedimientos (usando endpoint seguro)
          const proceduresPromise = fetch('/api/procedures-safe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(connection),
          }).then(async res => {
            if (!res.ok) {
              console.warn('Error loading procedures (non-critical):', res.status);
              return [];
            }
            const data = await res.json();
            console.log('Procedures loaded successfully:', data.length);
            return data;
          }).catch(error => {
            console.warn('Procedures fetch failed (non-critical):', error.message);
            return [];
          });
          
          // Esperar a que todas las promesas se resuelvan
          const [tables, relations, procedures] = await Promise.all([
            tablesPromise.catch((e) => {
              console.warn('Tables promise failed:', e);
              return [];
            }),
            relationsPromise.catch((e) => {
              console.warn('Relations promise failed:', e);
              return [];
            }),
            proceduresPromise.catch((e) => {
              console.warn('Procedures promise failed:', e);
              return [];
            })
          ]);
          
          // Si al menos obtuvimos algunas tablas, usar esos datos
          if (tables.length > 0) {
            console.log('Usando datos parciales obtenidos:', { 
              tables: tables.length, 
              relations: relations.length, 
              procedures: procedures.length 
            });
            setSchema({ tables, relations, procedures });
            
            // Solo mostrar error si no obtuvimos nada crítico
            if (relations.length === 0 && procedures.length === 0) {
              setError(`Conexión parcial: Solo se pudieron obtener tablas`);
            } else if (procedures.length === 0) {
              setError(`Conexión parcial: No se pudieron obtener procedimientos almacenados`);
            } else {
              setError(null); // Conexión exitosa con datos parciales
            }
          } else if (relations.length > 0 || procedures.length > 0) {
            console.log('Obtenidos algunos datos sin tablas');
            setSchema({ tables, relations, procedures });
            setError(`Conexión parcial: No se pudieron obtener tablas principales`);
          } else {
            throw new Error('No se pudieron obtener datos de la base de datos');
          }
        } catch (componentError) {
          console.error('Error loading schema components:', componentError);
          console.log('Usando datos simulados como fallback');
          // Fallback a datos simulados si todo falla
          setSchema({
            tables: mockTables,
            relations: mockRelations,
            procedures: mockStoredProcedures
          });
          setError(`${errorMessage} - Usando datos simulados`);
        }
      } finally {
        setLoading(false);
      }
    }

    loadSchema();
  }, [activeConnectionId, connections]);

  return { 
    tables: schema.tables, 
    relations: schema.relations, 
    procedures: schema.procedures,
    loading, 
    error 
  };
}