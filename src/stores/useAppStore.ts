import { create } from 'zustand';
import { TableInfo, ConnectionConfig } from '../types/database';

export type MainViewType = 'connections' | 'diagram' | 'editor' | 'table';
export type ConnectionMode = 'list' | 'create' | 'edit';

interface AppLayoutState {
  sidebarWidth: number;
  bottomPanelHeight: number;
  isBottomPanelMaximized: boolean;
  theme: 'dark' | 'light';
  activeView: MainViewType;
  connectionMode: ConnectionMode;
  editingConnection: ConnectionConfig | null;
  selectedTableForDetails: TableInfo | null;
  isRightPanelOpen: boolean;

  // Actions
  setSidebarWidth: (width: number) => void;
  setBottomPanelHeight: (height: number) => void;
  toggleBottomPanelMaximized: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
  setActiveView: (view: MainViewType) => void;
  setConnectionMode: (mode: ConnectionMode, conn?: ConnectionConfig | null) => void;
  goToCreateConnection: () => void;
  goToEditConnection: (conn: ConnectionConfig) => void;
  goToListConnections: () => void;
  setSelectedTableForDetails: (table: TableInfo | null) => void;
  setIsRightPanelOpen: (open: boolean) => void;
}

export const useAppStore = create<AppLayoutState>((set) => ({
  sidebarWidth: 260,
  bottomPanelHeight: 300,
  isBottomPanelMaximized: false,
  theme: 'light',
  activeView: 'connections',
  connectionMode: 'list',
  editingConnection: null,
  selectedTableForDetails: null,
  isRightPanelOpen: false,

  setSidebarWidth: (sidebarWidth) => set({ sidebarWidth }),
  setBottomPanelHeight: (bottomPanelHeight) => set({ bottomPanelHeight }),
  toggleBottomPanelMaximized: () =>
    set((state) => ({ isBottomPanelMaximized: !state.isBottomPanelMaximized })),
  setTheme: (theme) => set({ theme }),
  setActiveView: (activeView) => set({ activeView }),
  setConnectionMode: (connectionMode, editingConnection = null) =>
    set({ connectionMode, editingConnection, activeView: 'connections' }),
  goToCreateConnection: () =>
    set({ connectionMode: 'create', editingConnection: null, activeView: 'connections' }),
  goToEditConnection: (conn) =>
    set({ connectionMode: 'edit', editingConnection: conn, activeView: 'connections' }),
  goToListConnections: () =>
    set({ connectionMode: 'list', editingConnection: null, activeView: 'connections' }),
  setSelectedTableForDetails: (table) =>
    set({ selectedTableForDetails: table, isRightPanelOpen: !!table }),
  setIsRightPanelOpen: (isRightPanelOpen) => set({ isRightPanelOpen }),
}));
