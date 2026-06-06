import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { Link } from 'react-router-dom';
import { Play, Plus, AlertTriangle, CheckCircle, Clock, Activity, Wind, ThermometerSun } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import ReactECharts from 'echarts-for-react';

export default function Dashboard() {
  const { tasks, fetchTasks, fetchStats, stats, startTask } = useStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchTasks(), fetchStats()]).then(() => setLoading(false));
  }, [fetchTasks, fetchStats]);

  const runningTasks = tasks.filter(t => ['meshing', 'radiating', 'circulating', 'spectrating'].includes(t.status));
  const pendingTasks = tasks.filter(t => t.status === 'pending');
  const completedTasks = tasks.filter(t => t.status === 'completed');
  const criticalWarnings = tasks.flatMap(t => t.warnings.filter(w => w.level === 'critical' && !w.reviewed));

  const chartOption = stats ? {
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
      boundaryGap: false,
      data: stats.dailyTasks.slice(-14).map(d => d.date.slice(5)),
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      axisLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
    },
    yAxis: {
      type: 'value',
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      axisLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
    },
    series: [{
      type: 'line',
      smooth: true,
      data: stats.dailyTasks.slice(-14).map(d => d.count),
      lineStyle: { color: '#D4AF37', width: 2 },
      areaStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: 'rgba(212, 175, 55, 0.3)' },
            { offset: 1, color: 'rgba(212, 175, 55, 0)' },
          ],
        },
      },
      itemStyle: { color: '#D4AF37' },
    }],
  } : {};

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
          <h1 className="text-2xl font-orbitron font-bold text-white">工作台</h1>
          <p className="text-white/50 mt-1">欢迎回来，今天也有新的行星等待探索</p>
        </div>
        <Link
          to="/tasks/new"
          className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-stardust-gold to-lava-500 rounded-lg text-white font-medium hover:shadow-glow-gold transition-all"
        >
          <Plus className="w-5 h-5" />
          新建模拟
        </Link>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-5 glass-card-hover">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/50 text-sm">运行中任务</p>
              <p className="text-3xl font-orbitron font-bold text-stardust-gold mt-2">{runningTasks.length}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-stardust-gold/20 flex items-center justify-center">
              <Activity className="w-6 h-6 text-stardust-gold animate-pulse" />
            </div>
          </div>
        </div>

        <div className="glass-card rounded-xl p-5 glass-card-hover">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/50 text-sm">待处理</p>
              <p className="text-3xl font-orbitron font-bold text-ice-400 mt-2">{pendingTasks.length}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-ice-500/20 flex items-center justify-center">
              <Clock className="w-6 h-6 text-ice-400" />
            </div>
          </div>
        </div>

        <div className="glass-card rounded-xl p-5 glass-card-hover">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/50 text-sm">已完成</p>
              <p className="text-3xl font-orbitron font-bold text-habitable-400 mt-2">{completedTasks.length}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-habitable-500/20 flex items-center justify-center">
              <CheckCircle className="w-6 h-6 text-habitable-400" />
            </div>
          </div>
        </div>

        <div className="glass-card rounded-xl p-5 glass-card-hover">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/50 text-sm">待复核预警</p>
              <p className="text-3xl font-orbitron font-bold text-lava-400 mt-2">{criticalWarnings.length}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-lava-500/20 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-lava-400" />
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 glass-card rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-lg font-semibold text-white">任务趋势</h2>
            <span className="text-sm text-white/50">近14天</span>
          </div>
          <div className="h-64">
            <ReactECharts option={chartOption} style={{ height: '100%' }} />
          </div>
        </div>

        <div className="glass-card rounded-xl p-6">
          <h2 className="text-lg font-semibold text-white mb-4">实时指标</h2>
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-white/5">
              <div className="flex items-center gap-3">
                <ThermometerSun className="w-5 h-5 text-lava-400" />
                <div className="flex-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-white/70">平均温度偏差</span>
                    <span className="text-white font-medium">{stats?.avgTemperatureDeviation.toFixed(1)} K</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-white/5">
              <div className="flex items-center gap-3">
                <Wind className="w-5 h-5 text-ice-400" />
                <div className="flex-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-white/70">光谱吻合度</span>
                    <span className="text-white font-medium">{stats?.spectralFidelity.toFixed(1)}%</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-white/5">
              <div className="flex items-center gap-3">
                <Activity className="w-5 h-5 text-habitable-400" />
                <div className="flex-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-white/70">任务完成率</span>
                    <span className="text-white font-medium">{stats?.completionRate.toFixed(1)}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-white">最近任务</h2>
          <Link to="/tasks" className="text-sm text-stardust-gold hover:underline">查看全部</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="text-left text-white/50 text-sm">
                <th className="pb-3 font-medium">任务名称</th>
                <th className="pb-3 font-medium">恒星类型</th>
                <th className="pb-3 font-medium">状态</th>
                <th className="pb-3 font-medium">进度</th>
                <th className="pb-3 font-medium">创建时间</th>
                <th className="pb-3 font-medium">操作</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {tasks.slice(0, 5).map((task) => (
                <tr key={task.id} className="border-t border-white/5 hover:bg-white/5">
                  <td className="py-3">
                    <Link to={`/tasks/${task.id}`} className="text-white hover:text-stardust-gold font-medium">
                      {task.name}
                    </Link>
                  </td>
                  <td className="py-3 text-white/70">{task.params.starType}型星</td>
                  <td className="py-3"><StatusBadge status={task.status} /></td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-24 h-2 bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-stardust-gold to-lava-500 rounded-full transition-all"
                          style={{ width: `${task.progress}%` }}
                        />
                      </div>
                      <span className="text-white/50 text-xs">{task.progress}%</span>
                    </div>
                  </td>
                  <td className="py-3 text-white/50">{new Date(task.createdAt).toLocaleDateString()}</td>
                  <td className="py-3">
                    {task.status === 'pending' && (
                      <button
                        onClick={() => startTask(task.id)}
                        className="p-1.5 rounded-lg bg-habitable-500/20 text-habitable-400 hover:bg-habitable-500/30 transition-colors"
                      >
                        <Play className="w-4 h-4" />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
