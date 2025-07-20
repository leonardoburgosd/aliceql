"use client"

import React, { useState, useEffect, useCallback } from "react";
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import * as z from "zod"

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
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { parseConnectionString } from "@/lib/connection-string-parser"
import type { Connection } from "@/lib/types"
import { CopyIcon, CheckIcon } from "lucide-react"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

const formSchema = z.object({
  name: z.string().min(1, "Nombre de conexión requerido."),
  type: z.enum(["postgresql", "sqlserver"]),
  connectionString: z.string().optional(),
  host: z.string().min(1, "Host requerido."),
  port: z.coerce.number().min(1, "Puerto requerido."),
  user: z.string().min(1, "Usuario requerido."),
  password: z.string().optional(),
  database: z.string().min(1, "Base de datos requerida."),
})

type ConnectionFormValues = z.infer<typeof formSchema>

interface ConnectionStringFormProps {
  onSave: (connection: Omit<Connection, 'id'>) => void
  onCancel: () => void
  connection: Connection | null
}

export function ConnectionStringForm({ onSave, onCancel, connection }: ConnectionStringFormProps) {
  const [connectionType, setConnectionType] = useState<'postgresql' | 'sqlserver'>(connection?.type || 'postgresql');
  const [generatedString, setGeneratedString] = useState<string>('');
  const [copied, setCopied] = useState(false);

  const form = useForm<ConnectionFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: connection?.name || "",
      type: connection?.type || "postgresql",
      connectionString: "",
      host: connection?.host || "",
      port: connection?.port || (connectionType === 'postgresql' ? 5432 : 1433),
      user: connection?.user || "",
      password: connection?.password || "",
      database: connection?.database || "",
    },
  })
  
  // Escuchar el evento para generar la cadena de conexión automáticamente
  useEffect(() => {
    const handleGenerateEvent = (event: any) => {
      if (event.detail?.connection) {
        setTimeout(() => generateConnectionString(), 200);
      }
    };
    
    window.addEventListener('generate-connection-string', handleGenerateEvent);
    
    // Si estamos editando una conexión existente, generar la cadena automáticamente
    if (connection) {
      setTimeout(() => generateConnectionString(), 200);
    }
    
    return () => {
      window.removeEventListener('generate-connection-string', handleGenerateEvent);
    };
  }, [connection]);
  
  // Generar cadena de conexión a partir de los datos del formulario
  const generateConnectionString = useCallback(() => {
    const values = form.getValues();
    let connectionString = '';
    
    if (values.type === 'postgresql') {
      connectionString = `postgresql://${values.user}:${values.password}@${values.host}:${values.port}/${values.database}`;
    } else if (values.type === 'sqlserver') {
      connectionString = `Server=${values.host};Database=${values.database};User Id=${values.user};Password=${values.password};`;
    }
    
    setGeneratedString(connectionString);
    return connectionString;
  }, [form]);
  
  // Copiar cadena de conexión al portapapeles
  const copyToClipboard = () => {
    const connectionString = generateConnectionString();
    navigator.clipboard.writeText(connectionString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  function onSubmit(values: ConnectionFormValues) {
    // Omitir el campo connectionString que es solo para la UI
    const { connectionString, ...connectionData } = values;
    onSave(connectionData as Omit<Connection, 'id'>);
  }

  const handleConnectionStringChange = (value: string) => {
    const parsedConnection = parseConnectionString(value, connectionType);
    
    // Actualizar los campos del formulario con los valores extraídos
    if (parsedConnection.host) form.setValue('host', parsedConnection.host);
    if (parsedConnection.port) form.setValue('port', parsedConnection.port);
    if (parsedConnection.user) form.setValue('user', parsedConnection.user);
    if (parsedConnection.password) form.setValue('password', parsedConnection.password || '');
    if (parsedConnection.database) form.setValue('database', parsedConnection.database);
  };

  const handleTypeChange = (value: 'postgresql' | 'sqlserver') => {
    setConnectionType(value);
    form.setValue('type', value);
    
    // Actualizar el puerto predeterminado según el tipo
    form.setValue('port', value === 'postgresql' ? 5432 : 1433);
    
    // Si hay una cadena de conexión, intentar analizarla con el nuevo tipo
    const connectionString = form.getValues('connectionString');
    if (connectionString) {
      handleConnectionStringChange(connectionString);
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
                <Input placeholder="Mi Base de Datos" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="type"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tipo de Base de Datos</FormLabel>
              <Select 
                onValueChange={(value: 'postgresql' | 'sqlserver') => {
                  field.onChange(value);
                  handleTypeChange(value);
                }} 
                defaultValue={field.value}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecciona un tipo de base de datos" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="postgresql">PostgreSQL</SelectItem>
                  <SelectItem value="sqlserver">SQL Server</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <FormField
          control={form.control}
          name="connectionString"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Cadena de Conexión (opcional)</FormLabel>
              <FormControl>
                <Textarea 
                  placeholder={connectionType === 'postgresql' 
                    ? "postgresql://usuario:contraseña@localhost:5432/basededatos" 
                    : "Server=miServidor;Database=miBaseDeDatos;User Id=miUsuario;Password=miContraseña;"
                  }
                  className="resize-none"
                  {...field}
                  onChange={(e) => {
                    field.onChange(e);
                    handleConnectionStringChange(e.target.value);
                  }}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        
        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="host"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Host</FormLabel>
                <FormControl>
                  <Input placeholder={connectionType === 'postgresql' ? "localhost" : "servidor\\instancia"} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="port"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Puerto</FormLabel>
                <FormControl>
                  <Input 
                    type="number" 
                    placeholder={connectionType === 'postgresql' ? "5432" : "1433"} 
                    {...field} 
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <FormField
          control={form.control}
          name="database"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Base de Datos</FormLabel>
              <FormControl>
                <Input placeholder={connectionType === 'postgresql' ? "postgres" : "master"} {...field} />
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
                  <Input placeholder={connectionType === 'postgresql' ? "postgres" : "sa"} {...field} />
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
        {/* Sección para mostrar y copiar la cadena de conexión generada */}
        <div className="border p-3 bg-[#1f1f1f] border-[#333333]">
          <div className="flex justify-between items-center mb-2">
            <h4 className="text-sm font-medium text-gray-200">Generar Cadena de Conexión</h4>
            <TooltipProvider>
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button 
                    variant="outline" 
                    size="sm" 
                    onClick={copyToClipboard}
                    className="h-8 px-2 bg-[#333333] text-gray-200 hover:bg-[#444444] border-[#444444]"
                  >
                    {copied ? <CheckIcon className="h-4 w-4 text-[#2a7ad4]" /> : <CopyIcon className="h-4 w-4" />}
                    <span className="ml-2">{copied ? 'Copiado' : 'Copiar'}</span>
                  </Button>
                </TooltipTrigger>
                <TooltipContent className="bg-[#1f1f1f] text-gray-200 border-[#333333]">
                  <p>Copiar cadena de conexión al portapapeles</p>
                </TooltipContent>
              </Tooltip>
            </TooltipProvider>
          </div>
          <div 
            className="text-xs font-mono bg-[#181818] p-2 overflow-x-auto whitespace-nowrap text-gray-300 cursor-pointer"
            onClick={() => {
              generateConnectionString();
              copyToClipboard();
            }}
          >
            {generatedString || (
              <span className="text-gray-500 italic">
                Haz clic para generar la cadena de conexión
              </span>
            )}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-4">
            <Button 
              type="button" 
              variant="ghost" 
              onClick={onCancel}
              className="text-gray-300 hover:text-white hover:bg-gray-700"
            >
              Cancelar
            </Button>
            <Button 
              type="submit"
              className="bg-[#2a7ad4] hover:bg-[#2468b8] text-white"
            >
              Guardar
            </Button>
        </div>
      </form>
    </Form>
  )
}