import * as monaco from 'monaco-editor/editor/editor.api';
import EditorWorker from 'monaco-editor/editor/editor.worker?worker';
import 'monaco-editor/editor/contrib/bracketMatching/browser/bracketMatching';
import 'monaco-editor/editor/contrib/caretOperations/browser/caretOperations';
import 'monaco-editor/editor/contrib/clipboard/browser/clipboard';
import 'monaco-editor/editor/contrib/comment/browser/comment';
import 'monaco-editor/editor/contrib/contextmenu/browser/contextmenu';
import 'monaco-editor/editor/contrib/cursorUndo/browser/cursorUndo';
import 'monaco-editor/editor/contrib/find/browser/findController';
import 'monaco-editor/editor/contrib/folding/browser/folding';
import 'monaco-editor/editor/contrib/format/browser/formatActions';
import 'monaco-editor/editor/contrib/hover/browser/hoverContribution';
import 'monaco-editor/editor/contrib/indentation/browser/indentation';
import 'monaco-editor/editor/contrib/lineSelection/browser/lineSelection';
import 'monaco-editor/editor/contrib/linesOperations/browser/linesOperations';
import 'monaco-editor/editor/contrib/links/browser/links';
import 'monaco-editor/editor/contrib/multicursor/browser/multicursor';
import 'monaco-editor/editor/contrib/parameterHints/browser/parameterHints';
import 'monaco-editor/editor/contrib/smartSelect/browser/smartSelect';
import 'monaco-editor/editor/contrib/snippet/browser/snippetController2';
import 'monaco-editor/editor/contrib/suggest/browser/suggestController';
import 'monaco-editor/editor/contrib/wordHighlighter/browser/wordHighlighter';
import 'monaco-editor/editor/contrib/wordOperations/browser/wordOperations';
import 'monaco-editor/editor/contrib/wordPartOperations/browser/wordPartOperations';
import 'monaco-editor/editor/browser/coreCommands';
import {
  SchemaCatalog,
  columnFlags,
  columnTypeLabel,
  tableIdentifier,
  type CatalogColumn,
  type CatalogTable,
} from './schemaCatalog';
import { SQL_DIALECTS, type SqlDialect, type SqlDialectDefinition } from './dialects';
import type { SchemaInfo } from '../../../types/database';
import type { EditorStatus } from '../../../stores/useEditorStore';

const THEME_NAME = 'aliceql-dark';
const COMPLETION_TRIGGER_CHARACTERS = ['.', ' ', '"', '['];
const ALIAS_STOP_WORDS = new Set([
  'where',
  'on',
  'set',
  'group',
  'order',
  'having',
  'limit',
  'union',
  'intersect',
  'except',
  'returning',
  'values',
  'output',
  'left',
  'right',
  'inner',
  'outer',
  'full',
  'cross',
  'join',
  'as',
  'using',
]);

let isConfigured = false;
let globalCatalog: SchemaCatalog = new SchemaCatalog([]);

function getCatalog(): SchemaCatalog {
  return globalCatalog;
}

export function updateSchemaCatalog(schemas: SchemaInfo[]): void {
  globalCatalog = new SchemaCatalog(schemas);
}

export interface SqlEditorHandle {
  getValue(): string;
  getSelectedText(): string;
  setValue(value: string): void;
  /** Marca con el icono de IA las líneas indicadas (1-based). */
  setAiMarkedLines(lines: readonly number[]): void;
  layout(): void;
  focus(): void;
  getStatus(): EditorStatus;
  dispose(): void;
}

export interface SqlEditorOptions {
  readonly value: string;
  readonly dialect: SqlDialect;
  readonly onChange: (value: string) => void;
  readonly onExecute: () => void;
  readonly onStatusChange?: (status: EditorStatus) => void;
}

