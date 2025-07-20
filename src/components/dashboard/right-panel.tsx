"use client"

import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { NaturalLanguageQueryInput } from './natural-language-query-input';
import { PanelRightClose, PanelRightOpen, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RightPanelProps {
  onQueryGenerated: (sql: string, explanation: string, naturalLanguage: string) => void;
  onGenerateStart?: () => void;
  isLoading: boolean;
  disabled: boolean;
  selectedModel?: string | null;
  onPanelStateChange?: (isOpen: boolean) => void;
}

export function RightPanel({ 
  onQueryGenerated, 
  onGenerateStart,
  isLoading, 
  disabled,
  selectedModel,
  onPanelStateChange 
}: RightPanelProps) {
  const [isOpen, setIsOpen] = useState(true);

  const handleToggle = () => {
    const newState = !isOpen;
    setIsOpen(newState);
    onPanelStateChange?.(newState);
  };

  return (
    <div className={cn(
      "fixed right-0 bg-background border-l border-border transition-all duration-300 ease-in-out z-0 flex flex-col",
      "top-16 bottom-0", // Start below the header/toolbar area
      isOpen ? "w-96" : "w-12"
    )}>
      {/* Toggle Button */}
      <div className="flex items-center justify-center p-2 border-b border-border">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleToggle}
          className="h-8 w-8 p-0 hover:bg-accent"
          title={isOpen ? "Contraer panel" : "Expandir panel"}
        >
          {isOpen ? (
            <PanelRightClose className="h-4 w-4" />
          ) : (
            <PanelRightOpen className="h-4 w-4" />
          )}
        </Button>
      </div>

      {/* Content */}
      {isOpen && (
        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-purple-400" />
            <h3 className="font-semibold text-lg">Consulta en Lenguaje Natural</h3>
          </div>
          
          <NaturalLanguageQueryInput
            onQueryGenerated={onQueryGenerated}
            onGenerateStart={onGenerateStart}
            isLoading={isLoading}
            disabled={disabled}
            selectedModel={selectedModel}
          />
        </div>
      )}

      {/* Collapsed state indicator */}
      {!isOpen && (
        <div className="flex-1 flex items-center justify-center">
          <div className="writing-mode-vertical text-xs text-muted-foreground transform rotate-180">
            IA
          </div>
        </div>
      )}
    </div>
  );
}