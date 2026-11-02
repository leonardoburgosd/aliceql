import {
  Hexagon,
  GitBranch,
  Layers,
  FileText,
  Play,
  MessageSquare,
  Code2,
  LayoutGrid,
  Sliders,
  Flag,
  Terminal,
  Settings,
  Sun,
  Moon,
} from 'lucide-react';
import { useAppStore, MainViewType } from '../../stores/useAppStore';
import { cn } from '../../utils/cn';

export function ActivityBar() {
  const activeView = useAppStore((s) => s.activeView);
  const setActiveView = useAppStore((s) => s.setActiveView);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  const navItems: { id: MainViewType | string; icon: any; title: string; viewTarget?: MainViewType }[] = [
    { id: 'home', icon: Hexagon, title: 'Inicio' },
    { id: 'git', icon: GitBranch, title: 'Relaciones' },
    { id: 'diagram', icon: Layers, title: 'Diagrama de Esquema', viewTarget: 'diagram' },
    { id: 'docs', icon: FileText, title: 'Documentación' },
    { id: 'editor', icon: Code2, title: 'Editor SQL', viewTarget: 'editor' },
    { id: 'run', icon: Play, title: 'Ejecutar Consulta' },
    { id: 'chat', icon: MessageSquare, title: 'Asistente SQL' },
    { id: 'table', icon: LayoutGrid, title: 'Visor de Datos', viewTarget: 'table' },
  ];

  return (
    <aside className="w-13 h-full border-r border-[#e2e8f0] dark:border-[#2b364c] bg-white dark:bg-[#181f2c] flex flex-col items-center justify-between py-3 select-none shrink-0 z-30 transition-colors">
      {/* Top Logo and Main Nav Icons */}
      <div className="flex flex-col items-center gap-4 w-full">
        {/* Custom Logo matching DesignInspiration.png (two rounded pills in purple/teal) */}
        <div className="w-8 h-8 rounded-lg flex flex-col justify-center items-center gap-1 cursor-pointer mb-1 hover:scale-105 transition-transform">
          <div className="w-5 h-1.5 bg-[#7c3aed] rounded-full self-start ml-1" />
          <div className="w-4 h-1.5 bg-[#6366f1] rounded-full self-end mr-1" />
        </div>

        {/* Navigation Items */}
        <div className="flex flex-col items-center gap-2 w-full px-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = item.viewTarget ? activeView === item.viewTarget : false;

            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.viewTarget) {
                    setActiveView(item.viewTarget);
                  }
                }}
                title={item.title}
                className={cn(
                  'w-9 h-9 rounded-xl flex items-center justify-center transition-all cursor-pointer relative',
                  isActive
                    ? 'bg-[#ede9fe] text-[#7c3aed] dark:bg-[#7c3aed]/20 dark:text-[#a78bfa] font-semibold'
                    : 'text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] hover:text-[#0f172a] dark:hover:text-white'
                )}
              >
                <Icon className="w-4.5 h-4.5 stroke-[1.75]" />
                {isActive && (
                  <span className="absolute -left-2 top-2.5 bottom-2.5 w-1 bg-[#7c3aed] rounded-r-full" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Utility Icons */}
      <div className="flex flex-col items-center gap-2 w-full px-2">
        <button
          onClick={toggleTheme}
          title={theme === 'light' ? 'Cambiar a Modo Oscuro' : 'Cambiar a Modo Claro'}
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] hover:text-[#0f172a] dark:hover:text-white transition-colors cursor-pointer"
        >
          {theme === 'light' ? <Moon className="w-4.5 h-4.5" /> : <Sun className="w-4.5 h-4.5" />}
        </button>

        <button
          title="Sliders"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] transition-colors cursor-pointer"
        >
          <Sliders className="w-4 h-4" />
        </button>

        <button
          title="Flags"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] transition-colors cursor-pointer"
        >
          <Flag className="w-4 h-4" />
        </button>

        <button
          title="Terminal / Drawer"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] transition-colors cursor-pointer"
        >
          <Terminal className="w-4 h-4" />
        </button>

        <button
          title="Configuración"
          className="w-9 h-9 rounded-xl flex items-center justify-center text-[#64748b] dark:text-[#94a3b8] hover:bg-[#f1f5f9] dark:hover:bg-[#222b3d] transition-colors cursor-pointer mt-1"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>
    </aside>
  );
}

