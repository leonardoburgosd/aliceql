"use client"

import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import {
  SidebarHeader,
  SidebarFooter,
  SidebarContent as Content,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useLocalStorage } from '@/hooks/use-local-storage'
import type { Connection } from '@/lib/types'
import { ChevronsLeft, Database, Folder, Table2, KeyRound, Columns, FunctionSquare, PanelLeftClose, PanelLeftOpen, Grid3X3, Code2, Package } from 'lucide-react'
import { useDatabaseSchema } from '@/hooks/use-database-schema'

export function SidebarContent() {
  const router = useRouter();
  const { open, setOpen } = useSidebar();
  const [connections] = useLocalStorage<Connection[]>('connections', []);
  const [activeConnectionId, setActiveConnectionId] = useLocalStorage<string | null>('activeConnectionId', null);
  const [activeConnection, setActiveConnection] = useState<Connection | null>(null);
  const { tables, procedures, loading, error } = useDatabaseSchema();

  useEffect(() => {
    if (activeConnectionId) {
      const conn = connections.find(c => c.id === activeConnectionId);
      setActiveConnection(conn || null);
    } else {
      setActiveConnection(null);
    }
  }, [activeConnectionId, connections]);
  
  const handleDisconnect = () => {
    setActiveConnectionId(null);
    router.push('/');
  }

  const groupedTables = tables.reduce((acc, table) => {
    (acc[table.schema] = acc[table.schema] || []).push(table);
    return acc;
  }, {} as Record<string, typeof tables>);

  const groupedProcedures = procedures.reduce((acc, proc) => {
    (acc[proc.schema] = acc[proc.schema] || []).push(proc);
    return acc;
  }, {} as Record<string, typeof procedures>);

  if (!activeConnection) {
    return (
      <div className="flex flex-col h-full p-4 items-center justify-center">
        <p className="text-muted-foreground text-center">No active connection. Please select one from the main page.</p>
        <Button asChild variant="link" className="mt-2"><Link href="/">Go to connections</Link></Button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col h-full p-4 items-center justify-center">
        <p className="text-muted-foreground text-center">Cargando esquema...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col h-full p-4">
        <SidebarHeader>
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-destructive" />
            <h2 className="font-semibold text-lg text-foreground truncate">{activeConnection.name}</h2>
          </div>
        </SidebarHeader>
        <Separator />
        <div className="flex-1 flex flex-col items-center justify-center space-y-4">
          <div className="text-center space-y-2">
            <p className="text-destructive font-medium">Error de conexión</p>
            <p className="text-sm text-muted-foreground">{error}</p>
          </div>
          <div className="text-xs text-muted-foreground space-y-1 bg-muted p-3 rounded">
            <p><strong>Host:</strong> {activeConnection.host}:{activeConnection.port}</p>
            <p><strong>Database:</strong> {activeConnection.database}</p>
            <p><strong>User:</strong> {activeConnection.user}</p>
            <p><strong>Type:</strong> {activeConnection.type}</p>
          </div>
          <div className="space-y-2 w-full">
            <Button 
              variant="outline" 
              size="sm" 
              className="w-full"
              onClick={() => window.location.reload()}
            >
              Reintentar conexión
            </Button>
            <Button asChild variant="link" size="sm" className="w-full">
              <Link href="/">Volver a conexiones</Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Vista colapsada - solo iconos
  if (!open) {
    return (
      <TooltipProvider>
        <SidebarHeader>
          <div className="flex items-center justify-center">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setOpen(true)}
                  className="h-8 w-8 p-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                >
                  <Database className="h-4 w-4 text-primary" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">
                <p>{activeConnection.name}</p>
              </TooltipContent>
            </Tooltip>
          </div>
        </SidebarHeader>
        <Separator />
        <Content className="p-0">
          <SidebarGroup>
            <div className="flex flex-col items-center gap-2 py-2">
              {/* Icono de Tablas */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    onClick={() => setOpen(true)}
                  >
                    <Grid3X3 className="h-4 w-4 text-blue-400" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <p>Tablas ({tables.length})</p>
                </TooltipContent>
              </Tooltip>

              {/* Icono de Procedimientos Almacenados */}
              <Tooltip>
                <TooltipTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 w-8 p-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                    onClick={() => setOpen(true)}
                  >
                    <Code2 className="h-4 w-4 text-green-400" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="right">
                  <p>Procedimientos ({procedures.length})</p>
                </TooltipContent>
              </Tooltip>
            </div>
          </SidebarGroup>
        </Content>
        <Separator />
        <SidebarFooter>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant="ghost" 
                onClick={handleDisconnect} 
                className="w-full justify-center h-8 w-8 p-0"
              >
                <ChevronsLeft className="h-4 w-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">
              <p>Volver a conexiones</p>
            </TooltipContent>
          </Tooltip>
        </SidebarFooter>
      </TooltipProvider>
    );
  }

  // Vista expandida - contenido completo
  return (
    <>
      <SidebarHeader>
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            <Database className="w-5 h-5 text-primary" />
            <h2 className="font-semibold text-lg text-foreground truncate">{activeConnection.name}</h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setOpen(!open)}
            className="h-8 w-8 p-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            title="Contraer sidebar"
          >
            <PanelLeftClose className="h-4 w-4" />
          </Button>
        </div>
      </SidebarHeader>
      <Separator />
      <Content className="p-0">
        <SidebarGroup>
          <Accordion type="multiple" className="w-full">
            <AccordionItem value="tables">
                <AccordionTrigger className="px-2 text-sm hover:no-underline font-semibold text-sidebar-foreground">
                  <div className="flex items-center gap-2">
                    <Grid3X3 className="w-4 h-4 text-blue-400" />
                    <span>Tablas ({tables.length})</span>
                  </div>
                </AccordionTrigger>
                <AccordionContent>
                  <Accordion type="multiple" className="w-full">
                    {Object.entries(groupedTables).map(([schema, schemaTables]) => (
                      <AccordionItem key={schema} value={schema} className="border-b-0">
                        <AccordionTrigger className="px-4 text-xs hover:no-underline">
                          <div className="flex items-center gap-2">
                            <Package className="w-4 h-4 text-amber-400" />
                            <span>{schema} ({schemaTables.length})</span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="pl-4">
                           <Accordion type="multiple" className="w-full">
                            {schemaTables.map(table => (
                              <AccordionItem key={table.name} value={table.name} className="border-b-0">
                                <AccordionTrigger className="px-4 py-1.5 text-xs hover:no-underline text-muted-foreground hover:text-foreground">
                                  <div className="flex items-center gap-2">
                                    <Table2 className="w-4 h-4 text-blue-300" />
                                    <span>{table.name}</span>
                                  </div>
                                </AccordionTrigger>
                                <AccordionContent className="pl-6 pb-0">
                                  <ul className="space-y-1 py-1">
                                    {table.columns.map(col => (
                                      <li key={col.name} className="flex items-center gap-2 text-xs text-muted-foreground/80">
                                        {col.isPrimaryKey ? (
                                          <KeyRound className="w-3 h-3 text-yellow-500" />
                                        ) : col.isForeignKey ? (
                                          <KeyRound className="w-3 h-3 text-blue-400" />
                                        ) : (
                                          <Columns className="w-3 h-3 text-gray-400" />
                                        )}
                                        <span>{col.name}: <span className="text-cyan-400">{col.type}</span></span>
                                      </li>
                                    ))}
                                  </ul>
                                </AccordionContent>
                              </AccordionItem>
                            ))}
                           </Accordion>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </AccordionContent>
            </AccordionItem>
            <AccordionItem value="procedures">
                <AccordionTrigger className="px-2 text-sm hover:no-underline font-semibold text-sidebar-foreground">
                  <div className="flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-green-400" />
                    <span>Procedimientos ({procedures.length})</span>
                  </div>
                </AccordionTrigger>
                 <AccordionContent>
                  <Accordion type="multiple" className="w-full">
                    {Object.entries(groupedProcedures).map(([schema, schemaProcedures]) => (
                      <AccordionItem key={schema} value={schema} className="border-b-0">
                        <AccordionTrigger className="px-4 text-xs hover:no-underline">
                          <div className="flex items-center gap-2">
                            <Package className="w-4 h-4 text-amber-400" />
                            <span>{schema} ({schemaProcedures.length})</span>
                          </div>
                        </AccordionTrigger>
                        <AccordionContent className="pl-4">
                          <ul className="space-y-1.5 pt-1">
                            {schemaProcedures.map(proc => (
                              <li key={proc.name} className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground cursor-pointer">
                                <FunctionSquare className="w-4 h-4 text-green-300" />
                                <span>{proc.name}</span>
                                {proc.arguments && (
                                  <span className="text-xs text-muted-foreground/60">
                                    ({proc.arguments})
                                  </span>
                                )}
                              </li>
                            ))}
                          </ul>
                        </AccordionContent>
                      </AccordionItem>
                    ))}
                  </Accordion>
                </AccordionContent>
            </AccordionItem>
          </Accordion>
        </SidebarGroup>
      </Content>
      <Separator />
      <SidebarFooter>
        <Button 
          variant="ghost" 
          onClick={handleDisconnect} 
          className="w-full justify-start"
        >
          <ChevronsLeft className="h-4 w-4 mr-2" />
          <span>Volver a conexiones</span>
        </Button>
      </SidebarFooter>
    </>
  )
}