function configureMonaco(): void {
  if (isConfigured) {
    return;
  }

  isConfigured = true;

  self.MonacoEnvironment = {
    getWorker: () => new EditorWorker(),
  };

  monaco.editor.defineTheme(THEME_NAME, {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'keyword', foreground: '7BD0FF', fontStyle: 'bold' },
      { token: 'predefined', foreground: '4EDEA3' },
      { token: 'string', foreground: '4EDEA3' },
      { token: 'number', foreground: 'C0C1FF' },
      { token: 'comment', foreground: '908FA0', fontStyle: 'italic' },
      { token: 'operator', foreground: 'C7C4D7' },
      { token: 'delimiter', foreground: 'C7C4D7' },
      { token: 'identifier', foreground: 'E2E2E6' },
      { token: 'identifier.quote', foreground: 'C0C1FF' },
      { token: 'variable', foreground: 'C0C1FF' },
      { token: 'type', foreground: '7BD0FF' },
    ],
    colors: {
      'editor.background': '#1a1c1f',
      'editor.foreground': '#e2e2e6',
      'editorLineNumber.foreground': '#5f5e6e',
      'editorLineNumber.activeForeground': '#c0c1ff',
      'editorCursor.foreground': '#c0c1ff',
      'editor.selectionBackground': '#8083ff40',
      'editor.inactiveSelectionBackground': '#8083ff1f',
      'editor.selectionHighlightBackground': '#8083ff24',
      'editor.lineHighlightBackground': '#ffffff08',
      'editor.lineHighlightBorder': '#00000000',
      'editorIndentGuide.background1': '#2a2d34',
      'editorIndentGuide.activeBackground1': '#464554',
      'editorBracketMatch.background': '#8083ff26',
      'editorBracketMatch.border': '#8083ff66',
      'editorGutter.background': '#00000000',
      'editorWidget.background': '#1e2023',
      'editorWidget.border': '#464554',
      'editorWidget.foreground': '#e2e2e6',
      'editorSuggestWidget.background': '#1e2023',
      'editorSuggestWidget.border': '#464554',
      'editorSuggestWidget.foreground': '#e2e2e6',
      'editorSuggestWidget.selectedBackground': '#333538',
      'editorSuggestWidget.selectedForeground': '#ffffff',
      'editorSuggestWidget.highlightForeground': '#c0c1ff',
      'editorHoverWidget.background': '#1e2023',
      'editorHoverWidget.border': '#464554',
      'editorHoverWidget.foreground': '#e2e2e6',
      'scrollbarSlider.background': '#ffffff14',
      'scrollbarSlider.hoverBackground': '#ffffff24',
      'scrollbarSlider.activeBackground': '#ffffff33',
      'editorOverviewRuler.border': '#00000000',
      'editor.findMatchBackground': '#8083ff45',
      'editor.findMatchHighlightBackground': '#8083ff26',
    },
  });

  registerDialect(SQL_DIALECTS.postgresql);
  registerDialect(SQL_DIALECTS.sqlserver);
}

function registerDialect(dialect: SqlDialectDefinition): void {
  registerLanguage(dialect);
  registerCompletionProvider(dialect);
  registerHoverProvider(dialect);
}

