import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { ArrowLeft, Play, Download, AlertTriangle, CheckCircle, Clock, User, Thermometer, Wind, CloudRain, Eye, XCircle, RefreshCw } from 'lucide-react';
import StatusBadge from '../components/StatusBadge';
import TemperatureMap from '../components/visualization/TemperatureMap';
import ThermalSpectrum from '../components/visualization/ThermalSpectrum';
import AlbedoCurve from '../components/visualization/AlbedoCurve';
import type { TaskStatus, Warning, SimulationMetrics } from '@shared/types';
import ReactECharts from 'echarts-for-react';

const statusFlow: TaskStatus[] = ['pending', 'validating', 'meshing', 'radiating', 'circulating', 'spectrating', 'completed'];

const statusIcons: Record<string, any> = {
  pending: Clock,
  validating: Eye,
  meshing: Thermometer,
  radiating: Thermometer,
  circulating: Wind,
  spectrating: CloudRain,
  completed: CheckCircle,
};

export default function TaskDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentTask, fetchTask, startTask, approvePostdoc, approveChief, reviewWarning, currentUser } = useStore();
  const [loading, setLoading] = useState(true);
  const [postdocComment, setPostdocComment] = useState('');
  const [chiefComment, setChiefComment] = useState('');
  const [activeTab, setActiveTab] = useState<'overview' | 'visualization' | 'approval'>('overview');
  const [liveMetrics, setLiveMetrics] = useState<SimulationMetrics | null>(null);
  const [notifications, setNotifications] = useState<{ message: string; level: string; timestamp: string }[]>([]);
  const wsRef = useRef<WebSocket | null>(null);
  const metricsIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const fetchMetrics = useCallback(async () => {
    if (!id) return;
    try {
      const res = await fetch(`/api/tasks/${id}/metrics`);
      if (res.ok) {
        const data = await res.json();
        setLiveMetrics(data);
      }
    } catch (e) {
      console.error('Failed to fetch metrics:', e);
    }
  }, [id]);

  useEffect(() => {
    if (id) fetchTask(id).then(() => setLoading(false));
  }, [id, fetchTask]);

  useEffect(() => {
    if (!currentTask || currentTask.status === 'completed' || currentTask.status === 'failed') return;
    const interval = setInterval(() => {
      if (id) fetchTask(id);
    }, 3000);
    return () => clearInterval(interval);
  }, [id, currentTask?.status, fetchTask]);

  useEffect(() => {
    if (!currentTask || currentTask.status === 'completed' || currentTask.status === 'failed' || currentTask.status === 'pending') {
      if (metricsIntervalRef.current) {
        clearInterval(metricsIntervalRef.current);
        metricsIntervalRef.current = null;
      }
      return;
    }

    fetchMetrics();
    metricsIntervalRef.current = setInterval(fetchMetrics, 2000);

    return () => {
      if (metricsIntervalRef.current) {
        clearInterval(metricsIntervalRef.current);
      }
    };
  }, [currentTask?.status, fetchMetrics]);

  useEffect(() => {
    if (!id) return;

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'subscribe', taskId: id }));
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'metrics') {
            setLiveMetrics(message.data);
          } else if (message.type === 'warning') {
            fetchTask(id);
          } else if (message.type === 'notification') {
            setNotifications(prev => [message.data, ...prev].slice(0, 10));
          }
        } catch (e) {
          console.error('WebSocket message parse error:', e);
        }
      };

      ws.onerror = (error) => {
        console.log('WebSocket connection error, falling back to polling');
      };

      return () => {
        ws.close();
      };
    } catch (e) {
      console.log('WebSocket not supported, using polling only');
    }
  }, [id, fetchTask]);

  if (loading || !currentTask) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-stardust-gold"></div>
      </div>
    );
  }

  const currentStatusIndex = statusFlow.indexOf(currentTask.status);
  const displayMetrics = liveMetrics || currentTask.metrics;

  const metricsChartOption = displayMetrics ? {
    tooltip: { trigger: 'axis' },
    legend: {
      data: ['温度梯度', '风速', '逸散率'],
      textStyle: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
      top: 0,
    },
    grid: { left: '5%', right: '5%', top: '15%', bottom: '10%' },
    xAxis: {
      type: 'category',
      data: displayMetrics.temperatureGradient.map((_, i) => i + 1),
      axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
      axisLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
    },
    yAxis: [
      {
        type: 'value',
        name: '温度梯度/风速',
        nameTextStyle: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
        axisLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.05)' } },
      },
      {
        type: 'value',
        name: '逸散率',
        nameTextStyle: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.1)' } },
        axisLabel: { color: 'rgba(255,255,255,0.5)', fontSize: 10 },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: '温度梯度',
        type: 'line',
        smooth: true,
        data: displayMetrics.temperatureGradient,
        lineStyle: { color: '#FF6B35' },
        itemStyle: { color: '#FF6B35' },
      },
      {
        name: '风速',
        type: 'line',
        smooth: true,
        data: displayMetrics.windSpeed,
        lineStyle: { color: '#4FC3F7' },
        itemStyle: { color: '#4FC3F7' },
      },
      {
        name: '逸散率',
        type: 'line',
        smooth: true,
        yAxisIndex: 1,
        data: displayMetrics.escapeRate,
        lineStyle: { color: '#D4AF37' },
        itemStyle: { color: '#D4AF37' },
      },
    ],
  } : {};

  const handleExport = () => {
    window.open(`/api/tasks/${id}/export`, '_blank');
  };

  const handleReviewWarning = (warningId: string) => {
    if (id) reviewWarning(id, warningId);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate('/tasks')}
            className="p-2 rounded-lg bg-white/5 hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-white/70" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-orbitron font-bold text-white">{currentTask.name}</h1>
              <StatusBadge status={currentTask.status} />
              {currentTask.escapeCount >= 3 && (
                <span className="px-2 py-1 text-xs bg-lava-500/20 text-lava-400 rounded border border-lava-500/30">
                  逃逸失控 × {currentTask.escapeCount}
                </span>
              )}
            </div>
            <p className="text-white/50 mt-1">
              创建于 {new Date(currentTask.createdAt).toLocaleString()}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {currentTask.status === 'pending' && (
            <button
              onClick={() => id && startTask(id)}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-habitable-500 to-ice-500 rounded-lg text-white font-medium hover:shadow-glow-blue transition-all"
            >
              <Play className="w-4 h-4" />
              启动模拟
            </button>
          )}
          {currentTask.results && (
            <button
              onClick={handleExport}
              className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-white hover:bg-white/10 transition-colors"
            >
              <Download className="w-4 h-4" />
              导出数据
            </button>
          )}
        </div>
      </div>

      <div className="glass-card rounded-xl p-6">
        <h3 className="text-sm font-medium text-white/70 mb-4">模拟进度</h3>
        <div className="flex items-center relative">
          {statusFlow.map((status, index) => {
            const Icon = statusIcons[status] || Clock;
            const isDone = currentStatusIndex > index;
            const isCurrent = currentStatusIndex === index;
            
            return (
              <div key={status} className="flex-1 relative">
                <div className="flex flex-col items-center">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center z-10 ${
                    isDone ? 'bg-habitable-500 text-white' :
                    isCurrent ? 'bg-stardust-gold text-white animate-pulse' :
                    'bg-white/10 text-white/40'
                  }`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className={`text-xs mt-2 ${isCurrent ? 'text-stardust-gold' : isDone ? 'text-white/70' : 'text-white/40'}`}>
                    {status === 'pending' ? '待校验' :
                     status === 'validating' ? '参数校验' :
                     status === 'meshing' ? '网格生成' :
                     status === 'radiating' ? '辐射传输' :
                     status === 'circulating' ? '环流计算' :
                     status === 'spectrating' ? '光谱合成' : '完成'}
                  </span>
                </div>
                {index < statusFlow.length - 1 && (
                  <div className={`absolute top-5 left-1/2 w-full h-0.5 -translate-y-1/2 ${
                    isDone ? 'bg-habitable-500' : 'bg-white/10'
                  }`} />
                )}
              </div>
            );
          })}
        </div>
        <div className="mt-6">
          <div className="flex justify-between text-sm mb-2">
            <span className="text-white/50">总体进度</span>
            <span className="text-stardust-gold font-medium">{currentTask.progress}%</span>
          </div>
          <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-stardust-gold to-lava-500 rounded-full transition-all duration-500"
              style={{ width: `${currentTask.progress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex gap-2 border-b border-white/10">
        {(['overview', 'visualization', 'approval'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab
                ? 'border-stardust-gold text-stardust-gold'
                : 'border-transparent text-white/50 hover:text-white'
            }`}
          >
            {tab === 'overview' ? '概览与监控' : tab === 'visualization' ? '结果可视化' : '审批流程'}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-3 gap-6">
          <div className="col-span-2 space-y-6">
            <div className="glass-card rounded-xl p-6">
              <h3 className="text-lg font-semibold text-white mb-4">行星参数</h3>
              <div className="grid grid-cols-3 gap-4">
                <div className="p-3 rounded-lg bg-white/5">
                  <p className="text-xs text-white/50">半径</p>
                  <p className="text-lg font-semibold text-white mt-1">{currentTask.params.radius.toFixed(2)} <span className="text-sm text-white/50">R⊕</span></p>
                </div>
                <div className="p-3 rounded-lg bg-white/5">
                  <p className="text-xs text-white/50">质量</p>
                  <p className="text-lg font-semibold text-white mt-1">{currentTask.params.mass.toFixed(2)} <span className="text-sm text-white/50">M⊕</span></p>
                </div>
                <div className="p-3 rounded-lg bg-white/5">
                  <p className="text-xs text-white/50">恒星辐射</p>
                  <p className="text-lg font-semibold text-white mt-1">{currentTask.params.stellarRadiation.toFixed(2)} <span className="text-sm text-white/50">S⊕</span></p>
                </div>
                <div className="p-3 rounded-lg bg-white/5">
                  <p className="text-xs text-white/50">自转周期</p>
                  <p className="text-lg font-semibold text-white mt-1">{currentTask.params.rotationPeriod.toFixed(1)} <span className="text-sm text-white/50">小时</span></p>
                </div>
                <div className="p-3 rounded-lg bg-white/5">
                  <p className="text-xs text-white/50">恒星类型</p>
                  <p className="text-lg font-semibold text-white mt-1">{currentTask.params.starType} <span className="text-sm text-white/50">型星</span></p>
                </div>
                <div className="p-3 rounded-lg bg-white/5">
                  <p className="text-xs text-white/50">表面压强</p>
                  <p className="text-lg font-semibold text-white mt-1">{currentTask.params.atmosphere.surfacePressure.toFixed(2)} <span className="text-sm text-white/50">bar</span></p>
                </div>
              </div>
              <div className="mt-4 p-3 rounded-lg bg-white/5">
                <p className="text-xs text-white/50 mb-2">大气成分</p>
                <div className="flex flex-wrap gap-2">
                  {Object.entries(currentTask.params.atmosphere.composition).map(([gas, value]) => (
                    <span key={gas} className="px-2.5 py-1 bg-space-700/50 rounded-full text-xs text-white/70">
                      {gas}: {(value * 100).toFixed(1)}%
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {currentTask.metrics && (
              <div className="glass-card rounded-xl p-6">
                <h3 className="text-lg font-semibold text-white mb-4">实时指标监控</h3>
                <div className="h-64">
                  <ReactECharts option={metricsChartOption} style={{ height: '100%' }} />
                </div>
              </div>
            )}

            {currentTask.results && (
              <div className="glass-card rounded-xl p-6">
                <h3 className="text-lg font-semibold text-white mb-4">全球统计</h3>
                <div className="grid grid-cols-5 gap-4">
                  <div className="text-center">
                    <p className="text-xs text-white/50">平均温度</p>
                    <p className="text-xl font-semibold text-stardust-gold mt-1">
                      {currentTask.results.globalData.avgTemperature.toFixed(1)} K
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-white/50">最高温度</p>
                    <p className="text-xl font-semibold text-lava-400 mt-1">
                      {currentTask.results.globalData.maxTemperature.toFixed(1)} K
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-white/50">最低温度</p>
                    <p className="text-xl font-semibold text-ice-400 mt-1">
                      {currentTask.results.globalData.minTemperature.toFixed(1)} K
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-white/50">平均风速</p>
                    <p className="text-xl font-semibold text-white mt-1">
                      {currentTask.results.globalData.avgWindSpeed.toFixed(1)} m/s
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-white/50">总逸散率</p>
                    <p className="text-xl font-semibold text-habitable-400 mt-1">
                      {currentTask.results.globalData.totalEscapeRate.toExponential(2)}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div className="glass-card rounded-xl p-6">
              <h3 className="text-lg font-semibold text-white mb-4">预警日志</h3>
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {currentTask.warnings.length === 0 ? (
                  <p className="text-center text-white/40 py-8 text-sm">暂无预警信息</p>
                ) : (
                  currentTask.warnings.map((w: Warning) => (
                    <div
                      key={w.id}
                      className={`p-3 rounded-lg border ${
                        w.level === 'critical' ? 'bg-lava-500/10 border-lava-500/30' :
                        w.level === 'warning' ? 'bg-stardust-gold/10 border-stardust-gold/30' :
                        'bg-ice-500/10 border-ice-500/30'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        {w.level === 'critical' ? (
                          <AlertTriangle className="w-4 h-4 text-lava-400 flex-shrink-0 mt-0.5" />
                        ) : w.level === 'warning' ? (
                          <AlertTriangle className="w-4 h-4 text-stardust-gold flex-shrink-0 mt-0.5" />
                        ) : (
                          <AlertTriangle className="w-4 h-4 text-ice-400 flex-shrink-0 mt-0.5" />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-white/80">{w.message}</p>
                          <p className="text-xs text-white/40 mt-1">
                            {new Date(w.timestamp).toLocaleString()}
                          </p>
                        </div>
                        {!w.reviewed && currentUser.role === 'lead' && (
                          <button
                            onClick={() => handleReviewWarning(w.id)}
                            className="text-xs px-2 py-1 bg-white/10 rounded text-white/60 hover:bg-white/20 transition-colors"
                          >
                            复核
                          </button>
                        )}
                        {w.reviewed && (
                          <span className="text-xs text-habitable-400">已复核</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="glass-card rounded-xl p-6">
              <h3 className="text-lg font-semibold text-white mb-4">审批状态</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-lg bg-white/5">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      currentTask.approval.postdocCheck.status === 'approved' ? 'bg-habitable-500/20' :
                      currentTask.approval.postdocCheck.status === 'rejected' ? 'bg-red-500/20' :
                      'bg-white/10'
                    }`}>
                      <User className={`w-4 h-4 ${
                        currentTask.approval.postdocCheck.status === 'approved' ? 'text-habitable-400' :
                        currentTask.approval.postdocCheck.status === 'rejected' ? 'text-red-400' :
                        'text-white/40'
                      }`} />
                    </div>
                    <div>
                      <p className="text-sm text-white">博士后校验</p>
                      <p className="text-xs text-white/50">张博士后</p>
                    </div>
                  </div>
                  {currentTask.approval.postdocCheck.status === 'approved' ? (
                    <span className="text-habitable-400 text-sm flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" /> 通过
                    </span>
                  ) : currentTask.approval.postdocCheck.status === 'rejected' ? (
                    <span className="text-red-400 text-sm flex items-center gap-1">
                      <XCircle className="w-4 h-4" /> 驳回
                    </span>
                  ) : (
                    <span className="text-white/40 text-sm">待处理</span>
                  )}
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-white/5">
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${
                      currentTask.approval.chiefApproval.status === 'approved' ? 'bg-habitable-500/20' :
                      currentTask.approval.chiefApproval.status === 'rejected' ? 'bg-red-500/20' :
                      'bg-white/10'
                    }`}>
                      <User className={`w-4 h-4 ${
                        currentTask.approval.chiefApproval.status === 'approved' ? 'text-habitable-400' :
                        currentTask.approval.chiefApproval.status === 'rejected' ? 'text-red-400' :
                        'text-white/40'
                      }`} />
                    </div>
                    <div>
                      <p className="text-sm text-white">首席科学家确认</p>
                      <p className="text-xs text-white/50">李首席</p>
                    </div>
                  </div>
                  {currentTask.approval.chiefApproval.status === 'approved' ? (
                    <span className="text-habitable-400 text-sm flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" /> 通过
                    </span>
                  ) : currentTask.approval.chiefApproval.status === 'rejected' ? (
                    <span className="text-red-400 text-sm flex items-center gap-1">
                      <XCircle className="w-4 h-4" /> 驳回
                    </span>
                  ) : (
                    <span className="text-white/40 text-sm">待处理</span>
                  )}
                </div>

                {currentTask.approval.pushedToObservation && (
                  <div className="p-3 rounded-lg bg-habitable-500/10 border border-habitable-500/30 text-center">
                    <p className="text-sm text-habitable-400">✓ 已推送至观测提案系统</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'visualization' && currentTask.results && (
        <div className="space-y-6">
          <div className="glass-card rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4">全球温度分布</h3>
            <TemperatureMap results={currentTask.results} />
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div className="glass-card rounded-xl p-6">
              <h3 className="text-lg font-semibold text-white mb-4">热辐射光谱</h3>
              <ThermalSpectrum results={currentTask.results} />
            </div>
            <div className="glass-card rounded-xl p-6">
              <h3 className="text-lg font-semibold text-white mb-4">反照率变化曲线</h3>
              <AlbedoCurve results={currentTask.results} />
            </div>
          </div>
        </div>
      )}

      {activeTab === 'approval' && (
        <div className="grid grid-cols-2 gap-6">
          <div className="glass-card rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4">博士后校验</h3>
            {currentTask.approval.postdocCheck.status !== 'pending' && (
              <div className="mb-4 p-4 rounded-lg bg-white/5">
                <div className="flex items-center gap-2 mb-2">
                  {currentTask.approval.postdocCheck.status === 'approved' ? (
                    <CheckCircle className="w-5 h-5 text-habitable-400" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-400" />
                  )}
                  <span className={currentTask.approval.postdocCheck.status === 'approved' ? 'text-habitable-400' : 'text-red-400'}>
                    {currentTask.approval.postdocCheck.status === 'approved' ? '已通过' : '已驳回'}
                  </span>
                </div>
                {currentTask.approval.postdocCheck.comment && (
                  <p className="text-sm text-white/70">意见: {currentTask.approval.postdocCheck.comment}</p>
                )}
                <p className="text-xs text-white/40 mt-2">
                  操作人: {currentTask.approval.postdocCheck.checkedBy === 'u001' ? '张博士后' : '未知'}
                </p>
              </div>
            )}
            {currentTask.status === 'completed' && currentTask.approval.postdocCheck.status === 'pending' && currentUser.role === 'postdoc' && (
              <div className="space-y-4">
                <textarea
                  value={postdocComment}
                  onChange={e => setPostdocComment(e.target.value)}
                  placeholder="填写校验意见..."
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/40 focus:outline-none focus:border-stardust-gold/50 transition-colors resize-none h-24"
                />
                <div className="flex gap-3">
                  <button
                    onClick={() => id && approvePostdoc(id, 'approved', postdocComment)}
                    className="flex-1 py-2.5 bg-habitable-500/20 border border-habitable-500/30 rounded-lg text-habitable-400 font-medium hover:bg-habitable-500/30 transition-colors"
                  >
                    通过校验
                  </button>
                  <button
                    onClick={() => id && approvePostdoc(id, 'rejected', postdocComment)}
                    className="flex-1 py-2.5 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 font-medium hover:bg-red-500/30 transition-colors"
                  >
                    驳回
                  </button>
                </div>
              </div>
            )}
            {currentTask.status !== 'completed' && (
              <p className="text-center text-white/40 py-8">请等待模拟完成后进行校验</p>
            )}
          </div>

          <div className="glass-card rounded-xl p-6">
            <h3 className="text-lg font-semibold text-white mb-4">首席科学家确认</h3>
            {currentTask.approval.chiefApproval.status !== 'pending' && (
              <div className="mb-4 p-4 rounded-lg bg-white/5">
                <div className="flex items-center gap-2 mb-2">
                  {currentTask.approval.chiefApproval.status === 'approved' ? (
                    <CheckCircle className="w-5 h-5 text-habitable-400" />
                  ) : (
                    <XCircle className="w-5 h-5 text-red-400" />
                  )}
                  <span className={currentTask.approval.chiefApproval.status === 'approved' ? 'text-habitable-400' : 'text-red-400'}>
                    {currentTask.approval.chiefApproval.status === 'approved' ? '已确认' : '已驳回'}
                  </span>
                </div>
                {currentTask.approval.chiefApproval.comment && (
                  <p className="text-sm text-white/70">意见: {currentTask.approval.chiefApproval.comment}</p>
                )}
                <p className="text-xs text-white/40 mt-2">
                  操作人: {currentTask.approval.chiefApproval.approvedBy === 'u002' ? '李首席科学家' : '未知'}
                </p>
              </div>
            )}
            {currentTask.approval.postdocCheck.status === 'approved' && currentTask.approval.chiefApproval.status === 'pending' && currentUser.role === 'chief' && (
              <div className="space-y-4">
                <textarea
                  value={chiefComment}
                  onChange={e => setChiefComment(e.target.value)}
                  placeholder="填写确认意见..."
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/40 focus:outline-none focus:border-stardust-gold/50 transition-colors resize-none h-24"
                />
                <div className="flex gap-3">
                  <button
                    onClick={() => id && approveChief(id, 'approved', chiefComment)}
                    className="flex-1 py-2.5 bg-habitable-500/20 border border-habitable-500/30 rounded-lg text-habitable-400 font-medium hover:bg-habitable-500/30 transition-colors"
                  >
                    确认通过
                  </button>
                  <button
                    onClick={() => id && approveChief(id, 'rejected', chiefComment)}
                    className="flex-1 py-2.5 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 font-medium hover:bg-red-500/30 transition-colors"
                  >
                    驳回
                  </button>
                </div>
              </div>
            )}
            {currentTask.approval.postdocCheck.status !== 'approved' && (
              <p className="text-center text-white/40 py-8">请等待博士后校验通过后进行确认</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
