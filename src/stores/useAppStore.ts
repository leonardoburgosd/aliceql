import { create } from 'zustand';

interface AppLayoutState {
  sidebarWidth: number;
  bottomPanelHeight: number;
  isBottomPanelMaximized: boolean;
  theme: 'dark' | 'light';

  // Actions
  setSidebarWidth: (width: number) => void;
  setBottomPanelHeight: (height: number) => void;
  toggleBottomPanelMaximized: () => void;
  setTheme: (theme: 'dark' | 'light') => void;
}

export const useAppStore = create<AppLayoutState>((set) => ({
  sidebarWidth: 280,
  bottomPanelHeight: 320,
  isBottomPanelMaximized: false,
  theme: 'dark',

  setSidebarWidth: (sidebarWidth) => set({ sidebarWidth }),
  setBottomPanelHeight: (bottomPanelHeight) => set({ bottomPanelHeight }),
  toggleBottomPanelMaximized: () =>
    set((state) => ({ isBottomPanelMaximized: !state.isBottomPanelMaximized })),
  setTheme: (theme) => set({ theme }),
}));