function registerLanguage(dialect: SqlDialectDefinition): void {
  const alreadyRegistered = monaco.languages
    .getLanguages()
    .some((language) => language.id === dialect.languageId);

  if (alreadyRegistered) {
    return;
  }

  monaco.languages.register({
    id: dialect.languageId,
    aliases: [dialect.label, 'SQL'],
  });

  monaco.languages.setLanguageConfiguration(dialect.languageId, {
    comments: {
      lineComment: '--',
      blockComment: ['/*', '*/'],
    },
    brackets: [
      ['(', ')'],
      ['[', ']'],
    ],
    autoClosingPairs: [
      { open: '(', close: ')' },
      { open: '[', close: ']' },
      { open: "'", close: "'", notIn: ['string', 'comment'] },
      { open: '"', close: '"', notIn: ['string', 'comment'] },
    ],
    surroundingPairs: [
      { open: '(', close: ')' },
      { open: "'", close: "'" },
      { open: '"', close: '"' },
    ],
    wordPattern: /(-?\d*\.\d\w*)|([^\s()[\],;'"]+)/g,
  });

  monaco.languages.setMonarchTokensProvider(dialect.languageId, createMonarchDefinition(dialect));
}

interface AliasEntry {
  readonly alias: string;
  readonly table: CatalogTable;
}

function createMonarchDefinition(dialect: SqlDialectDefinition): monaco.languages.IMonarchLanguage {
  const isSqlServer = dialect.id === 'sqlserver';

  return {
    defaultToken: '',
    tokenPostfix: '',
    ignoreCase: true,
    keywords: [...dialect.keywords],
    builtins: dialect.functions.map((item) => item.name),
    operators: ['=', '>', '<', '<=', '>=', '<>', '!=', '+', '-', '*', '/', '%', '||'],
    symbols: /[=><!~?:&|+\-*/^%]+/,
    tokenizer: {
      root: [
        { include: '@whitespace' },
        [
          /[A-Za-z_@#][\w$#@]*/,
          {
            cases: {
              '@keywords': 'keyword',
              '@builtins': 'predefined',
              '@default': 'identifier',
            },
          },
        ],
        [/[;,]/, 'delimiter'],
        [/[()[\]]/, '@brackets'],
        [/\d*\.\d+([eE][-+]?\d+)?/, 'number.float'],
        [/0[xX][0-9a-fA-F]+/, 'number.hex'],
        [/\d+/, 'number'],
        [/[=><!~?:&|+\-*/^%]+/, 'operator'],
        isSqlServer
          ? [/N'/, { token: 'string.quote', bracket: '@open', next: '@string' }]
          : [/'/, { token: 'string.quote', bracket: '@open', next: '@string' }],
        [/'/, { token: 'string.quote', bracket: '@open', next: '@string' }],
        [/"/, { token: 'identifier.quote', bracket: '@open', next: '@quotedIdentifier' }],
        [/\[/, { token: 'identifier.quote', bracket: '@open', next: '@bracketIdentifier' }],
      ],
      whitespace: [
        [/[ \t\r\n]+/, ''],
        [/--.*$/, 'comment'],
        [/\/\*/, 'comment', '@comment'],
      ],
      comment: [
        [/[^/*]+/, 'comment'],
        [/\*\//, 'comment', '@pop'],
        [/[/*]/, 'comment'],
      ],
      string: [
        [/[^']+/, 'string'],
        [/''/, 'string.escape'],
        [/'/, { token: 'string.quote', bracket: '@close', next: '@pop' }],
      ],
      quotedIdentifier: [
        [/[^"]+/, 'identifier'],
        [/""/, 'identifier.escape'],
        [/"/, { token: 'identifier.quote', bracket: '@close', next: '@pop' }],
      ],
      bracketIdentifier: [
        [/[^\]]+/, 'identifier'],
        [/\]\]/, 'identifier.escape'],
        [/\]/, { token: 'identifier.quote', bracket: '@close', next: '@pop' }],
      ],
    },
  };
}

function registerCompletionProvider(dialect: SqlDialectDefinition): void {
  monaco.languages.registerCompletionItemProvider(dialect.languageId, {
    triggerCharacters: COMPLETION_TRIGGER_CHARACTERS,
    provideCompletionItems: (model, position) => {
      const lineContent = model.getLineContent(position.lineNumber);
      const textBeforeCursor = lineContent.slice(0, position.column - 1);
      const typedWord = /([A-Za-z_][\w$#]*)$/.exec(textBeforeCursor)?.[1] ?? '';
      const linePrefix = textBeforeCursor.slice(0, textBeforeCursor.length - typedWord.length);
      
      const catalog = getCatalog();
      const range = new monaco.Range(
        position.lineNumber,
        position.column - typedWord.length,
        position.lineNumber,
        position.column
      );
      const qualifier = /([A-Za-z_][\w$#]*(?:\s*\.\s*[A-Za-z_][\w$#]*)*)\s*\.\s*$/.exec(linePrefix);
      const aliases = collectAliases(model.getValue());

      const items = new Map<string, monaco.languages.CompletionItem>();
      const add = (item: monaco.languages.CompletionItem) => {
        const label =
          typeof item.label === 'string' ? item.label.toLowerCase() : item.label.label.toLowerCase();
        const key =
          item.kind === monaco.languages.CompletionItemKind.Field ? `field:${label}` : `${item.kind}:${label}`;
        if (!items.has(key)) {
          items.set(key, item);
        }
      };

      if (qualifier) {
        const qualifierName = qualifier[1].replace(/\s+/g, '').toLowerCase();
        const table =
          catalog.findTable(qualifierName) ??
          aliases.find((entry) => entry.alias === qualifierName)?.table;
        const schemaTables = catalog.getTablesInSchema(qualifierName);

        if (table) {
          table.columns.forEach((column) => add(columnItem(column, table, dialect, range)));
          add({
            label: '*',
            kind: monaco.languages.CompletionItemKind.Constant,
            insertText: '*',
            detail: `${tableIdentifier(table)} · todas las columnas`,
            range,
            sortText: '0_0',
          });
        } else if (schemaTables.length > 0) {
          schemaTables.forEach((candidate) =>
            add(tableItem(candidate, dialect, range, candidate.schema))
          );
        } else {
          catalog.getAllTables().forEach((candidate) => {
            candidate.columns.forEach((column) => add(columnItem(column, candidate, dialect, range)));
          });
        }

        return { suggestions: [...items.values()] };
      }

      const previousWord = /([A-Za-z_]+)\s*$/.exec(linePrefix)?.[1]?.toUpperCase() ?? '';
      const expectsTable = ['FROM', 'JOIN', 'UPDATE', 'INTO', 'TABLE'].includes(previousWord);

      if (expectsTable) {
        catalog.getAllTables().forEach((table) => add(tableItem(table, dialect, range)));
        dialect.snippets.forEach((snippet) => add(snippetItem(snippet, range)));
      } else {
        const referencedTables = new Set(
          aliases.map((entry) => tableIdentifier(entry.table).toLowerCase())
        );

        catalog.getAllTables().filter((table) =>
          referencedTables.has(tableIdentifier(table).toLowerCase())
        ).forEach((table) => {
          table.columns.forEach((column) => add(columnItem(column, table, dialect, range, '1')));
        });

        catalog.getAllTables().forEach((table) => {
          table.columns.forEach((column) => add(columnItem(column, table, dialect, range, '2')));
        });

        dialect.functions.forEach((fn) => {
          add({
            label: fn.name,
            kind: monaco.languages.CompletionItemKind.Function,
            insertText: `${fn.name}(\${1:expresión})`,
            insertTextRules:
              monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
            detail: fn.signature,
            documentation: fn.description,
            range,
            sortText: `3_${fn.name.toLowerCase()}`,
          });
        });

        dialect.snippets.forEach((snippet) => add(snippetItem(snippet, range)));

        dialect.dataTypes.forEach((type) => {
          add({
            label: type,
            kind: monaco.languages.CompletionItemKind.TypeParameter,
            insertText: type,
            detail: 'Tipo de dato',
            range,
            sortText: `4_${type.toLowerCase()}`,
          });
        });

        dialect.keywords.forEach((keyword) => {
          add({
            label: keyword,
            kind: monaco.languages.CompletionItemKind.Keyword,
            insertText: keyword,
            detail: 'Palabra clave',
            range,
            sortText: `5_${keyword.toLowerCase()}`,
          });
        });
      }

      return { suggestions: [...items.values()] };
    },
  });
}

function registerHoverProvider(dialect: SqlDialectDefinition): void {
  monaco.languages.registerHoverProvider(dialect.languageId, {
    provideHover: (model, position) => {
      const word = model.getWordAtPosition(position);

      if (!word) {
        return null;
      }

      const range = new monaco.Range(
        position.lineNumber,
        word.startColumn,
        position.lineNumber,
        word.endColumn
      );
      
      const catalog = getCatalog();
      const table = catalog.findTable(word.word);

      if (table) {
        return {
          range,
          contents: [
            { value: `\`${tableIdentifier(table)}\`` },
            { value: `${table.isView ? 'Vista' : 'Tabla'} con ${table.columns.length} columnas.` },
            {
              value: table.columns
                .map(
                  (column) =>
                    `- \`${column.name}\` · ${columnTypeLabel(column, dialect.id)}${
                      column.primaryKey ? ' · PK' : ''
                    }`
                )
                .join('\n'),
            },
          ],
        };
      }

      const owner = catalog.findColumnOwner(word.word);

      if (!owner) {
        return null;
      }

      const flags = columnFlags(owner.column);

      return {
        range,
        contents: [
          {
            value: `\`${tableIdentifier(owner.table)}.${owner.column.name}\` · ${columnTypeLabel(
              owner.column,
              dialect.id
            )}`,
          },
          { value: flags.length > 0 ? flags.join(' · ') : 'Sin restricciones' },
        ],
      };
    },
  });
}

function tableItem(
  table: CatalogTable,
  dialect: SqlDialectDefinition,
  range: monaco.Range,
  insertSchema = ''
): monaco.languages.CompletionItem {
  const identifier = tableIdentifier(table);
  const insertText = insertSchema ? table.name : identifier;
  const tableType = table.isView ? 'Vista' : 'Tabla';

  return {
    label: insertSchema ? table.name : identifier,
    kind: monaco.languages.CompletionItemKind.Struct,
    insertText,
    detail: `${tableType} · ${table.columns.length} columnas`,
    documentation: {
      value: `**${identifier}** (${tableType})\n\n${table.columns
        .map((column) => `\`${column.name}\` · ${columnTypeLabel(column, dialect.id)}`)
        .join('\n\n')}`,
    },
    range,
    sortText: `0_${identifier.toLowerCase()}`,
  };
}

function columnItem(
  column: CatalogColumn,
  table: CatalogTable,
  dialect: SqlDialectDefinition,
  range: monaco.Range,
  priority = '0'
): monaco.languages.CompletionItem {
  const flags = columnFlags(column);

  return {
    label: column.name,
    kind: monaco.languages.CompletionItemKind.Field,
    insertText: column.name,
    detail: `${columnTypeLabel(column, dialect.id)} · ${table.name}`,
    documentation: flags.length > 0 ? flags.join(' · ') : `${tableIdentifier(table)} · ${column.name}`,
    range,
    sortText: `${priority}_${column.name.toLowerCase()}`,
  };
}

function snippetItem(
  snippet: SqlDialectDefinition['snippets'][number],
  range: monaco.Range
): monaco.languages.CompletionItem {
  return {
    label: snippet.label,
    kind: monaco.languages.CompletionItemKind.Snippet,
    insertText: snippet.body,
    insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
    detail: 'Plantilla SQL',
    documentation: snippet.description,
    range,
    sortText: `6_${snippet.label.toLowerCase()}`,
  };
}

function collectAliases(text: string): AliasEntry[] {
  const catalog = getCatalog();
  const entries: AliasEntry[] = [];
  const seen = new Set<string>();
  const pattern =
    /\b(?:FROM|JOIN|UPDATE|INTO)\s+((?:[A-Za-z_][\w$#]*\.)?[A-Za-z_][\w$#]*)(?:\s+(?:AS\s+)?([A-Za-z_][\w$#]*))?/gi;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(text)) !== null) {
    const table = catalog.findTable(match[1]);

    if (!table) {
      continue;
    }

    const key = tableIdentifier(table).toLowerCase();

    if (!seen.has(key)) {
      seen.add(key);
    }

    const candidate = match[2]?.toLowerCase();

    if (candidate && !ALIAS_STOP_WORDS.has(candidate) && !catalog.findTable(candidate)) {
      entries.push({ alias: candidate, table });
    }
  }

  entries.push(
    ...[...seen].map((key) => ({
      alias: key,
      table: catalog.findTable(key)!,
    }))
  );

  return entries;
}

export function createSqlEditor(container: HTMLElement, options: SqlEditorOptions): SqlEditorHandle {
  configureMonaco();

  const dialect = SQL_DIALECTS[options.dialect];
  const model = monaco.editor.createModel(options.value, dialect.languageId);
  const editor = monaco.editor.create(container, {
    model,
    theme: THEME_NAME,
    automaticLayout: true,
    ariaLabel: 'Editor de consultas SQL',
    fontFamily: '"JetBrains Mono", "Source Code Pro", "Fira Code", Consolas, monospace',
    fontSize: 13,
    lineHeight: 20,
    fontLigatures: false,
    lineNumbersMinChars: 2,
    lineDecorationsWidth: 12,
    glyphMargin: true,
    folding: false,
    minimap: { enabled: false },
    padding: { top: 14, bottom: 14 },
    renderLineHighlight: 'line',
    scrollBeyondLastLine: false,
    overviewRulerLanes: 0,
    overviewRulerBorder: false,
    hideCursorInOverviewRuler: true,
    scrollbar: {
      verticalScrollbarSize: 8,
      horizontalScrollbarSize: 8,
      useShadows: false,
    },
    suggestOnTriggerCharacters: true,
    quickSuggestions: { other: true, comments: false, strings: false },
    wordBasedSuggestions: 'currentDocument',
    tabSize: 4,
    insertSpaces: true,
    fixedOverflowWidgets: true,
    cursorBlinking: 'smooth',
    cursorSmoothCaretAnimation: 'on',
    contextmenu: true,
    roundedSelection: false,
  });

  const changeSubscription = model.onDidChangeContent(() => {
    options.onChange(model.getValue());
  });

  let disposed = false;

  // Información del editor para la barra de estado (Ln/col, indentación, EOL).
  const buildStatus = (): EditorStatus => {
    const position = editor.getPosition();

    return {
      line: position?.lineNumber ?? 1,
      column: position?.column ?? 1,
      tabSize: model.getOptions().tabSize,
      insertSpaces: model.getOptions().insertSpaces,
      eol: model.getEOL() === '\r\n' ? 'CRLF' : 'LF',
    };
  };

  const reportStatus = () => {
    if (disposed) {
      return;
    }

    options.onStatusChange?.(buildStatus());
  };

  const cursorSubscription = editor.onDidChangeCursorPosition(reportStatus);
  const modelOptionsSubscription = model.onDidChangeOptions(reportStatus);

  // Colección propia: sobrevive a los cambios de contenido sin ids obsoletos.
  const aiDecorations = editor.createDecorationsCollection();
  let aiMarkedLines: readonly number[] = [];

  const applyAiMarks = () => {
    const lineCount = model.getLineCount();
    aiDecorations.set(
      [...new Set(aiMarkedLines)]
        .filter((line) => Number.isInteger(line) && line >= 1 && line <= lineCount)
        .map((line) => ({
          range: new monaco.Range(line, 1, line, 1),
          options: {
            isWholeLine: false,
            glyphMarginClassName: 'aliceql-ai-glyph',
            glyphMarginHoverMessage: { value: 'Consulta generada con IA' },
          },
        }))
    );
  };

  const executeAction = editor.addAction({
    id: 'aliceql.execute-query',
    label: 'Ejecutar consulta',
    keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter],
    run: () => {
      options.onExecute();
    },
  });

  const handle = {
    getValue: () => model.getValue(),
    getSelectedText: () => {
      const selection = editor.getSelection();
      if (!selection || selection.isEmpty()) {
        return '';
      }
      return model.getValueInRange(selection);
    },
    setValue: (value: string) => {
      if (model.getValue() !== value) {
        // Reemplazar todo el contenido invalida las decoraciones: se limpian
        // antes para no dejar iconos de IA en líneas que ya no lo son.
        aiDecorations.clear();
        model.setValue(value);
        applyAiMarks();
      }
    },
    setAiMarkedLines: (lines: readonly number[]) => {
      aiMarkedLines = lines;
      applyAiMarks();
    },
    layout: () => editor.layout(),
    focus: () => editor.focus(),
    getStatus: () => buildStatus(),
    dispose: () => {
      disposed = true;
      aiDecorations.clear();
      executeAction.dispose();
      changeSubscription.dispose();
      cursorSubscription.dispose();
      modelOptionsSubscription.dispose();
      editor.dispose();
      model.dispose();
    },
  };

  requestAnimationFrame(() => {
    if (disposed) {
      return;
    }

    editor.layout();
    reportStatus();
  });

  return handle;
}
