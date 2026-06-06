import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { Save, AlertTriangle, Settings as SettingsIcon, Bell, Shield } from 'lucide-react';

export default function Settings() {
  const { thresholds, fetchThresholds, updateThresholds, setPaused, paused } = useStore();
  const [localThresholds, setLocalThresholds] = useState(thresholds);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchThresholds().then(() => setLoading(false));
  }, [fetchThresholds]);

  useEffect(() => {
    setLocalThresholds(thresholds);
  }, [thresholds]);

  const handleSave = async () => {
    setSaving(true);
    await updateThresholds(localThresholds);
    setTimeout(() => setSaving(false), 1000);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-stardust-gold"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div>
        <h1 className="text-2xl font-orbitron font-bold text-white">系统设置</h1>
        <p className="text-white/50 mt-1">配置系统阈值与预警参数</p>
      </div>

      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-lava-500/20 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5 text-lava-400" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">预警阈值配置</h3>
            <p className="text-sm text-white/50">配置模拟过程中的预警触发条件</p>
          </div>
        </div>

        <div className="space-y-6">
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-white/70 text-sm">热力潮汐不稳定性阈值</label>
              <span className="text-stardust-gold font-mono">{localThresholds.instability.toFixed(2)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={localThresholds.instability}
              onChange={e => setLocalThresholds(t => ({ ...t, instability: parseFloat(e.target.value) }))}
              className="w-full accent-stardust-gold"
            />
            <p className="text-xs text-white/40 mt-1">当不稳定性指数超过此值时触发预警</p>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-white/70 text-sm">大气逸散率阈值 (kg/s)</label>
              <span className="text-stardust-gold font-mono">{localThresholds.escapeRate.toExponential(1)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="0.0001"
              step="0.000005"
              value={localThresholds.escapeRate}
              onChange={e => setLocalThresholds(t => ({ ...t, escapeRate: parseFloat(e.target.value) }))}
              className="w-full accent-stardust-gold"
            />
            <p className="text-xs text-white/40 mt-1">当大气逸散率超过此值时触发预警</p>
          </div>

          <div>
            <div className="flex justify-between items-center mb-2">
              <label className="text-white/70 text-sm">温度梯度阈值 (K/km)</label>
              <span className="text-stardust-gold font-mono">{localThresholds.temperatureGradient.toFixed(1)}</span>
            </div>
            <input
              type="range"
              min="0"
              max="30"
              step="0.5"
              value={localThresholds.temperatureGradient}
              onChange={e => setLocalThresholds(t => ({ ...t, temperatureGradient: parseFloat(e.target.value) }))}
              className="w-full accent-stardust-gold"
            />
            <p className="text-xs text-white/40 mt-1">当垂直温度梯度超过此值时触发预警</p>
          </div>
        </div>

        <button
          onClick={handleSave}
          disabled={saving}
          className="mt-6 flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-stardust-gold to-lava-500 rounded-lg text-white font-medium hover:shadow-glow-gold transition-all disabled:opacity-50"
        >
          <Save className="w-4 h-4" />
          {saving ? '保存中...' : '保存配置'}
        </button>
      </div>

      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-lava-500/20 flex items-center justify-center">
            <Shield className="w-5 h-5 text-lava-400" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">紧急控制</h3>
            <p className="text-sm text-white/50">系统级别的紧急操作</p>
          </div>
        </div>

        <div className="p-4 rounded-lg bg-lava-500/10 border border-lava-500/30">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-white font-medium">暂停新任务提交</p>
              <p className="text-sm text-white/50 mt-1">当同一行星连续三次出现大气逃逸失控时自动触发</p>
            </div>
            <button
              onClick={() => setPaused(!paused)}
              className={`relative w-14 h-7 rounded-full transition-colors ${
                paused ? 'bg-lava-500' : 'bg-white/20'
              }`}
            >
              <span className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-transform ${
                paused ? 'left-8' : 'left-1'
              }`} />
            </button>
          </div>
          {paused && (
            <p className="mt-3 text-xs text-lava-300 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              当前系统已暂停新任务提交
            </p>
          )}
        </div>
      </div>

      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-ice-500/20 flex items-center justify-center">
            <Bell className="w-5 h-5 text-ice-400" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">通知配置</h3>
            <p className="text-sm text-white/50">配置预警通知的接收方式</p>
          </div>
        </div>

        <div className="space-y-4">
          {[
            { label: '邮件通知', desc: '重要预警通过邮件发送', enabled: true },
            { label: '站内消息', desc: '所有消息推送到站内收件箱', enabled: true },
            { label: '浏览器推送', desc: '浏览器桌面通知', enabled: false },
          ].map((item, i) => (
            <div key={i} className="flex items-center justify-between p-3 rounded-lg bg-white/5">
              <div>
                <p className="text-white/80">{item.label}</p>
                <p className="text-xs text-white/50">{item.desc}</p>
              </div>
              <div className={`w-10 h-6 rounded-full flex items-center px-0.5 cursor-pointer ${
                item.enabled ? 'bg-habitable-500' : 'bg-white/20'
              }`}>
                <div className={`w-5 h-5 rounded-full bg-white transition-transform ${
                  item.enabled ? 'translate-x-4' : 'translate-x-0'
                }`} />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="glass-card rounded-xl p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">
            <SettingsIcon className="w-5 h-5 text-white/60" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-white">系统信息</h3>
            <p className="text-sm text-white/50">当前系统配置与版本</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 text-sm">
          <div className="p-3 rounded-lg bg-white/5">
            <p className="text-white/50">系统版本</p>
            <p className="text-white mt-1">ExoSim v1.0.0</p>
          </div>
          <div className="p-3 rounded-lg bg-white/5">
            <p className="text-white/50">辐射模型</p>
            <p className="text-white mt-1">SBDART v2.0</p>
          </div>
          <div className="p-3 rounded-lg bg-white/5">
            <p className="text-white/50">环流模式</p>
            <p className="text-white mt-1">GCM 3D</p>
          </div>
          <div className="p-3 rounded-lg bg-white/5">
            <p className="text-white/50">光谱分辨率</p>
            <p className="text-white mt-1">R = 1000</p>
          </div>
        </div>
      </div>
    </div>
  );
}
