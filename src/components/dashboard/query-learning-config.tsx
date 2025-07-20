"use client";

import React from 'react';
import { useQueryHistoryConfig } from '@/hooks/use-query-history';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Save, RotateCcw, Brain, Sparkles, AlertCircle } from 'lucide-react';

export function QueryLearningConfig() {
  const { config, updateConfig } = useQueryHistoryConfig();
  const [enableLearning, setEnableLearning] = React.useState(config.enableLearning ?? true);
  const [learningThreshold, setLearningThreshold] = React.useState(config.learningThreshold ?? 3);
  const [applyPatterns, setApplyPatterns] = React.useState(config.applyPatterns ?? true);
  const [isDirty, setIsDirty] = React.useState(false);

  // Reset form to current config values
  const resetForm = () => {
    setEnableLearning(config.enableLearning ?? true);
    setLearningThreshold(config.learningThreshold ?? 3);
    setApplyPatterns(config.applyPatterns ?? true);
    setIsDirty(false);
  };

  // Update when config changes externally
  React.useEffect(() => {
    resetForm();
  }, [config]);

  // Save changes to localStorage
  const saveChanges = () => {
    updateConfig({
      ...config,
      enableLearning,
      learningThreshold,
      applyPatterns
    });
    setIsDirty(false);
  };

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="w-5 h-5 text-purple-500" />
            <CardTitle>Aprendizaje de Consultas</CardTitle>
          </div>
          <Badge variant={enableLearning ? "default" : "outline"} className={enableLearning ? "bg-purple-500" : ""}>
            {enableLearning ? "Activado" : "Desactivado"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Enable/Disable Learning */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="enable-learning">Activar aprendizaje automático</Label>
            <div className="text-sm text-slate-500">
              Aprende de tus modificaciones para mejorar futuras consultas
            </div>
          </div>
          <Switch
            id="enable-learning"
            checked={enableLearning}
            onCheckedChange={(checked) => {
              setEnableLearning(checked);
              setIsDirty(true);
            }}
          />
        </div>

        {/* Learning Threshold */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="learning-threshold">Umbral de aprendizaje</Label>
            <span className="text-sm font-medium">{learningThreshold} modificaciones</span>
          </div>
          <div className="flex items-center gap-2">
            <Slider
              id="learning-threshold"
              value={[learningThreshold]}
              min={1}
              max={10}
              step={1}
              onValueChange={(value) => {
                setLearningThreshold(value[0]);
                setIsDirty(true);
              }}
              disabled={!enableLearning}
              className="flex-1"
            />
          </div>
          <div className="text-xs text-slate-500">
            Número mínimo de modificaciones similares antes de aplicar el patrón aprendido
          </div>
        </div>

        {/* Apply Patterns */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="apply-patterns">Aplicar patrones detectados</Label>
            <div className="text-sm text-slate-500">
              Utiliza patrones detectados para mejorar nuevas consultas
            </div>
          </div>
          <Switch
            id="apply-patterns"
            checked={applyPatterns}
            onCheckedChange={(checked) => {
              setApplyPatterns(checked);
              setIsDirty(true);
            }}
            disabled={!enableLearning}
          />
        </div>

        {/* Learning Info */}
        <div className="bg-slate-50 p-3 rounded-md border border-slate-200 mt-2">
          <div className="flex items-start gap-2">
            <Sparkles className="w-5 h-5 text-purple-500 mt-0.5" />
            <div>
              <h4 className="text-sm font-medium">¿Cómo funciona el aprendizaje?</h4>
              <p className="text-xs text-slate-600 mt-1">
                El sistema analiza los patrones en tus modificaciones de consultas SQL y los aplica 
                a futuras generaciones. Esto incluye preferencias en selección de columnas, 
                condiciones WHERE, ordenamiento y más.
              </p>
            </div>
          </div>
        </div>

        {/* Privacy Note */}
        <div className="flex items-start gap-2 text-amber-600 text-xs">
          <AlertCircle className="w-4 h-4 mt-0.5" />
          <div>
            Todo el aprendizaje ocurre localmente en tu navegador. Ningún dato se envía a servidores externos.
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2 pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={resetForm}
            disabled={!isDirty}
          >
            <RotateCcw className="w-4 h-4 mr-1" /> Restablecer
          </Button>
          <Button
            size="sm"
            onClick={saveChanges}
            disabled={!isDirty}
            className={enableLearning ? "bg-purple-600 hover:bg-purple-700" : ""}
          >
            <Save className="w-4 h-4 mr-1" /> Guardar cambios
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}