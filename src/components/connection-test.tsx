"use client"

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import type { Connection } from '@/lib/types';

interface ConnectionTestProps {
  connection: Connection;
}

interface TestResult {
  success: boolean;
  message: string;
  serverInfo?: any;
  error?: string;
  details?: string;
}

export function ConnectionTest({ connection }: ConnectionTestProps) {
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const testConnection = async () => {
    setIsLoading(true);
    setTestResult(null);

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

      const result = await response.json();
      setTestResult(result);
    } catch (error) {
      setTestResult({
        success: false,
        message: 'Error al probar la conexión',
        error: error instanceof Error ? error.message : 'Error desconocido'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Button
          onClick={testConnection}
          disabled={isLoading}
          variant="outline"
          size="sm"
          className="bg-[#333333] text-gray-200 hover:bg-[#444444] border-[#444444]"
        >
          {isLoading ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <CheckCircle className="w-4 h-4 mr-2" />
          )}
          Probar Conexión
        </Button>
      </div>

      {testResult && (
        <Alert className={testResult.success ? "border-green-500" : "border-red-500"}>
          <div className="flex items-start gap-2">
            {testResult.success ? (
              <CheckCircle className="w-5 h-5 text-green-500 mt-0.5" />
            ) : (
              <XCircle className="w-5 h-5 text-red-500 mt-0.5" />
            )}
            <div className="flex-1">
              <AlertDescription>
                <div className="font-medium mb-2">
                  {testResult.success ? 'Conexión exitosa' : 'Error de conexión'}
                </div>
                <div className="text-sm text-muted-foreground mb-2">
                  {testResult.message}
                </div>

                {testResult.success && testResult.serverInfo && (
                  <div className="text-xs space-y-1 bg-muted p-2 rounded">
                    <div><strong>Base de datos:</strong> {testResult.serverInfo.database}</div>
                    {testResult.serverInfo.serverName && (
                      <div><strong>Servidor:</strong> {testResult.serverInfo.serverName}</div>
                    )}
                    {testResult.serverInfo.currentUser && (
                      <div><strong>Usuario:</strong> {testResult.serverInfo.currentUser}</div>
                    )}
                    {testResult.serverInfo.version && (
                      <div><strong>Versión:</strong> {testResult.serverInfo.version.substring(0, 100)}...</div>
                    )}
                  </div>
                )}

                {!testResult.success && (
                  <div className="text-xs space-y-1 bg-muted p-2 rounded">
                    {testResult.error && (
                      <div><strong>Error:</strong> {testResult.error}</div>
                    )}
                    {testResult.details && (
                      <div><strong>Detalles:</strong> {testResult.details}</div>
                    )}
                  </div>
                )}
              </AlertDescription>
            </div>
          </div>
        </Alert>
      )}
    </div>
  );
}