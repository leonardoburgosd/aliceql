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
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Eye, EyeOff, Download, Shield, Key, RefreshCw } from 'lucide-react';
import { useConnectionBackup } from '@/hooks/use-connection-backup';
import { validatePasswordStrength, generateSecurePassword } from '@/lib/encryption';
import type { Connection } from '@/lib/types';

interface ConnectionExportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  connections: Connection[];
}

export function ConnectionExportDialog({ 
  open, 
  onOpenChange, 
  connections 
}: ConnectionExportDialogProps) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  
  const { exportConnections, isExporting } = useConnectionBackup();

  // Validar fortaleza de contraseña
  const passwordValidation = validatePasswordStrength(password);
  const passwordsMatch = password === confirmPassword;
  const canExport = passwordValidation.isValid && passwordsMatch && password.length > 0;

  const handleExport = async () => {
    if (!canExport) return;

    setError('');
    setSuccess(false);

    try {
      const result = await exportConnections(connections, password);
      if (result) {
        setSuccess(true);
        setTimeout(() => {
          onOpenChange(false);
          resetForm();
        }, 2000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al exportar conexiones');
    }
  };

  const handleGeneratePassword = () => {
    const newPassword = generateSecurePassword(16);
    setPassword(newPassword);
    setConfirmPassword(newPassword);
  };

  const resetForm = () => {
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setError('');
    setSuccess(false);
  };

  const handleClose = () => {
    if (!isExporting) {
      onOpenChange(false);
      resetForm();
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-[500px] bg-[#1f1f1f] border-[#333333] text-gray-100">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-white">
            <Download className="w-5 h-5" />
            Exportar Conexiones
          </DialogTitle>
          <DialogDescription className="text-gray-400">
            Exporta tus conexiones en un archivo encriptado y seguro. 
            Podrás importarlas más tarde en cualquier dispositivo.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Información del backup */}
          <div className="bg-[#2a2a2a] p-3 rounded-lg">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="w-4 h-4 text-green-400" />
              <span className="text-sm font-medium text-green-400">Información del Backup</span>
            </div>
            <div className="text-sm text-gray-300 space-y-1">
              <p>• {connections.length} conexión{connections.length !== 1 ? 'es' : ''} a exportar</p>
              <p>• Encriptación AES-256 segura</p>
              <p>• Incluye verificación de integridad</p>
            </div>
          </div>

          {/* Contraseña */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-gray-200">
                Contraseña de Encriptación
              </Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleGeneratePassword}
                className="text-blue-400 hover:text-blue-300 h-auto p-1"
              >
                <RefreshCw className="w-3 h-3 mr-1" />
                Generar
              </Button>
            </div>
            <div className="relative">
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Ingresa una contraseña segura"
                className="bg-[#2a2a2a] border-[#444] text-gray-100 pr-10"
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
            
            {/* Indicador de fortaleza */}
            {password && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-400">Fortaleza:</span>
                  <Progress 
                    value={(passwordValidation.score / 6) * 100} 
                    className="flex-1 h-2"
                  />
                  <span className={`text-xs ${
                    passwordValidation.score >= 4 ? 'text-green-400' : 
                    passwordValidation.score >= 2 ? 'text-yellow-400' : 'text-red-400'
                  }`}>
                    {passwordValidation.score >= 4 ? 'Fuerte' : 
                     passwordValidation.score >= 2 ? 'Media' : 'Débil'}
                  </span>
                </div>
                {passwordValidation.feedback.length > 0 && (
                  <div className="text-xs text-gray-400">
                    {passwordValidation.feedback.map((feedback, index) => (
                      <p key={index}>• {feedback}</p>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Confirmar contraseña */}
          <div className="space-y-2">
            <Label htmlFor="confirmPassword" className="text-gray-200">
              Confirmar Contraseña
            </Label>
            <Input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirma la contraseña"
              className="bg-[#2a2a2a] border-[#444] text-gray-100"
            />
            {confirmPassword && !passwordsMatch && (
              <p className="text-xs text-red-400">Las contraseñas no coinciden</p>
            )}
          </div>

          {/* Advertencia de seguridad */}
          <Alert className="bg-yellow-500/10 border-yellow-500/20">
            <Key className="w-4 h-4 text-yellow-500" />
            <AlertDescription className="text-yellow-200">
              <strong>Importante:</strong> Guarda esta contraseña en un lugar seguro. 
              Sin ella no podrás recuperar tus conexiones del archivo de backup.
            </AlertDescription>
          </Alert>

          {/* Error */}
          {error && (
            <Alert className="bg-red-500/10 border-red-500/20">
              <AlertDescription className="text-red-200">
                {error}
              </AlertDescription>
            </Alert>
          )}

          {/* Éxito */}
          {success && (
            <Alert className="bg-green-500/10 border-green-500/20">
              <AlertDescription className="text-green-200">
                ✅ Conexiones exportadas exitosamente. El archivo se ha descargado.
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={handleClose}
            disabled={isExporting}
            className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]"
          >
            Cancelar
          </Button>
          <Button
            onClick={handleExport}
            disabled={!canExport || isExporting}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isExporting ? (
              <>
                <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                Exportando...
              </>
            ) : (
              <>
                <Download className="w-4 h-4 mr-2" />
                Exportar
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}