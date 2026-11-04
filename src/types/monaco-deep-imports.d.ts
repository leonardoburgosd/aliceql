declare module 'monaco-editor/editor/contrib/*';
declare module 'monaco-editor/editor/browser/*';

declare module 'monaco-editor/editor/editor.worker?worker' {
  const EditorWorker: new () => Worker;
  export default EditorWorker;
}
