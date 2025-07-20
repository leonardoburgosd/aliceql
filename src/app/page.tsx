"use client";

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Database, Plus, Edit, Trash2, Server, Globe, Download, Upload, MoreHorizontal } from 'lucide-react';
import { VersionIndicator } from '@/components/electron/version-indicator';
import { ConnectionExportDialog } from '@/components/connection-export-dialog';
import { ConnectionImportDialog } from '@/components/connection-import-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { ConnectionStringForm } from '@/components/connection-string-form';
import { ConnectionTest } from '@/components/connection-test';
import { ConnectionDebug } from '@/components/connection-debug';
import type { Connection } from '@/lib/types';
import { useLocalStorage } from '@/hooks/use-local-storage';

export default function ConnectionsPage() {
  const router = useRouter();
  const [connections, setConnections, isConnectionsHydrated] = useLocalStorage<Connection[]>('connections', []);
  const [activeConnectionId, setActiveConnectionId] = useLocalStorage<string | null>('activeConnectionId', null);
  const [isFormOpen, setFormOpen] = useState(false);
  const [editingConnection, setEditingConnection] = useState<Connection | null>(null);
  
  // Estados para exportar/importar
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [showImportDialog, setShowImportDialog] = useState(false);

  const handleSave = (connection: Omit<Connection, 'id'>) => {
    if (editingConnection) {
      setConnections(connections.map(c => c.id === editingConnection.id ? { ...connection, id: c.id } : c));
    } else {
      setConnections([...connections, { ...connection, id: crypto.randomUUID() }]);
    }
    setEditingConnection(null);
    setFormOpen(false);
  };

  const handleEdit = (connection: Connection) => {
    setEditingConnection(connection);
    setFormOpen(true);
    // Al editar, generamos la cadena de conexión automáticamente
    setTimeout(() => {
      const event = new CustomEvent('generate-connection-string', { 
        detail: { connection } 
      });
      window.dispatchEvent(event);
    }, 100);
  };
  
  const handleDelete = (id: string) => {
    setConnections(connections.filter(c => c.id !== id));
  };

  const handleConnect = (connection: Connection) => {
    setActiveConnectionId(connection.id);
    router.push('/dashboard');
  };

  // Función para manejar la importación de conexiones
  const handleImport = (importedConnections: Connection[], replaceAll: boolean) => {
    if (replaceAll) {
      // Reemplazar todas las conexiones
      setConnections(importedConnections);
    } else {
      // Agregar conexiones, resolviendo conflictos
      const newConnections = [...connections];
      
      importedConnections.forEach(importedConn => {
        // Verificar si ya existe una conexión con el mismo nombre
        const existingIndex = newConnections.findIndex(existing => 
          existing.name === importedConn.name
        );
        
        if (existingIndex >= 0) {
          // Si existe, agregar con nombre modificado
          let counter = 1;
          let newName = `${importedConn.name} (${counter})`;
          
          while (newConnections.some(conn => conn.name === newName)) {
            counter++;
            newName = `${importedConn.name} (${counter})`;
          }
          
          newConnections.push({
            ...importedConn,
            id: crypto.randomUUID(),
            name: newName
          });
        } else {
          // Si no existe, agregar directamente
          newConnections.push({
            ...importedConn,
            id: crypto.randomUUID()
          });
        }
      });
      
      setConnections(newConnections);
    }
  };

  const Icon = ({ type }: { type: 'postgresql' | 'sqlserver' }) => {
    return type === 'postgresql' ?
      <Globe className="w-8 h-8 text-blue-400" /> :
      <Server className="w-8 h-8 text-red-400" />;
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4 sm:p-8 md:p-24 bg-[#181818]">
      <div className="w-full max-w-4xl">
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-4">
            <Database className="w-10 h-10 text-[#2a7ad4]" />
            <div>
              <h1 className="text-3xl font-bold font-headline text-white">SQL Administrator</h1>
              <p className="text-gray-400">Editor SQL gratuito con diagramas de base de datos</p>
              <VersionIndicator />
            </div>
          </div>
          <div className="flex items-center gap-2">
            {/* Menú de opciones - siempre visible */}
            {isConnectionsHydrated && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="icon" className="bg-[#333] border-[#555] text-gray-200 hover:bg-[#444]">
                    <MoreHorizontal className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-[#1f1f1f] border-[#333333] text-gray-100">
                  {connections.length > 0 && (
                    <DropdownMenuItem 
                      onClick={() => setShowExportDialog(true)}
                      className="hover:bg-[#333] cursor-pointer"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Exportar Conexiones
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem 
                    onClick={() => setShowImportDialog(true)}
                    className="hover:bg-[#333] cursor-pointer"
                  >
                    <Upload className="w-4 h-4 mr-2" />
                    Importar Conexiones
                  </DropdownMenuItem>
                  {connections.length > 0 && (
                    <>
                      <DropdownMenuSeparator className="bg-[#444]" />
                      <DropdownMenuItem className="text-gray-400 text-xs">
                        {connections.length} conexión{connections.length !== 1 ? 'es' : ''} guardada{connections.length !== 1 ? 's' : ''}
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            )}

            <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
              <DialogTrigger asChild>
                <Button 
                  onClick={() => setEditingConnection(null)}
                  className="bg-[#2a7ad4] hover:bg-[#2468b8] text-white"
                >
                  <Plus className="mr-2" /> Nuevo
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[700px] bg-[#1f1f1f] border-[#333333] text-gray-100">
                <DialogHeader>
                  <DialogTitle className="text-white">{editingConnection ? 'Editar Conexión' : 'Nueva Conexión'}</DialogTitle>
                  <DialogDescription className="text-gray-400">
                    {editingConnection 
                      ? 'Actualiza los detalles de tu conexión.' 
                      : 'Ingresa los detalles para conectarte a una base de datos o pega una cadena de conexión.'}
                  </DialogDescription>
                </DialogHeader>
                <ConnectionStringForm
                  onSave={handleSave}
                  onCancel={() => { setFormOpen(false); setEditingConnection(null); }}
                  connection={editingConnection}
                />
              </DialogContent>
            </Dialog>
          </div>
        </div>

        {connections.length === 0 ? (
          <div className="text-center py-16 border-2 border-dashed rounded-lg border-gray-700 text-gray-300">
            <h2 className="text-xl font-medium">No hay conexiones</h2>
            <p className="text-gray-400 mt-2 mb-4">Haz clic en "Nuevo" para comenzar.</p>
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {connections.map(conn => (
              <Card key={conn.id} className="flex flex-col justify-between hover:shadow-[#2a7ad4]/20 hover:shadow-lg transition-shadow bg-[#1f1f1f] border-[#333333]">
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <Icon type={conn.type} />
                     <div className="flex gap-1">
                      <Button variant="ghost" size="icon" className="w-8 h-8 text-gray-300 hover:text-white hover:bg-gray-700" onClick={() => handleEdit(conn)}>
                        <Edit className="w-4 h-4" />
                      </Button>
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="ghost" size="icon" className="w-8 h-8 text-red-400 hover:text-red-300 hover:bg-gray-700">
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent className="bg-[#1f1f1f] border-[#333333] text-gray-100">
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Estás seguro?</AlertDialogTitle>
                            <AlertDialogDescription className="text-gray-400">
                              Esta acción no se puede deshacer. Eliminará permanentemente tu conexión a "{conn.name}".
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel className="bg-[#333333] text-gray-200 hover:bg-[#444444]">Cancelar</AlertDialogCancel>
                            <AlertDialogAction onClick={() => handleDelete(conn.id)} className="bg-red-600 text-white hover:bg-red-700">Eliminar</AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="flex-grow">
                  <CardTitle className="font-headline text-white">{conn.name}</CardTitle>
                  <CardDescription className="capitalize text-[#2a7ad4]">{conn.type}</CardDescription>
                  <div className="text-sm text-gray-300 mt-4 space-y-1">
                    <p>Base de datos:</p>
                    <small>{conn.database}</small>
                  </div>
                  <div className="mt-4 space-y-2">
                    <ConnectionTest connection={conn} />
                    <Dialog>
                      <DialogTrigger asChild>
                        <Button 
                          variant="outline" 
                          size="sm" 
                          className="w-full bg-gray-700 text-gray-200 hover:bg-gray-600 border-gray-600"
                        >
                          Diagnóstico Avanzado
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="bg-[#1f1f1f] border-[#333333] text-gray-100 max-w-4xl max-h-[80vh] overflow-y-auto">
                        <DialogHeader>
                          <DialogTitle className="text-white">Diagnóstico de Conexión - {conn.name}</DialogTitle>
                          <DialogDescription className="text-gray-400">
                            Diagnóstico completo paso a paso de la conexión a la base de datos
                          </DialogDescription>
                        </DialogHeader>
                        <ConnectionDebug connection={conn} />
                      </DialogContent>
                    </Dialog>
                  </div>
                </CardContent>
                <CardFooter>
                  <Button 
                    className="w-full bg-[#2a7ad4] hover:bg-[#2468b8] text-white" 
                    onClick={() => handleConnect(conn)}
                  >
                    Conectar
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Diálogos de Exportar/Importar */}
      <ConnectionExportDialog
        open={showExportDialog}
        onOpenChange={setShowExportDialog}
        connections={connections}
      />

      <ConnectionImportDialog
        open={showImportDialog}
        onOpenChange={setShowImportDialog}
        onImport={handleImport}
        existingConnections={connections}
      />
    </main>
  );
}
