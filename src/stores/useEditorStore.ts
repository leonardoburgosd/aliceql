import { create } from 'zustand';

export interface EditorStatus {
  line: number;
  column: number;
  tabSize: number;
  insertSpaces: boolean;
  eol: 'LF' | 'CRLF';
}

interface EditorState {
  statusByTab: Record<string, EditorStatus>;
  setStatus: (tabId: string, status: EditorStatus) => void;
  clearStatus: (tabId: string) => void;
}

export const useEditorStore = create<EditorState>((set) => ({
  statusByTab: {},

  setStatus: (tabId, status) =>
    set((state) => {
      const current = state.statusByTab[tabId];

      if (
        current &&
        current.line === status.line &&
        current.column === status.column &&
        current.tabSize === status.tabSize &&
        current.insertSpaces === status.insertSpaces &&
        current.eol === status.eol
      ) {
        return state;
      }

      return { statusByTab: { ...state.statusByTab, [tabId]: status } };
    }),

  clearStatus: (tabId) =>
    set((state) => {
      if (!(tabId in state.statusByTab)) {
        return state;
      }

      const next = { ...state.statusByTab };
      delete next[tabId];
      return { statusByTab: next };
    }),
}));
