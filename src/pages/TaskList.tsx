import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { Link } from 'react-router-dom';
import { Plus, Play, Filter, Search, Eye } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import type { TaskStatus } from '@shared/types';

export default function TaskList() {
  const { tasks, fetchTasks, startTask } = useStore();
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all');

  useEffect(() => {
    fetchTasks().then(() => setLoading(false));
  }, [fetchTasks]);

  const filteredTasks = tasks.filter(t => {
    const matchesSearch = t.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-stardust-gold"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-orbitron font-bold text-white">任务管理</h1>
          <p className="text-white/50 mt-1">管理所有行星大气模拟任务</p>
        </div>
        <Link
          to="/tasks/new"
          className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-stardust-gold to-lava-500 rounded-lg text-white font-medium hover:shadow-glow-gold transition-all"
        >
          <Plus className="w-5 h-5" />
          新建模拟
        </Link>
      </div>

      <div className="glass-card rounded-xl p-4 flex items-center gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-white/40" />
          <input
            type="text"
            placeholder="搜索任务名称..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/40 focus:outline-none focus:border-stardust-gold/50 transition-colors"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-white/50" />
          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value as TaskStatus | 'all')}
            className="px-3 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-stardust-gold/50 transition-colors"
          >
            <option value="all">全部状态</option>
            <option value="pending">待校验</option>
            <option value="meshing">网格生成</option>
            <option value="radiating">辐射传输</option>
            <option value="circulating">环流计算</option>
            <option value="spectrating">光谱合成</option>
            <option value="completed">已完成</option>
            <option value="failed">失败</option>
          </select>
        </div>
      </div>

      <div className="glass-card rounded-xl overflow-hidden">
        <table className="w-full">
          <thead className="bg-white/5">
            <tr className="text-left text-white/70 text-sm">
              <th className="px-6 py-4 font-medium">任务名称</th>
              <th className="px-6 py-4 font-medium">恒星类型</th>
              <th className="px-6 py-4 font-medium">半径/质量</th>
              <th className="px-6 py-4 font-medium">状态</th>
              <th className="px-6 py-4 font-medium">进度</th>
              <th className="px-6 py-4 font-medium">创建者</th>
              <th className="px-6 py-4 font-medium">创建时间</th>
              <th className="px-6 py-4 font-medium">操作</th>
            </tr>
          </thead>
          <tbody className="text-sm divide-y divide-white/5">
            {filteredTasks.map((task) => (
              <tr key={task.id} className="hover:bg-white/5 transition-colors">
                <td className="px-6 py-4">
                  <Link to={`/tasks/${task.id}`} className="text-white hover:text-stardust-gold font-medium">
                    {task.name}
                  </Link>
                  {task.escapeCount >= 3 && (
                    <span className="ml-2 px-2 py-0.5 text-xs bg-lava-500/20 text-lava-400 rounded">高危</span>
                  )}
                </td>
                <td className="px-6 py-4 text-white/70">{task.params.starType}型星</td>
                <td className="px-6 py-4 text-white/70">
                  {task.params.radius.toFixed(2)} R⊕ / {task.params.mass.toFixed(2)} M⊕
                </td>
                <td className="px-6 py-4"><StatusBadge status={task.status} /></td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <div className="w-24 h-2 bg-white/10 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-stardust-gold to-lava-500 rounded-full"
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>
                    <span className="text-white/50 text-xs w-10">{task.progress}%</span>
                  </div>
                </td>
                <td className="px-6 py-4 text-white/70">
                  {task.createdBy === 'u001' ? '张博士后' : '陈研究员'}
                </td>
                <td className="px-6 py-4 text-white/50">
                  {new Date(task.createdAt).toLocaleDateString()}
                </td>
                <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    {task.status === 'pending' && (
                      <button
                        onClick={() => startTask(task.id)}
                        className="p-1.5 rounded-lg bg-habitable-500/20 text-habitable-400 hover:bg-habitable-500/30 transition-colors"
                        title="启动模拟"
                      >
                        <Play className="w-4 h-4" />
                      </button>
                    )}
                    <Link
                      to={`/tasks/${task.id}`}
                      className="p-1.5 rounded-lg bg-ice-500/20 text-ice-400 hover:bg-ice-500/30 transition-colors"
                      title="查看详情"
                    >
                      <Eye className="w-4 h-4" />
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {filteredTasks.length === 0 && (
          <div className="py-12 text-center text-white/50">
            没有找到匹配的任务
          </div>
        )}
      </div>
    </div>
  );
}
