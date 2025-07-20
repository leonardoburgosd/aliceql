"use client";

import React from 'react';
import { useQueryHistoryConfig } from '@/hooks/use-query-history';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Slider } from '@/components/ui/slider';
import { Settings, Save, RotateCcw } from 'lucide-react';

export function QueryHistoryConfig() {
  const { config, updateConfig } = useQueryHistoryConfig();
  const [maxItems, setMaxItems] = React.useState(config.maxHistoryItems);
  const [enableHistory, setEnableHistory] = React.useState(config.enableHistory);
  const [isDirty, setIsDirty] = React.useState(false);

  // Reset form to current config values
  const resetForm = () => {
    setMaxItems(config.maxHistoryItems);
    setEnableHistory(config.enableHistory);
    setIsDirty(false);
  };

  // Update when config changes externally
  React.useEffect(() => {
    resetForm();
  }, [config]);

  // Save changes to localStorage
  const saveChanges = () => {
    updateConfig({
      maxHistoryItems: maxItems,
      enableHistory: enableHistory
    });
    setIsDirty(false);
  };

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-slate-500" />
            <CardTitle>Configuración del Historial</CardTitle>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Enable/Disable History */}
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <Label htmlFor="enable-history">Activar historial de consultas</Label>
            <div className="text-sm text-slate-500">
              Guarda las consultas generadas para referencia futura
            </div>
          </div>
          <Switch
            id="enable-history"
            checked={enableHistory}
            onCheckedChange={(checked) => {
              setEnableHistory(checked);
              setIsDirty(true);
            }}
          />
        </div>

        {/* Max History Items */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <Label htmlFor="max-items">Número máximo de consultas guardadas</Label>
            <span className="text-sm font-medium">{maxItems}</span>
          </div>
          <div className="flex items-center gap-2">
            <Slider
              id="max-items"
              value={[maxItems]}
              min={10}
              max={200}
              step={10}
              onValueChange={(value) => {
                setMaxItems(value[0]);
                setIsDirty(true);
              }}
              disabled={!enableHistory}
            />
            <Input
              type="number"
              value={maxItems}
              onChange={(e) => {
                const value = parseInt(e.target.value);
                if (!isNaN(value) && value >= 10 && value <= 200) {
                  setMaxItems(value);
                  setIsDirty(true);
                }
              }}
              className="w-20"
              min={10}
              max={200}
              disabled={!enableHistory}
            />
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
          >
            <Save className="w-4 h-4 mr-1" /> Guardar cambios
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}