"use client"

import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"
import { useState } from "react"

import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Loader2, CheckCircle, XCircle, Server } from "lucide-react"
import type { Connection } from "@/lib/types"

const formSchema = z.object({
  name: z.string().min(1, "Nombre de conexión requerido."),
  host: z.string().min(1, "Servidor requerido."),
  database: z.string().min(1, "Base de datos requerida."),
  user: z.string().min(1, "Usuario requerido."),
  password: z.string().optional(),
})

type SqlServerFormValues = z.infer<typeof formSchema>

interface SqlServerConnectionFormProps {
  onSave: (connection: Omit<Connection, 'id'>) => void
  onCancel: () => void
  connection: Connection | null
}

export function SqlServerConnectionForm({ onSave, onCancel, connection }: SqlServerConnectionFormProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [testResult, setTestResult] = useState<any>(null);

  const form = useForm<SqlServerFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: connection?.name || "",
      host: connection?.host || "",
      database: connection?.database || "",
      user: connection?.user || "",
      password: connection?.password || "",
    },
  })

  function onSubmit(values: SqlServerFormValues) {
    // Crear objeto de conexión con tipo 'sqlserver' y puerto predeterminado
    const connectionData: Omit<Connection, 'id'> = {
      ...values,
      type: 'sqlserver',
      port: 1433 // Puerto predeterminado para SQL Server
    };
    
    onSave(connectionData);
  }

  const testConnection = async () => {
    setIsLoading(true);
    setTestResult(null);
    
    try {
      const values = form.getValues();
      
      // Crear objeto de conexión para la prueba
      const connectionData: Omit<Connection, 'id'> = {
        ...values,
        type: 'sqlserver',
        port: 1433 // Puerto predeterminado para SQL Server
      };
      
      // Probar la conexión usando el endpoint específico para SQL Server
      const response = await fetch('/api/test-sqlserver', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(connectionData),
      });
      
      const result = await response.json();
      setTestResult(result);
    } catch (error: any) {
      setTestResult({
        success: false,
        message: error.message || 'Error desconocido',
        details: 'Error en la solicitud'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Nombre de Conexión</FormLabel>
              <FormControl>
                <Input placeholder="Mi SQL Server" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="host"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Servidor</FormLabel>
              <FormControl>
                <Input placeholder="localhost o servidor\instancia" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="database"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Base de Datos</FormLabel>
              <FormControl>
                <Input placeholder="master" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="user"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Usuario</FormLabel>
                <FormControl>
                  <Input placeholder="sa" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="password"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Contraseña</FormLabel>
                <FormControl>
                  <Input type="password" placeholder="••••••••" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        
        <div className="pt-2">
          <Button 
            type="button" 
            variant="outline" 
            onClick={testConnection}
            disabled={isLoading}
            className="w-full"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Server className="w-4 h-4 mr-2" />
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
                      {testResult.serverInfo.version && (
                        <div><strong>Versión:</strong> {testResult.serverInfo.version}</div>
                      )}
                    </div>
                  )}
                  
                  {!testResult.success && testResult.details && (
                    <div className="text-xs bg-muted p-2 rounded">
                      <div><strong>Detalles:</strong> {testResult.details}</div>
                      {testResult.originalError && (
                        <div><strong>Error original:</strong> {testResult.originalError}</div>
                      )}
                    </div>
                  )}
                </AlertDescription>
              </div>
            </div>
          </Alert>
        )}
        
        <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
            <Button type="submit">Guardar</Button>
        </div>
      </form>
    </Form>
  )
}