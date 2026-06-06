import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import ReactECharts from 'echarts-for-react';
import { BarChart3, TrendingUp, Target, AlertTriangle } from 'lucide-react';

export default function PerformanceBoard() {
  const { stats, fetchStats } = useStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats().then(() => setLoading(false));
  }, [fetchStats]);

  if (loading || !stats) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-stardust-gold"></div>
      </div>
    );
  }

  const radarOption = {
    tooltip: {},
    radar: {
      indicator: [
        { name: '温度适宜', max: 100 },
        { name: '压强合理', max: 100 },
        { name: '风速稳定', max: 100 },
        { name: '逸散率低', max: 100 },
        { name: '成分稳定', max: 100 },
        { name: '辐射平衡', max: 100 },
      ],
      shape: 'polygon',
      splitNumber: 4,
      axisName: {
        color: 'rgba(255,255,255,0.6)',
        fontSize: 10,
      },
      splitLine: {
        lineStyle: { color: 'rgba(255,255,255,0.1)' },
      },
      splitArea: {
        areaStyle: { color: ['rgba(255,255,255,0.02)', 'rgba(255,255,255,0.05)'] },
      },
      axisLine: {
        lineStyle: { color: 'rgba(255,255,255,0.1)' },
      },
    },
    series: [{
      type: 'radar',
      data: [{
        value: [
          stats.atmosphereRadar.temperature,
          stats.atmosphereRadar.pressure,
          stats.atmosphereRadar.windSpeed,
          stats.atmosphereRadar.escapeRate,
          stats.atmosphereRadar.stability,
          stats.atmosphereRadar.radiation,
        ],
        name: '大气定性评分',
        areaStyle: {
          color: {
            type: 'radial',
            x: 0.5, y: 0.5, r: 0.5,
            colorStops: [
              { offset: 0, color: 'rgba(212, 175, 55, 0.4)' },
              { offset: 1, color: 'rgba(212, 175, 55, 0.05)' },
            ],
          },
        },
        lineStyle: { color: '#D4AF37', width: 2 },
        itemStyle: { color: '#D4AF37' },
      }],
    }],
  };

  const dailyOption = {
    tooltip: { trigger: 'axis' },
    grid: { left: '3%', right: '4%', bottom: '3%', containLabel: true },
    xAxis: {
      type: 'category',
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
      type: 'bar',
      data: stats.dailyTasks.slice(-14).map(d => d.count),
      itemStyle: {
        color: {
          type: 'linear',
          x: 0, y: 0, x2: 0, y2: 1,
          colorStops: [
            { offset: 0, color: '#D4AF37' },
            { offset: 1, color: '#FF6B35' },
          ],
        },
        borderRadius: [4, 4, 0, 0],
      },
    }],
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-orbitron font-bold text-white">性能统计看板</h1>
        <p className="text-white/50 mt-1">每日自动统计模拟完成率与质量指标</p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/50 text-sm">任务完成率</p>
              <p className="text-3xl font-orbitron font-bold text-habitable-400 mt-2">
                {stats.completionRate.toFixed(1)}%
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-habitable-500/20 flex items-center justify-center">
              <TrendingUp className="w-6 h-6 text-habitable-400" />
            </div>
          </div>
          <div className="mt-3 w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-habitable-500 rounded-full"
              style={{ width: `${stats.completionRate}%` }}
            />
          </div>
        </div>

        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/50 text-sm">平均温度偏差</p>
              <p className="text-3xl font-orbitron font-bold text-ice-400 mt-2">
                {stats.avgTemperatureDeviation.toFixed(1)} K
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-ice-500/20 flex items-center justify-center">
              <Target className="w-6 h-6 text-ice-400" />
            </div>
          </div>
          <p className="text-xs text-white/40 mt-3">目标: {'<'} 3.0 K</p>
        </div>

        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/50 text-sm">光谱吻合度</p>
              <p className="text-3xl font-orbitron font-bold text-stardust-gold mt-2">
                {stats.spectralFidelity.toFixed(1)}%
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-stardust-gold/20 flex items-center justify-center">
              <BarChart3 className="w-6 h-6 text-stardust-gold" />
            </div>
          </div>
          <p className="text-xs text-white/40 mt-3">目标: {'>'} 90%</p>
        </div>

        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white/50 text-sm">总任务数</p>
              <p className="text-3xl font-orbitron font-bold text-white mt-2">
                {stats.totalTasks}
              </p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-white/10 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-lava-400" />
            </div>
          </div>
          <div className="flex gap-3 mt-3 text-xs">
            <span className="text-habitable-400">完成 {stats.completedTasks}</span>
            <span className="text-stardust-gold">运行 {stats.runningTasks}</span>
            <span className="text-lava-400">失败 {stats.failedTasks}</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2 glass-card rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4">每日任务完成趋势</h3>
          <div className="h-72">
            <ReactECharts option={dailyOption} style={{ height: '100%' }} />
          </div>
        </div>

        <div className="glass-card rounded-xl p-6">
          <h3 className="text-lg font-semibold text-white mb-4">大气定性雷达图</h3>
          <div className="h-72">
            <ReactECharts option={radarOption} style={{ height: '100%' }} />
          </div>
        </div>
      </div>

      <div className="glass-card rounded-xl p-6">
        <h3 className="text-lg font-semibold text-white mb-4">月度任务热力日历</h3>
        <div className="grid grid-cols-7 gap-2">
          {['一', '二', '三', '四', '五', '六', '日'].map(day => (
            <div key={day} className="text-center text-xs text-white/40 py-2">{day}</div>
          ))}
          {Array.from({ length: 35 }, (_, i) => {
            const dayOffset = i - 2;
            const taskCount = dayOffset >= 0 && dayOffset < 30 ? stats.dailyTasks[dayOffset]?.count || 0 : 0;
            const intensity = Math.min(taskCount / 5, 1);
            return (
              <div
                key={i}
                className={`aspect-square rounded-lg flex items-center justify-center text-xs ${
                  dayOffset >= 0 && dayOffset < 30
                    ? intensity > 0.6 ? 'bg-habitable-500/60 text-white' :
                      intensity > 0.3 ? 'bg-habitable-500/30 text-white/80' :
                      intensity > 0 ? 'bg-habitable-500/15 text-white/60' :
                      'bg-white/5 text-white/30'
                    : 'bg-transparent'
                }`}
              >
                {dayOffset >= 0 && dayOffset < 30 ? dayOffset + 1 : ''}
              </div>
            );
          })}
        </div>
        <div className="flex items-center justify-end gap-2 mt-4 text-xs text-white/50">
          <span>少</span>
          <div className="w-4 h-4 rounded bg-white/5" />
          <div className="w-4 h-4 rounded bg-habitable-500/15" />
          <div className="w-4 h-4 rounded bg-habitable-500/30" />
          <div className="w-4 h-4 rounded bg-habitable-500/60" />
          <span>多</span>
        </div>
      </div>
    </div>
  );
}
