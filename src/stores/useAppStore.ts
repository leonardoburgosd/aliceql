import { create } from 'zustand';
import { TableInfo } from '../types/database';

export type MainViewType = 'diagram' | 'editor' | 'table';

interface AppLayoutState {
  sidebarWidth: number;
  bottomPanelHeight: number;
  isBottomPanelMaximized: boolean;
  theme: 'dark' | 'light';
  activeView: MainViewType;
  selectedTableForDetails: TableInfo | null;
  isRightPanelOpen: boolean;

  // Actions
  setSidebarWidth: (width: number) => void;
  setBottomPanelHeight: (height: number) => void;
  toggleBottomPanelMaximized: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  setActiveView: (view: MainViewType) => void;
  setSelectedTableForDetails: (table: TableInfo | null) => void;
  setIsRightPanelOpen: (open: boolean) => void;
}

export const useAppStore = create<AppLayoutState>((set) => ({
  sidebarWidth: 260,
  bottomPanelHeight: 300,
  isBottomPanelMaximized: false,
  theme: 'light',
  activeView: 'diagram',
  selectedTableForDetails: null,
  isRightPanelOpen: false,

  setSidebarWidth: (sidebarWidth) => set({ sidebarWidth }),
  setBottomPanelHeight: (bottomPanelHeight) => set({ bottomPanelHeight }),
  toggleBottomPanelMaximized: () =>
    set((state) => ({ isBottomPanelMaximized: !state.isBottomPanelMaximized })),
  setTheme: (theme) => set({ theme }),
  setActiveView: (activeView) => set({ activeView }),
  setSelectedTableForDetails: (table) =>
    set({ selectedTableForDetails: table, isRightPanelOpen: !!table }),
  setIsRightPanelOpen: (isRightPanelOpen) => set({ isRightPanelOpen }),
}));
