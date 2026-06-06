import { NavLink, useLocation } from 'react-router-dom';
import { LayoutDashboard, ListTodo, Sparkles, BarChart3, Settings, Globe2, AlertTriangle } from 'lucide-react';
import { useStore } from '../store/useStore';

const navItems = [
  { path: '/', icon: LayoutDashboard, label: '工作台' },
  { path: '/tasks', icon: ListTodo, label: '任务管理' },
  { path: '/recommendation', icon: Sparkles, label: '宜居推荐' },
  { path: '/dashboard', icon: BarChart3, label: '性能看板' },
  { path: '/settings', icon: Settings, label: '系统设置' },
];

export default function Sidebar() {
  const location = useLocation();
  const { paused } = useStore();

  return (
    <div className="w-64 h-screen glass-card border-r border-ice-400/10 flex flex-col z-10">
      <div className="p-6 border-b border-ice-400/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-stardust-gold to-lava-500 flex items-center justify-center">
            <Globe2 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-orbitron font-bold text-lg text-white">ExoSim</h1>
            <p className="text-xs text-white/50">大气环流模拟平台</p>
          </div>
        </div>
      </div>

      {paused && (
        <div className="mx-4 mt-4 p-3 rounded-lg bg-lava-500/20 border border-lava-500/40 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-lava-400 flex-shrink-0" />
          <p className="text-xs text-lava-300">新任务已暂停</p>
        </div>
      )}

      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-all duration-200 ${
                isActive
                  ? 'bg-gradient-to-r from-stardust-gold/20 to-transparent text-stardust-gold border-l-2 border-stardust-gold'
                  : 'text-white/60 hover:text-white hover:bg-white/5'
              }`}
            >
              <item.icon className="w-5 h-5" />
              <span className="font-medium">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-ice-400/10">
        <div className="flex items-center gap-3 p-3 rounded-lg bg-white/5">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-habitable-400 to-ice-500 flex items-center justify-center">
            <span className="text-sm font-semibold text-white">张</span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">张博士后</p>
            <p className="text-xs text-white/50">研究员</p>
          </div>
        </div>
      </div>
    </div>
  );
}
