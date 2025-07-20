"use client"

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Bot, Wand2 } from 'lucide-react';
import { Skeleton } from '../ui/skeleton';

interface SqlAssistDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function SqlAssistDialog({ open, onOpenChange }: SqlAssistDialogProps) {
  const [prompt, setPrompt] = useState('');
  const [generatedSql, setGeneratedSql] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleGenerate = async () => {
    setIsLoading(true);
    setGeneratedSql('');
    // Simulate AI call
    await new Promise(resolve => setTimeout(resolve, 1500));
    const mockSql = ``;
    setGeneratedSql(mockSql);
    setIsLoading(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Bot /> SQL Assist</DialogTitle>
          <DialogDescription>
            Describe what you want to query in plain English, and AI will generate the SQL for you.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <Textarea
            placeholder="e.g., 'Show me all users with an example.com email address'"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            rows={3}
          />
          <Button onClick={handleGenerate} disabled={isLoading || !prompt}>
            <Wand2 className="mr-2 h-4 w-4" />
            {isLoading ? 'Generating...' : 'Generate SQL'}
          </Button>
          <div className="mt-2 p-4 bg-muted/50 rounded-md min-h-[120px]">
            <h4 className="font-semibold mb-2 text-sm">Generated SQL:</h4>
            {isLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-2/3" />
              </div>
            ) : generatedSql ? (
              <pre className="text-sm font-code text-primary-foreground whitespace-pre-wrap">
                <code>{generatedSql}</code>
              </pre>
            ) : (
              <p className="text-sm text-muted-foreground">SQL code will appear here.</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Close</Button>
          <Button onClick={() => {
            navigator.clipboard.writeText(generatedSql);
            onOpenChange(false);
          }} disabled={!generatedSql}>Copy to Clipboard</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
