import React, { useState, useEffect } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Connection, DatabaseSchema } from '@/lib/types';
import { SchemaFilterConfig } from '@/lib/schema-filter';

interface SchemaFilterConfigPanelProps {
  connection: Connection;
  schema?: DatabaseSchema;
  onSaveConfig: (config: SchemaFilterConfig) => void;
}

export function SchemaFilterConfigPanel({ 
  connection, 
  schema, 
  onSaveConfig 
}: SchemaFilterConfigPanelProps) {
  // Default config based on connection settings or defaults
  const defaultConfig: SchemaFilterConfig = {
    excludedTables: connection.ollamaConfig?.schemaFilterConfig?.excludedTables || [],
    excludedColumns: connection.ollamaConfig?.schemaFilterConfig?.excludedColumns || [],
    sensitiveColumnPatterns: connection.ollamaConfig?.schemaFilterConfig?.sensitiveColumnPatterns || [
      /password/i,
      /secret/i,
      /token/i,
      /key/i,
      /hash/i,
      /salt/i,
      /credential/i,
      /ssn/i,
      /social.*security/i,
      /credit.*card/i,
      /card.*number/i,
      /cvv/i,
      /passphrase/i,
      /private/i,
    ],
    includeSampleData: connection.ollamaConfig?.schemaFilterConfig?.includeSampleData || false,
    maxTables: connection.ollamaConfig?.schemaFilterConfig?.maxTables || 100,
    includeStoredProcedures: connection.ollamaConfig?.schemaFilterConfig?.includeStoredProcedures ?? true,
    includeRelations: connection.ollamaConfig?.schemaFilterConfig?.includeRelations ?? true,
  };

  // State for form values
  const [config, setConfig] = useState<SchemaFilterConfig>(defaultConfig);
  const [sensitivePatterns, setSensitivePatterns] = useState<string>(
    defaultConfig.sensitiveColumnPatterns
      ?.map(pattern => pattern.toString().replace(/^\/|\/i$/g, ''))
      .join('\n') || ''
  );
  const [excludedTablesInput, setExcludedTablesInput] = useState<string>('');
  const [excludedColumnsInput, setExcludedColumnsInput] = useState<string>('');

  // Handle form changes
  const handleSwitchChange = (field: keyof SchemaFilterConfig) => (checked: boolean) => {
    setConfig(prev => ({ ...prev, [field]: checked }));
  };

  const handleNumberChange = (field: keyof SchemaFilterConfig) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = parseInt(e.target.value, 10);
    if (!isNaN(value) && value >= 0) {
      setConfig(prev => ({ ...prev, [field]: value }));
    }
  };

  const handleAddExcludedTable = () => {
    if (excludedTablesInput.trim()) {
      setConfig(prev => ({
        ...prev,
        excludedTables: [...(prev.excludedTables || []), excludedTablesInput.trim()]
      }));
      setExcludedTablesInput('');
    }
  };

  const handleRemoveExcludedTable = (table: string) => {
    setConfig(prev => ({
      ...prev,
      excludedTables: (prev.excludedTables || []).filter(t => t !== table)
    }));
  };

  const handleAddExcludedColumn = () => {
    if (excludedColumnsInput.trim()) {
      setConfig(prev => ({
        ...prev,
        excludedColumns: [...(prev.excludedColumns || []), excludedColumnsInput.trim()]
      }));
      setExcludedColumnsInput('');
    }
  };

  const handleRemoveExcludedColumn = (column: string) => {
    setConfig(prev => ({
      ...prev,
      excludedColumns: (prev.excludedColumns || []).filter(c => c !== column)
    }));
  };

  const handleSensitivePatternsChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setSensitivePatterns(e.target.value);
  };

  const handleSaveConfig = () => {
    // Convert sensitive patterns from string to RegExp array
    const patterns = sensitivePatterns
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .map(pattern => new RegExp(pattern, 'i'));

    const finalConfig: SchemaFilterConfig = {
      ...config,
      sensitiveColumnPatterns: patterns,
    };

    onSaveConfig(finalConfig);
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Configuración de Filtrado de Esquema</CardTitle>
        <CardDescription>
          Configure qué información de la base de datos se comparte con Ollama para generar consultas SQL
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="includeRelations">Incluir relaciones entre tablas</Label>
              <Switch 
                id="includeRelations" 
                checked={config.includeRelations} 
                onCheckedChange={handleSwitchChange('includeRelations')} 
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Las relaciones ayudan a Ollama a entender cómo se conectan las tablas
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="includeStoredProcedures">Incluir procedimientos almacenados</Label>
              <Switch 
                id="includeStoredProcedures" 
                checked={config.includeStoredProcedures} 
                onCheckedChange={handleSwitchChange('includeStoredProcedures')} 
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Los procedimientos pueden ayudar a Ollama a entender la lógica de negocio
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="includeSampleData">Incluir datos de muestra</Label>
              <Switch 
                id="includeSampleData" 
                checked={config.includeSampleData} 
                onCheckedChange={handleSwitchChange('includeSampleData')} 
              />
            </div>
            <p className="text-sm text-muted-foreground">
              Los datos de muestra pueden mejorar la calidad de las consultas generadas
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="maxTables">Número máximo de tablas</Label>
            <Input 
              id="maxTables" 
              type="number" 
              min="1"
              value={config.maxTables} 
              onChange={handleNumberChange('maxTables')} 
            />
            <p className="text-sm text-muted-foreground">
              Limitar el número de tablas puede mejorar el rendimiento
            </p>
          </div>

          <Separator />

          <Accordion type="single" collapsible className="w-full">
            <AccordionItem value="excluded-tables">
              <AccordionTrigger>Tablas excluidas ({(config.excludedTables || []).length})</AccordionTrigger>
              <AccordionContent>
                <div className="space-y-4">
                  <div className="flex space-x-2">
                    <Input 
                      placeholder="schema.table_name" 
                      value={excludedTablesInput} 
                      onChange={(e) => setExcludedTablesInput(e.target.value)} 
                    />
                    <Button onClick={handleAddExcludedTable}>Agregar</Button>
                  </div>
                  
                  <ScrollArea className="h-[200px] w-full rounded-md border p-4">
                    <div className="space-y-2">
                      {(config.excludedTables || []).map((table, i) => (
                        <div key={i} className="flex items-center justify-between">
                          <span>{table}</span>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleRemoveExcludedTable(table)}
                          >
                            Eliminar
                          </Button>
                        </div>
                      ))}
                      {(config.excludedTables || []).length === 0 && (
                        <p className="text-sm text-muted-foreground">No hay tablas excluidas</p>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="excluded-columns">
              <AccordionTrigger>Columnas excluidas ({(config.excludedColumns || []).length})</AccordionTrigger>
              <AccordionContent>
                <div className="space-y-4">
                  <div className="flex space-x-2">
                    <Input 
                      placeholder="table.column o *.column" 
                      value={excludedColumnsInput} 
                      onChange={(e) => setExcludedColumnsInput(e.target.value)} 
                    />
                    <Button onClick={handleAddExcludedColumn}>Agregar</Button>
                  </div>
                  
                  <ScrollArea className="h-[200px] w-full rounded-md border p-4">
                    <div className="space-y-2">
                      {(config.excludedColumns || []).map((column, i) => (
                        <div key={i} className="flex items-center justify-between">
                          <span>{column}</span>
                          <Button 
                            variant="ghost" 
                            size="sm" 
                            onClick={() => handleRemoveExcludedColumn(column)}
                          >
                            Eliminar
                          </Button>
                        </div>
                      ))}
                      {(config.excludedColumns || []).length === 0 && (
                        <p className="text-sm text-muted-foreground">No hay columnas excluidas</p>
                      )}
                    </div>
                  </ScrollArea>
                </div>
              </AccordionContent>
            </AccordionItem>

            <AccordionItem value="sensitive-patterns">
              <AccordionTrigger>Patrones de columnas sensibles</AccordionTrigger>
              <AccordionContent>
                <div className="space-y-2">
                  <p className="text-sm text-muted-foreground">
                    Ingrese patrones regex (uno por línea) para identificar columnas sensibles
                  </p>
                  <textarea 
                    className="w-full h-[200px] p-2 border rounded-md"
                    value={sensitivePatterns}
                    onChange={handleSensitivePatternsChange}
                    placeholder="password\ntoken\nkey"
                  />
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      </CardContent>
      <CardFooter>
        <Button onClick={handleSaveConfig} className="ml-auto">Guardar configuración</Button>
      </CardFooter>
    </Card>
  );
}