'use client';

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Upload, 
  Eye, 
  EyeOff, 
  RefreshCw, 
  FileText, 
  Shield, 
  AlertTriangle,
  CheckCircle 
} from 'lucide-react';
import { useConnectionBackup } from '@/hooks/use-connection-backup';
import type { Connection } from '@/lib/types';
import type { ExportData } from '@/lib/encryption';

interface ConnectionImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onImport: (connections: Connection[], replaceAll: boolean) => void;
  existingConnections: Connection[];
}

export function ConnectionImportDialog({ 
  open, 
  onOpenChange, 
  onImport,
  existingConnections 
}: ConnectionImportDialogProps) {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [importData, setImportData] = useState<ExportData | null>(null);
  const [replaceAll, setReplaceAll] = useState(false);
  const [step, setStep] = useState<'select' | 'decrypt' | 'confirm'>('select');
  
  const { importConnections, isImporting, setSelectedFileContent } = useConnectionBackup();

  const handleFileSelect = async () => {
    setError('');
    
    try {
      // Cargar el archivo directamente
      const fileContent = await loadFileWeb();
      
      if (!fileContent) {
        // Usuario canceló la selección
        return;
      }
      
      // Validar que sea un archivo de backup válido
      const validation = await validateBackupFile(fileContent);
      if (!validation.isValid) {
        setError(validation.error || 'Archivo de backup inválido');
        return;
      }
      
      // Guardar el contenido del archivo para uso posterior
      setSelectedFileContent(fileContent);
      
      // Si es válido, pasar al siguiente paso
      setStep('decrypt');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al cargar el archivo');
    }
  };

  // Función para cargar archivo desde el navegador
  const loadFileWeb = (): Promise<string> => {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.sqlbak,.json';
      
      input.onchange = (event) => {
        const file = (event.target as HTMLInputElement).files?.[0];
        if (!file) {
          resolve('');
          return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
          const content = e.target?.result as string;
          resolve(content || '');
        };
        reader.onerror = () => {
          reject(new Error('Error al leer el archivo'));
        };
        reader.readAsText(file);
      };

      input.oncancel = () => {
        resolve('');
      };

      document.body.appendChild(input);
      input.click();
      document.body.removeChild(input);
    });
  };

  // Función para validar archivo de backup
  const validateBackupFile = async (fileContent: string): Promise<{
    isValid: boolean;
    metadata?: any;
    error?: string;
  }> => {
    try {
      const encryptedData = JSON.parse(fileContent);
      
      // Validar estructura básica
      if (!encryptedData.data || !encryptedData.version) {
        return {
          isValid: false,
          error: 'Formato de archivo inválido'
        };
      }

      return {
        isValid: true,
        metadata: {
          exportDate: new Date(encryptedData.timestamp).toISOString(),
          appVersion: encryptedData.version,
          totalConnections: 0 // No podemos saber sin desencriptar
        }
      };
    } catch (error) {
      return {
        isValid: false,
        error: 'El archivo no es un backup válido de SQL Administrator'
      };
    }
  };

  const handleDecrypt = async () => {
    if (!password) {
      setError('Ingresa la contraseña de encriptación');
      return;
    }

    setError('');

    try {
      const data = await importConnections(password);
      if (data) {
        setImportData(data);
        setStep('confirm');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al importar conexiones');
    }
  };

  const handleConfirmImport = () => {
    if (!importData) return;

    // Convertir las conexiones importadas al formato correcto
    const connectionsToImport: Connection[] = importData.connections.map(conn => ({
      ...conn,
      // Generar nuevo ID si es necesario
      id: conn.id || crypto.randomUUID()
    }));

    onImport(connectionsToImport, replaceAll);
    onOpenChange(false);
    resetForm();
  };

  const resetForm = () => {
    setPassword('');
    setShowPassword(false);
    setError('');
    setImportData(null);
    setReplaceAll(false);
    setStep('select');
  };

  const handleClose = () => {
    if (!isImporting) {
      onOpenChange(false);
      resetForm();
    }
  };

  const getConflictingConnections = () => {
    if (!importData) return [];
    
    return importData.connections.filter(importConn => 
      existingConnections.some(existing => 
        existing.name === importConn.name || 
        (existing.host === importConn.host && 
         existing.database === importConn.database &&
         existing.user === importConn.user)
      )
    );
  };

  const conflictingConnections = getConflictingConnections();

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[600px] bg-[#1f1f1f] border-[#333333] text-gray-100">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white">
            <Upload className="w-5 h-5" />
            Importar Conexiones
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            {step === 'select' && 'Selecciona un archivo de backup de SQL Administrator'}
            {step === 'decrypt' && 'Ingresa la contraseña para desencriptar el archivo'}
            {step === 'confirm' && 'Revisa las conexiones antes de importar'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Paso 1: Seleccionar archivo */}
          {step === 'select' && (
            <div className="space-y-4">
              <div className="border-2 border-dashed border-[#444] rounded-lg p-8 text-center">
                <FileText className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-300 mb-4">
                  Selecciona un archivo de backup (.sqlbak)
                </p>
                <Button
                  onClick={handleFileSelect}
                  className="bg-blue-600 hover:bg-blue-700 text-white"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  Seleccionar Archivo
                </Button>
              </div>
              
              <Alert className="bg-blue-500/10 border-blue-500/20">
                <Shield className="w-4 h-4 text-blue-400" />
                <AlertDescription className="text-blue-200">
                  Los archivos de backup están encriptados con AES-256 para tu seguridad.
                  Necesitarás la contraseña que usaste al exportar.
                </AlertDescription>
              </Alert>
            </div>
          )}

          {/* Paso 2: Desencriptar */}
          {step === 'decrypt' && (
            <div className="space-y-4">
              <div className="bg-[#2a2a2a] p-3 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="w-4 h-4 text-green-400" />
                  <span className="text-sm font-medium text-green-400">Archivo Seleccionado</span>
                </div>
                <p className="text-sm text-gray-300">
                  Archivo de backup detectado. Ingresa la contraseña para continuar.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="password" className="text-gray-200">
                  Contraseña de Desencriptación
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ingresa la contraseña del backup"
                    className="bg-[#2a2a2a] border-[#444] text-gray-100 pr-10"
                    onKeyDown={(e) => e.key === 'Enter' && handleDecrypt()}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                    onClick={() => setShowPassword(!showPassword)}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4 text-gray-400" />
                    ) : (
                      <Eye className="w-4 h-4 text-gray-400" />
                    )}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Paso 3: Confirmar importación */}
          {step === 'confirm' && importData && (
            <div className="space-y-4">
              {/* Información del backup */}
              <div className="bg-[#2a2a2a] p-3 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  <span className="text-sm font-medium text-green-400">Backup Desencriptado</span>
                </div>
                <div className="text-sm text-gray-300 space-y-1">
                  <p>• {importData.connections.length} conexión{importData.connections.length !== 1 ? 'es' : ''} encontrada{importData.connections.length !== 1 ? 's' : ''}</p>
                  <p>• Exportado el: {new Date(importData.metadata.exportDate).toLocaleDateString()}</p>
                  <p>• Versión: {importData.metadata.appVersion}</p>
                </div>
              </div>

              {/* Lista de conexiones */}
              <div className="space-y-2">
                <Label className="text-gray-200">Conexiones a Importar:</Label>
                <div className="max-h-32 overflow-y-auto bg-[#2a2a2a] rounded-lg p-2">
                  {importData.connections.map((conn, index) => (
                    <div key={index} className="flex items-center justify-between py-1 text-sm">
                      <span className="text-gray-300">{conn.name}</span>
                      <span className="text-gray-500 capitalize">{conn.type}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Conflictos */}
              {conflictingConnections.length > 0 && (
                <Alert className="bg-yellow-500/10 border-yellow-500/20">
                  <AlertTriangle className="w-4 h-4 text-yellow-500" />
                  <AlertDescription className="text-yellow-200">
                    <strong>Conflictos detectados:</strong> {conflictingConnections.length} conexión{conflictingConnections.length !== 1 ? 'es' : ''} 
                    {conflictingConnections.length !== 1 ? ' tienen' : ' tiene'} nombres o configuraciones similares a las existentes.
                  </AlertDescription>
                </Alert>
              )}

              {/* Opciones de importación */}
              <div className="space-y-3">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="replaceAll"
                    checked={replaceAll}
                    onCheckedChange={(checked) => setReplaceAll(checked as boolean)}
                  />
                  <Label htmlFor="replaceAll" className="text-gray-200 text-sm">
                    Reemplazar todas las conexiones existentes
                  </Label>
                </div>
                
                {!replaceAll && conflictingConnections.length > 0 && (
                  <p className="text-xs text-gray-400 ml-6">
                    Las conexiones con conflictos se agregarán con nombres modificados
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Error */}
          {error && (
            <Alert className="bg-red-500/10 border-red-500/20">
              <AlertDescription className="text-red-200">
                {error}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isImporting}
            className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
          >
            Cancelar
          </Button>
          
          {step === 'select' && (
            <Button
              onClick={handleFileSelect}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              <Upload className="w-4 h-4 mr-2" />
              Seleccionar
            </Button>
          )}
          
          {step === 'decrypt' && (
            <Button
              onClick={handleDecrypt}
              disabled={!password || isImporting}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {isImporting ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Desencriptando...
                </>
              ) : (
                <>
                  <Shield className="w-4 h-4 mr-2" />
                  Desencriptar
                </>
              )}
            </Button>
          )}
          
          {step === 'confirm' && (
            <Button
              onClick={handleConfirmImport}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <CheckCircle className="w-4 h-4 mr-2" />
              Importar {importData?.connections.length} Conexión{importData?.connections.length !== 1 ? 'es' : ''}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}