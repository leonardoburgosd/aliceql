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
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  CheckCircle, 
  Edit3, 
  X, 
  Copy, 
  Play, 
  Info,
  Lightbulb,
  Code,
  MessageSquare
} from 'lucide-react';
import { useQueryHistory } from '@/hooks/use-query-history';
import { useConnections } from '@/hooks/use-connections';

interface QueryReviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  generatedSQL: string;
  explanation: string;
  naturalLanguage: string;
  confidence?: number;
  suggestions?: string[];
  onAccept: (sql: string) => void;
  onEdit: (sql: string) => void;
  onReject: () => void;
}

export function QueryReviewDialog({
  open,
  onOpenChange,
  generatedSQL,
  explanation,
  naturalLanguage,
  confidence = 85,
  suggestions = [],
  onAccept,
  onEdit,
  onReject
}: QueryReviewDialogProps) {
  const [editedSQL, setEditedSQL] = useState(generatedSQL);
  const [isEditing, setIsEditing] = useState(false);
  const { activeConnectionId } = useConnections();
  const { addQuery, updateQuery } = useQueryHistory();
  const [queryId, setQueryId] = useState<string | null>(null);

  // Reset edited SQL when dialog opens with new content
  React.useEffect(() => {
    if (open && generatedSQL) {
      setEditedSQL(generatedSQL);
      setIsEditing(false);
    }
  }, [open, generatedSQL]);

  // Create query history entry only once when dialog opens
  React.useEffect(() => {
    if (open && activeConnectionId && naturalLanguage && generatedSQL && !queryId) {
      const id = Date.now().toString(36) + Math.random().toString(36).substring(2, 9);
      setQueryId(id);
      
      addQuery({
        naturalLanguage,
        generatedSQL,
        finalSQL: generatedSQL,
        wasModified: false,
        connectionId: activeConnectionId
      });
    }
  }, [open, activeConnectionId, naturalLanguage, generatedSQL, queryId, addQuery]);

  // Reset queryId when dialog closes
  React.useEffect(() => {
    if (!open) {
      setQueryId(null);
    }
  }, [open]);

  const handleAccept = () => {
    const finalSQL = isEditing ? editedSQL : generatedSQL;
    const wasModified = isEditing && editedSQL !== generatedSQL;
    
    // Update query history with the final SQL and modification status
    if (queryId && activeConnectionId) {
      updateQuery(queryId, {
        finalSQL,
        wasModified
      });
    }
    
    onAccept(finalSQL);
    onOpenChange(false);
  };

  const handleEdit = () => {
    if (isEditing) {
      const wasModified = editedSQL !== generatedSQL;
      
      // Update query history with the edited SQL and modification status
      if (queryId && activeConnectionId) {
        updateQuery(queryId, {
          finalSQL: editedSQL,
          wasModified
        });
      }
      
      onEdit(editedSQL);
      onOpenChange(false);
    } else {
      setIsEditing(true);
    }
  };

  const handleReject = () => {
    // We could optionally mark this query as rejected in history
    onReject();
    onOpenChange(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(isEditing ? editedSQL : generatedSQL);
      // You might want to show a toast notification here
    } catch (error) {
      console.error('Failed to copy to clipboard:', error);
    }
  };

  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return 'text-green-400 border-green-400/30 bg-green-400/10';
    if (confidence >= 60) return 'text-yellow-400 border-yellow-400/30 bg-yellow-400/10';
    return 'text-red-400 border-red-400/30 bg-red-400/10';
  };

  const getConfidenceLabel = (confidence: number) => {
    if (confidence >= 80) return 'Alta';
    if (confidence >= 60) return 'Media';
    return 'Baja';
  };

  // Simple SQL syntax highlighting
  const highlightSQL = (sql: string) => {
    const keywords = [
      'SELECT', 'FROM', 'WHERE', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'OUTER',
      'GROUP BY', 'ORDER BY', 'HAVING', 'INSERT', 'UPDATE', 'DELETE',
      'CREATE', 'ALTER', 'DROP', 'TABLE', 'INDEX', 'VIEW', 'PROCEDURE',
      'FUNCTION', 'TRIGGER', 'DATABASE', 'SCHEMA', 'PRIMARY', 'KEY',
      'FOREIGN', 'REFERENCES', 'CONSTRAINT', 'NOT', 'NULL', 'DEFAULT',
      'AUTO_INCREMENT', 'UNIQUE', 'CHECK', 'AND', 'OR', 'IN', 'LIKE',
      'BETWEEN', 'IS', 'EXISTS', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END',
      'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'DISTINCT', 'AS', 'ON'
    ];

    let highlighted = sql;
    
    // Highlight SQL keywords
    keywords.forEach(keyword => {
      const regex = new RegExp(`\\b${keyword}\\b`, 'gi');
      highlighted = highlighted.replace(regex, `<span class="text-blue-400 font-semibold">${keyword.toUpperCase()}</span>`);
    });

    // Highlight strings
    highlighted = highlighted.replace(/'([^']*)'/g, '<span class="text-green-400">\'$1\'</span>');
    highlighted = highlighted.replace(/"([^"]*)"/g, '<span class="text-green-400">"$1"</span>');

    // Highlight numbers
    highlighted = highlighted.replace(/\b\d+\b/g, '<span class="text-orange-400">$&</span>');

    // Highlight comments
    highlighted = highlighted.replace(/--.*$/gm, '<span class="text-gray-500 italic">$&</span>');
    highlighted = highlighted.replace(/\/\*[\s\S]*?\*\//g, '<span class="text-gray-500 italic">$&</span>');

    return highlighted;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] bg-[#1f1f1f] border-[#333]">
        <DialogHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Code className="w-5 h-5 text-blue-400" />
              <DialogTitle className="text-gray-200">Revisión de Consulta SQL</DialogTitle>
            </div>
            <Badge 
              variant="outline" 
              className={`text-xs ${getConfidenceColor(confidence)}`}
            >
              Confianza: {confidence}% ({getConfidenceLabel(confidence)})
            </Badge>
          </div>
          <DialogDescription className="text-gray-400">
            Revisa la consulta SQL generada antes de ejecutarla
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* Original Natural Language Query */}
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-sm font-medium text-gray-300">
              <MessageSquare className="w-4 h-4" />
              Consulta Original
            </div>
            <div className="bg-[#333333] rounded-lg p-3 text-sm text-gray-200">
              {naturalLanguage}
            </div>
          </div>

          <Separator className="bg-[#333]" />

          {/* Generated SQL */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-medium text-gray-300">
                <Code className="w-4 h-4" />
                SQL Generado
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleCopy}
                  className="text-gray-400 hover:text-gray-200"
                >
                  <Copy className="w-4 h-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsEditing(!isEditing)}
                  className="text-gray-400 hover:text-gray-200"
                >
                  <Edit3 className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {isEditing ? (
              <Textarea
                value={editedSQL}
                onChange={(e) => setEditedSQL(e.target.value)}
                className="bg-[#333333] border-[#444444] text-gray-200 font-mono text-sm min-h-[150px]"
                placeholder="Edita la consulta SQL aquí..."
              />
            ) : (
              <ScrollArea className="h-[150px]">
                <div className="bg-[#333333] rounded-lg p-3">
                  <pre className="text-sm font-mono text-gray-200 whitespace-pre-wrap">
                    <code 
                      dangerouslySetInnerHTML={{ 
                        __html: highlightSQL(generatedSQL) 
                      }} 
                    />
                  </pre>
                </div>
              </ScrollArea>
            )}
          </div>

          {/* Explanation */}
          {explanation && (
            <>
              <Separator className="bg-[#333]" />
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-gray-300">
                  <Info className="w-4 h-4" />
                  Explicación
                </div>
                <div className="bg-[#333333] rounded-lg p-3 text-sm text-gray-200">
                  {explanation}
                </div>
              </div>
            </>
          )}

          {/* Suggestions */}
          {suggestions.length > 0 && (
            <>
              <Separator className="bg-[#333]" />
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm font-medium text-gray-300">
                  <Lightbulb className="w-4 h-4" />
                  Sugerencias
                </div>
                <div className="space-y-2">
                  {suggestions.map((suggestion, index) => (
                    <div key={index} className="bg-[#333333] rounded-lg p-3 text-sm text-gray-200">
                      • {suggestion}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* Low Confidence Warning */}
          {confidence < 60 && (
            <Alert className="border-yellow-500/50 bg-yellow-500/10">
              <Info className="w-4 h-4 text-yellow-400" />
              <AlertDescription className="text-yellow-400">
                La confianza en esta consulta es baja. Te recomendamos revisarla cuidadosamente antes de ejecutarla.
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={handleReject}
            className="bg-[#333333] text-gray-200 hover:bg-[#444444] border-[#444444]"
          >
            <X className="w-4 h-4 mr-2" />
            Rechazar
          </Button>
          
          <Button
            variant="outline"
            onClick={handleEdit}
            className="bg-[#333333] text-gray-200 hover:bg-[#444444] border-[#444444]"
          >
            <Edit3 className="w-4 h-4 mr-2" />
            {isEditing ? 'Usar Editada' : 'Editar'}
          </Button>

          <Button
            onClick={handleAccept}
            className="bg-green-600 hover:bg-green-700 text-white"
          >
            <CheckCircle className="w-4 h-4 mr-2" />
            Aceptar y Copiar al Editor
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}