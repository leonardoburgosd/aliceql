import { useEffect, useRef } from 'react';
import Editor, { Monaco } from '@monaco-editor/react';
import { Play, Eraser, AlignLeft, Loader2, Sparkles } from 'lucide-react';
import { useSchemaStore } from '../../schema-explorer/stores/useSchemaStore';

interface SqlEditorProps {
  value: string;
  onChange: (val: string) => void;
  onExecute: (queryToRun?: string) => void;
  isRunning: boolean;
}

export function SqlEditor({
  value,
  onChange,
  onExecute,
  isRunning,
}: SqlEditorProps) {
  const schemas = useSchemaStore((s) => s.schemas);
  const editorRef = useRef<any>(null);
  const monacoRef = useRef<Monaco | null>(null);
  const completionDisposableRef = useRef<any>(null);

  const handleEditorDidMount = (editor: any, monaco: Monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    // Define custom dark theme matching the blueprint
    monaco.editor.defineTheme('dataweaver-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '4dc0b5', fontStyle: 'bold' },
        { token: 'string', foreground: '93c5fd' },
        { token: 'number', foreground: 'fcd34d' },
        { token: 'comment', foreground: '64748b', fontStyle: 'italic' },
        { token: 'operator', foreground: '38bdf8' },
      ],
      colors: {
        'editor.background': '#0f141d',
        'editor.foreground': '#f1f5f9',
        'editorCursor.foreground': '#4dc0b5',
        'editor.lineHighlightBackground': '#18202d',
        'editorLineNumber.foreground': '#475569',
        'editorLineNumber.activeForeground': '#4dc0b5',
        'editor.selectionBackground': '#22384e',
      },
    });

    monaco.editor.setTheme('dataweaver-dark');

    // Add Ctrl+Enter and Cmd+Enter shortcut
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
      runSelectedOrAll();
    });

    // Add F5 shortcut
    editor.addCommand(monaco.KeyCode.F5, () => {
      runSelectedOrAll();
    });
  };

  const runSelectedOrAll = () => {
    if (!editorRef.current) {
      onExecute();
      return;
    }
    const selection = editorRef.current.getSelection();
    const model = editorRef.current.getModel();
    if (selection && model && !selection.isEmpty()) {
      const selectedText = model.getValueInRange(selection);
      if (selectedText.trim()) {
        onExecute(selectedText);
        return;
      }
    }
    onExecute();
  };

  // Register dynamic IntelliSense completion provider based on schemas
  useEffect(() => {
    if (!monacoRef.current) return;
    const monaco = monacoRef.current;

    if (completionDisposableRef.current) {
      completionDisposableRef.current.dispose();
    }

    const keywords = [
      'SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 'FULL OUTER JOIN',
      'ON', 'GROUP BY', 'HAVING', 'ORDER BY', 'ASC', 'DESC', 'LIMIT', 'OFFSET', 'TOP',
      'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM', 'CREATE TABLE', 'ALTER TABLE', 'DROP TABLE',
      'AND', 'OR', 'NOT', 'IN', 'BETWEEN', 'LIKE', 'ILIKE', 'IS NULL', 'IS NOT NULL', 'AS', 'DISTINCT',
      'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'UNION', 'UNION ALL',
      'EXEC', 'WITH', 'EXISTS', 'COALESCE', 'CAST', 'CONVERT'
    ];

    completionDisposableRef.current = monaco.languages.registerCompletionItemProvider('sql', {
      provideCompletionItems: (model: any, position: any) => {
        const word = model.getWordUntilPosition(position);
        const range = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        };

        const suggestions: any[] = [];

        // 1. SQL Keywords
        for (const kw of keywords) {
          suggestions.push({
            label: kw,
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: kw,
            range,
            detail: 'Palabra clave SQL',
          });
        }

        // 2. Schemas, Tables and Columns from active DB connection
        for (const schema of schemas) {
          // Schema completion
          suggestions.push({
            label: schema.name,
            kind: monaco.languages.CompletionItemKind.Module,
            insertText: schema.name,
            range,
            detail: `Esquema (${schema.tables.length} tablas)`,
          });

          // Tables
          for (const table of schema.tables) {
            const colsSummary = table.columns.map((c) => `${c.name} (${c.data_type})`).join(', ');

            suggestions.push({
              label: table.name,
              kind: table.is_view
                ? monaco.languages.CompletionItemKind.Interface
                : monaco.languages.CompletionItemKind.Class,
              insertText: table.name,
              range,
              detail: `${table.is_view ? 'Vista' : 'Tabla'} [${schema.name}]`,
              documentation: `Columnas:\n${colsSummary}`,
            });

            // Qualified table name "schema.table"
            suggestions.push({
              label: `${schema.name}.${table.name}`,
              kind: monaco.languages.CompletionItemKind.Class,
              insertText: `${schema.name}.${table.name}`,
              range,
              detail: `Tabla completa`,
            });

            // Columns
            for (const col of table.columns) {
              suggestions.push({
                label: col.name,
                kind: col.is_primary_key
                  ? monaco.languages.CompletionItemKind.Reference
                  : monaco.languages.CompletionItemKind.Field,
                insertText: col.name,
                range,
                detail: `Columna: ${col.data_type} (${table.name})`,
                documentation: `Esquema: ${schema.name} | Tabla: ${table.name}\nTipo: ${col.data_type}\nNullable: ${col.is_nullable ? 'Sí' : 'No'}\nPK: ${col.is_primary_key ? 'Sí' : 'No'}`,
              });
            }
          }

          // Routines / Stored Procedures
          for (const routine of schema.routines) {
            suggestions.push({
              label: routine.name,
              kind: monaco.languages.CompletionItemKind.Function,
              insertText: routine.name,
              range,
              detail: `${routine.routine_type} [${schema.name}]`,
            });
          }
        }

        return { suggestions };
      },
    });

    return () => {
      if (completionDisposableRef.current) {
        completionDisposableRef.current.dispose();
      }
    };
  }, [schemas]);

  const handleClear = () => {
    onChange('');
  };

  const handleFormat = () => {
    if (editorRef.current) {
      editorRef.current.getAction('editor.action.formatDocument')?.run();
    }
  };

  return (
    <div className="h-full flex flex-col bg-[#0f141d]">
      {/* Editor Toolbar */}
      <div className="h-9 px-3 bg-[#141b27] border-b border-[#2b364c] flex items-center justify-between text-xs select-none">
        <div className="flex items-center gap-2">
          <button
            onClick={() => runSelectedOrAll()}
            disabled={isRunning}
            className="flex items-center gap-1.5 px-3 py-1 bg-[#4dc0b5] hover:bg-[#38b2ac] text-[#0f141d] font-bold rounded transition-colors disabled:opacity-50 cursor-pointer shadow-xs"
            title="Ejecutar consulta (Ctrl+Enter o F5)"
          >
            {isRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>{isRunning ? 'Ejecutando...' : 'Ejecutar'}</span>
          </button>

          <span className="text-[11px] text-[#64748b]">|</span>

          <button
            onClick={handleFormat}
            title="Dar formato al SQL"
            className="flex items-center gap-1 px-2 py-1 text-[#94a3b8] hover:text-white hover:bg-[#222b3d] rounded transition-colors cursor-pointer"
          >
            <AlignLeft className="w-3.5 h-3.5" />
            <span>Formatear</span>
          </button>

          <button
            onClick={handleClear}
            title="Limpiar editor"
            className="flex items-center gap-1 px-2 py-1 text-[#94a3b8] hover:text-white hover:bg-[#222b3d] rounded transition-colors cursor-pointer"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>Limpiar</span>
          </button>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-[#94a3b8]">
          <div className="flex items-center gap-1 text-[#4dc0b5]">
            <Sparkles className="w-3 h-3" />
            <span>IntelliSense Activo</span>
          </div>
          <span className="text-[#64748b]">•</span>
          <span className="font-mono text-[#64748b]">Ctrl + Enter para ejecutar</span>
        </div>
      </div>

      {/* Monaco Editor Container */}
      <div className="flex-1 overflow-hidden relative">
        <Editor
          height="100%"
          language="sql"
          theme="vs-dark"
          value={value}
          onChange={(val) => onChange(val || '')}
          onMount={handleEditorDidMount}
          options={{
            fontFamily: "'JetBrains Mono', 'Source Code Pro', 'Fira Code', Consolas, monospace",
            fontSize: 13,
            lineHeight: 20,
            minimap: { enabled: false },
            automaticLayout: true,
            scrollBeyondLastLine: false,
            wordWrap: 'on',
            tabSize: 2,
            suggestOnTriggerCharacters: true,
            quickSuggestions: true,
            bracketPairColorization: { enabled: true },
            padding: { top: 8, bottom: 8 },
          }}
        />
      </div>
    </div>
  );
}

