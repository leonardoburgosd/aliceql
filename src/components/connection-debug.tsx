"use client"

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Loader2, Bug, Database, Server, Globe } from 'lucide-react';
import type { Connection } from '@/lib/types';

interface ConnectionDebugProps {
  connection: Connection;
}

interface DebugStep {
  name: string;
  status: 'pending' | 'running' | 'success' | 'error';
  message?: string;
  details?: any;
  duration?: number;
}

export function ConnectionDebug({ connection }: ConnectionDebugProps) {
  const [steps, setSteps] = useState<DebugStep[]>([]);
  const [isRunning, setIsRunning] = useState(false);

  const updateStep = (stepName: string, updates: Partial<DebugStep>) => {
    setSteps(prev => prev.map(step => 
      step.name === stepName ? { ...step, ...updates } : step
    ));
  };

  const addStep = (step: DebugStep) => {
    setSteps(prev => [...prev, step]);
  };

  const runDiagnostic = async () => {
    setIsRunning(true);
    setSteps([]);

    // Paso 1: Validar datos de conexión
    addStep({
      name: 'Validación de datos',
      status: 'running',
      message: 'Validando parámetros de conexión...'
    });

    await new Promise(resolve => setTimeout(resolve, 500));

    const validationErrors = [];
    if (!connection.host) validationErrors.push('Host requerido');
    if (!connection.port) validationErrors.push('Puerto requerido');
    if (!connection.user) validationErrors.push('Usuario requerido');
    if (!connection.database) validationErrors.push('Base de datos requerida');

    if (validationErrors.length > 0) {
      updateStep('Validación de datos', {
        status: 'error',
        message: 'Errores de validación encontrados',
        details: validationErrors
      });
      setIsRunning(false);
      return;
    }

    updateStep('Validación de datos', {
      status: 'success',
      message: 'Datos de conexión válidos',
      details: {
        host: connection.host,
        port: connection.port,
        user: connection.user,
        database: connection.database,
        type: connection.type,
        hasPassword: !!connection.password
      }
    });

    // Paso 2: Probar conectividad básica
    addStep({
      name: 'Prueba de conexión',
      status: 'running',
      message: 'Probando conectividad con la base de datos...'
    });

    const startTime = Date.now();
    try {
      // Usar el endpoint específico para SQL Server si es necesario
      const endpoint = connection.type === 'sqlserver' ? '/api/test-sqlserver' : '/api/test-connection';
      
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(connection),
      });

      const duration = Date.now() - startTime;
      const result = await response.json();

      if (result.success) {
        updateStep('Prueba de conexión', {
          status: 'success',
          message: 'Conexión exitosa',
          details: result.serverInfo,
          duration
        });

        // Paso 3: Obtener esquema simplificado
        addStep({
          name: 'Obtener esquema',
          status: 'running',
          message: 'Obteniendo esquema de la base de datos...'
        });

        const schemaStartTime = Date.now();
        try {
          const schemaResponse = await fetch('/api/schema-simple', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(connection),
          });

          const schemaDuration = Date.now() - schemaStartTime;
          const schemaResult = await schemaResponse.json();

          if (schemaResponse.ok) {
            updateStep('Obtener esquema', {
              status: 'success',
              message: 'Esquema obtenido exitosamente',
              details: {
                tables: schemaResult.tables?.length || 0,
                relations: schemaResult.relations?.length || 0,
                procedures: schemaResult.procedures?.length || 0
              },
              duration: schemaDuration
            });

            // Paso 4: Probar consulta simple
            addStep({
              name: 'Ejecutar consulta',
              status: 'running',
              message: 'Probando ejecución de consulta...'
            });

            const queryStartTime = Date.now();
            const testQuery = connection.type === 'postgresql' 
              ? 'SELECT 1 as test_value' 
              : 'SELECT 1 as test_value';

            try {
              const queryResponse = await fetch('/api/query', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ connection, query: testQuery }),
              });

              const queryDuration = Date.now() - queryStartTime;
              const queryResult = await queryResponse.json();

              if (queryResponse.ok) {
                updateStep('Ejecutar consulta', {
                  status: 'success',
                  message: 'Consulta ejecutada exitosamente',
                  details: {
                    rowCount: queryResult.rowCount,
                    fieldsCount: queryResult.fields?.length || 0
                  },
                  duration: queryDuration
                });
              } else {
                updateStep('Ejecutar consulta', {
                  status: 'error',
                  message: 'Error ejecutando consulta',
                  details: queryResult
                });
              }
            } catch (queryError: any) {
              updateStep('Ejecutar consulta', {
                status: 'error',
                message: 'Error ejecutando consulta',
                details: { error: queryError.message }
              });
            }
          } else {
            updateStep('Obtener esquema', {
              status: 'error',
              message: 'Error obteniendo esquema',
              details: schemaResult,
              duration: schemaDuration
            });
          }
        } catch (schemaError: any) {
          updateStep('Obtener esquema', {
            status: 'error',
            message: 'Error obteniendo esquema',
            details: { error: schemaError.message }
          });
        }
      } else {
        updateStep('Prueba de conexión', {
          status: 'error',
          message: result.message || 'Error de conexión',
          details: result,
          duration
        });
      }
    } catch (error: any) {
      const duration = Date.now() - startTime;
      updateStep('Prueba de conexión', {
        status: 'error',
        message: 'Error de conectividad',
        details: { error: error.message },
        duration
      });
    }

    setIsRunning(false);
  };

  const getStatusIcon = (status: DebugStep['status']) => {
    switch (status) {
      case 'running':
        return <Loader2 className="w-4 h-4 animate-spin text-blue-500" />;
      case 'success':
        return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'error':
        return <XCircle className="w-4 h-4 text-red-500" />;
      default:
        return <div className="w-4 h-4 rounded-full bg-gray-300" />;
    }
  };

  const getStatusColor = (status: DebugStep['status']) => {
    switch (status) {
      case 'running':
        return 'bg-blue-100 text-blue-800';
      case 'success':
        return 'bg-green-100 text-green-800';
      case 'error':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const Icon = connection.type === 'postgresql' ? Globe : Server;

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Bug className="w-5 h-5" />
          Diagnóstico de Conexión
          <Icon className="w-4 h-4" />
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-2">
          <Button 
            onClick={runDiagnostic} 
            disabled={isRunning}
            size="sm"
          >
            {isRunning ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Database className="w-4 h-4 mr-2" />
            )}
            Ejecutar Diagnóstico
          </Button>
        </div>

        {steps.length > 0 && (
          <div className="space-y-3">
            {steps.map((step, index) => (
              <div key={index} className="border rounded-lg p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    {getStatusIcon(step.status)}
                    <span className="font-medium">{step.name}</span>
                    <Badge variant="outline" className={getStatusColor(step.status)}>
                      {step.status}
                    </Badge>
                  </div>
                  {step.duration && (
                    <span className="text-xs text-muted-foreground">
                      {step.duration}ms
                    </span>
                  )}
                </div>
                
                <p className="text-sm text-muted-foreground mb-2">
                  {step.message}
                </p>
                
                {step.details && (
                  <div className="text-xs bg-muted p-2 rounded">
                    <pre className="whitespace-pre-wrap">
                      {JSON.stringify(step.details, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}