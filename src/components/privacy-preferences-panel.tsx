"use client";

import { useState } from 'react';
import { usePrivacyPreferences } from '@/hooks/use-privacy-preferences';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Slider } from '@/components/ui/slider';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { InfoCircledIcon, ShieldIcon, HistoryIcon, DatabaseIcon } from '@radix-ui/react-icons';

export function PrivacyPreferencesPanel() {
  const {
    preferences,
    updateSchemaSharing,
    updateQueryHistory,
    updateDataSharing,
    resetPreferences,
  } = usePrivacyPreferences();

  const [activeTab, setActiveTab] = useState('schema');

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldIcon className="h-5 w-5" />
          Preferencias de Privacidad
        </CardTitle>
        <CardDescription>
          Configure cómo se comparte la información con Ollama y qué datos se almacenan localmente
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="schema" className="flex items-center gap-2">
              <DatabaseIcon className="h-4 w-4" />
              Esquema
            </TabsTrigger>
            <TabsTrigger value="history" className="flex items-center gap-2">
              <HistoryIcon className="h-4 w-4" />
              Historial
            </TabsTrigger>
            <TabsTrigger value="data" className="flex items-center gap-2">
              <InfoCircledIcon className="h-4 w-4" />
              Datos
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="schema" className="space-y-4 pt-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="schemaSharing">Compartir esquema con Ollama</Label>
                <Switch
                  id="schemaSharing"
                  checked={preferences.schemaSharing.enabled}
                  onCheckedChange={(checked) => updateSchemaSharing({ enabled: checked })}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Permite que Ollama acceda al esquema de la base de datos para generar consultas SQL
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="autoFilterSensitiveInfo">Filtrar información sensible automáticamente</Label>
                <Switch
                  id="autoFilterSensitiveInfo"
                  checked={preferences.schemaSharing.autoFilterSensitiveInfo}
                  onCheckedChange={(checked) => updateSchemaSharing({ autoFilterSensitiveInfo: checked })}
                  disabled={!preferences.schemaSharing.enabled}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Detecta y filtra automáticamente columnas con información potencialmente sensible
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="enableAuditLogging">Habilitar registro de auditoría</Label>
                <Switch
                  id="enableAuditLogging"
                  checked={preferences.schemaSharing.enableAuditLogging}
                  onCheckedChange={(checked) => updateSchemaSharing({ enableAuditLogging: checked })}
                  disabled={!preferences.schemaSharing.enabled}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Registra qué información del esquema se comparte con Ollama
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="showWarningsBeforeSharing">Mostrar advertencias antes de compartir</Label>
                <Switch
                  id="showWarningsBeforeSharing"
                  checked={preferences.schemaSharing.showWarningsBeforeSharing}
                  onCheckedChange={(checked) => updateSchemaSharing({ showWarningsBeforeSharing: checked })}
                  disabled={!preferences.schemaSharing.enabled}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Muestra advertencias antes de compartir el esquema con Ollama
              </p>
            </div>
          </TabsContent>
          
          <TabsContent value="history" className="space-y-4 pt-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="historyEnabled">Almacenar historial de consultas</Label>
                <Switch
                  id="historyEnabled"
                  checked={preferences.queryHistory.enabled}
                  onCheckedChange={(checked) => updateQueryHistory({ enabled: checked })}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Guarda un historial de las consultas generadas para referencia futura
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="maxHistoryItems">Máximo de elementos en historial: {preferences.queryHistory.maxItems}</Label>
              <Slider
                id="maxHistoryItems"
                min={10}
                max={500}
                step={10}
                value={[preferences.queryHistory.maxItems]}
                onValueChange={(value) => updateQueryHistory({ maxItems: value[0] })}
                disabled={!preferences.queryHistory.enabled}
              />
              <p className="text-sm text-muted-foreground">
                Número máximo de consultas a almacenar en el historial
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="storeNaturalLanguage">Almacenar consultas en lenguaje natural</Label>
                <Switch
                  id="storeNaturalLanguage"
                  checked={preferences.queryHistory.storeNaturalLanguage}
                  onCheckedChange={(checked) => updateQueryHistory({ storeNaturalLanguage: checked })}
                  disabled={!preferences.queryHistory.enabled}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Guarda las consultas en lenguaje natural que se enviaron a Ollama
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="storeGeneratedSQL">Almacenar SQL generado</Label>
                <Switch
                  id="storeGeneratedSQL"
                  checked={preferences.queryHistory.storeGeneratedSQL}
                  onCheckedChange={(checked) => updateQueryHistory({ storeGeneratedSQL: checked })}
                  disabled={!preferences.queryHistory.enabled}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Guarda las consultas SQL generadas por Ollama
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="storeModifiedSQL">Almacenar SQL modificado</Label>
                <Switch
                  id="storeModifiedSQL"
                  checked={preferences.queryHistory.storeModifiedSQL}
                  onCheckedChange={(checked) => updateQueryHistory({ storeModifiedSQL: checked })}
                  disabled={!preferences.queryHistory.enabled}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Guarda las modificaciones manuales a las consultas SQL generadas
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="enableLearning">Habilitar aprendizaje</Label>
                <Switch
                  id="enableLearning"
                  checked={preferences.queryHistory.enableLearning}
                  onCheckedChange={(checked) => updateQueryHistory({ enableLearning: checked })}
                  disabled={!preferences.queryHistory.enabled}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Permite que Ollama aprenda de consultas anteriores para mejorar futuras generaciones
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="learningThreshold">Umbral de aprendizaje: {preferences.queryHistory.learningThreshold}</Label>
              <Slider
                id="learningThreshold"
                min={1}
                max={10}
                step={1}
                value={[preferences.queryHistory.learningThreshold]}
                onValueChange={(value) => updateQueryHistory({ learningThreshold: value[0] })}
                disabled={!preferences.queryHistory.enabled || !preferences.queryHistory.enableLearning}
              />
              <p className="text-sm text-muted-foreground">
                Número mínimo de consultas similares antes de aplicar patrones de aprendizaje
              </p>
            </div>
          </TabsContent>
          
          <TabsContent value="data" className="space-y-4 pt-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="includeSampleData">Incluir datos de muestra</Label>
                <Switch
                  id="includeSampleData"
                  checked={preferences.dataSharing.includeSampleData}
                  onCheckedChange={(checked) => updateDataSharing({ includeSampleData: checked })}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Incluye algunos datos de muestra para ayudar a Ollama a entender mejor la estructura de los datos
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="shareErrorMessages">Compartir mensajes de error</Label>
                <Switch
                  id="shareErrorMessages"
                  checked={preferences.dataSharing.shareErrorMessages}
                  onCheckedChange={(checked) => updateDataSharing({ shareErrorMessages: checked })}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Comparte mensajes de error con Ollama para mejorar la generación de consultas
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="shareQueryStats">Compartir estadísticas de consultas</Label>
                <Switch
                  id="shareQueryStats"
                  checked={preferences.dataSharing.shareQueryStats}
                  onCheckedChange={(checked) => updateDataSharing({ shareQueryStats: checked })}
                />
              </div>
              <p className="text-sm text-muted-foreground">
                Comparte estadísticas de ejecución de consultas para mejorar el rendimiento
              </p>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
      <CardFooter className="flex justify-between">
        <Button variant="outline" onClick={resetPreferences}>
          Restaurar valores predeterminados
        </Button>
        <Button type="submit">Guardar cambios</Button>
      </CardFooter>
    </Card>
  );
}