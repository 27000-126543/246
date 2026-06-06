import { useState } from 'react';
import { useStore } from '../store/useStore';
import { useNavigate } from 'react-router-dom';
import { Upload, Save, X, FileText } from 'lucide-react';
import type { PlanetParams } from '@shared/types';

const presetTemplates: { name: string; params: Partial<PlanetParams> }[] = [
  {
    name: '类地行星模板',
    params: {
      radius: 1.0,
      mass: 1.0,
      stellarRadiation: 1.0,
      rotationPeriod: 24,
      starType: 'G',
      atmosphere: { composition: { N2: 0.78, O2: 0.21, Ar: 0.009, CO2: 0.0004 }, surfacePressure: 1.0 },
    },
  },
  {
    name: '超级地球模板',
    params: {
      radius: 1.6,
      mass: 5.0,
      stellarRadiation: 0.8,
      rotationPeriod: 36,
      starType: 'K',
      atmosphere: { composition: { N2: 0.7, O2: 0.15, CO2: 0.1 }, surfacePressure: 1.5 },
    },
  },
  {
    name: 'M型红矮星行星模板',
    params: {
      radius: 1.1,
      mass: 1.3,
      stellarRadiation: 0.3,
      rotationPeriod: 72,
      starType: 'M',
      atmosphere: { composition: { N2: 0.8, CO2: 0.15, H2O: 0.04 }, surfacePressure: 0.9 },
    },
  },
];

const starTypes = ['M', 'K', 'G', 'F', 'A', 'B'] as const;
const gasOptions = ['N2', 'O2', 'CO2', 'H2O', 'CH4', 'Ar', 'He'];

export default function NewTask() {
  const navigate = useNavigate();
  const { createTask, paused } = useStore();
  const [name, setName] = useState('');
  const [params, setParams] = useState<PlanetParams>({
    radius: 1.0,
    mass: 1.0,
    stellarRadiation: 1.0,
    rotationPeriod: 24,
    atmosphere: {
      composition: { N2: 0.78, O2: 0.21, CO2: 0.0004 },
      surfacePressure: 1.0,
    },
    starType: 'G',
  });
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const applyTemplate = (template: typeof presetTemplates[0]) => {
    setParams(template.params as PlanetParams);
    setSelectedTemplate(template.name);
    if (!name) setName(template.name.replace('模板', '') + '-' + Date.now().toString(36));
  };

  const updateComposition = (gas: string, value: number) => {
    setParams(p => ({
      ...p,
      atmosphere: {
        ...p.atmosphere,
        composition: { ...p.atmosphere.composition, [gas]: value },
      },
    }));
  };

  const removeGas = (gas: string) => {
    const newComp = { ...params.atmosphere.composition };
    delete newComp[gas];
    setParams(p => ({
      ...p,
      atmosphere: { ...p.atmosphere, composition: newComp },
    }));
  };

  const handleSubmit = async () => {
    if (!name.trim()) return;
    const task = await createTask(name, params);
    if (task) navigate(`/tasks/${task.id}`);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const data = JSON.parse(event.target?.result as string);
          if (data.name) setName(data.name);
          if (data.params) setParams(data.params);
        } catch (e) {
          alert('文件格式错误，请上传有效的 JSON 配置文件');
        }
      };
      reader.readAsText(file);
    }
  };

  const totalComp = Object.values(params.atmosphere.composition).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-orbitron font-bold text-white">新建模拟任务</h1>
          <p className="text-white/50 mt-1">配置行星参数，启动大气环流模拟</p>
        </div>
        {paused && (
          <div className="px-4 py-2 bg-lava-500/20 border border-lava-500/40 rounded-lg text-lava-300 text-sm">
            系统已暂停新任务提交
          </div>
        )}
      </div>

      <div className="glass-card rounded-xl p-6">
        <h2 className="text-lg font-semibold text-white mb-4">快速模板</h2>
        <div className="grid grid-cols-3 gap-4">
          {presetTemplates.map((tpl) => (
            <button
              key={tpl.name}
              onClick={() => applyTemplate(tpl)}
              className={`p-4 rounded-lg border text-left transition-all ${
                selectedTemplate === tpl.name
                  ? 'border-stardust-gold/50 bg-stardust-gold/10'
                  : 'border-white/10 bg-white/5 hover:border-white/20'
              }`}
            >
              <p className="font-medium text-white">{tpl.name}</p>
              <p className="text-xs text-white/50 mt-1">
                {tpl.params.starType}型星 · {tpl.params.radius} R⊕
              </p>
            </button>
          ))}
        </div>
      </div>

      <div className="glass-card rounded-xl p-6">
        <div
          className={`border-2 border-dashed rounded-xl p-8 text-center transition-colors ${
            dragActive ? 'border-stardust-gold/50 bg-stardust-gold/5' : 'border-white/10 hover:border-white/20'
          }`}
          onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const file = e.dataTransfer.files[0];
            if (file) {
              const reader = new FileReader();
              reader.onload = (event) => {
                try {
                  const data = JSON.parse(event.target?.result as string);
                  if (data.name) setName(data.name);
                  if (data.params) setParams(data.params);
                } catch (e) {}
              };
              reader.readAsText(file);
            }
          }}
        >
          <Upload className="w-10 h-10 text-white/40 mx-auto mb-3" />
          <p className="text-white/70">拖拽参数文件到此处，或</p>
          <label className="inline-block mt-2">
            <span className="px-4 py-2 bg-white/10 rounded-lg text-white hover:bg-white/15 cursor-pointer transition-colors">
              <FileText className="w-4 h-4 inline mr-2" />
              选择文件
            </span>
            <input type="file" accept=".json" className="hidden" onChange={handleFileUpload} />
          </label>
          <p className="text-xs text-white/40 mt-2">支持 JSON 格式的参数配置文件</p>
        </div>
      </div>

      <div className="glass-card rounded-xl p-6 space-y-6">
        <div>
          <label className="block text-white/70 text-sm mb-2">任务名称</label>
          <input
            type="text"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder="请输入任务名称"
            className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white placeholder-white/40 focus:outline-none focus:border-stardust-gold/50 transition-colors"
          />
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className="block text-white/70 text-sm mb-2">行星半径 (地球半径)</label>
            <input
              type="number"
              step="0.1"
              value={params.radius}
              onChange={e => setParams(p => ({ ...p, radius: parseFloat(e.target.value) || 0 }))}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-stardust-gold/50 transition-colors"
            />
          </div>
          <div>
            <label className="block text-white/70 text-sm mb-2">行星质量 (地球质量)</label>
            <input
              type="number"
              step="0.1"
              value={params.mass}
              onChange={e => setParams(p => ({ ...p, mass: parseFloat(e.target.value) || 0 }))}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-stardust-gold/50 transition-colors"
            />
          </div>
          <div>
            <label className="block text-white/70 text-sm mb-2">恒星辐射 (太阳常数倍数)</label>
            <input
              type="number"
              step="0.1"
              value={params.stellarRadiation}
              onChange={e => setParams(p => ({ ...p, stellarRadiation: parseFloat(e.target.value) || 0 }))}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-stardust-gold/50 transition-colors"
            />
          </div>
          <div>
            <label className="block text-white/70 text-sm mb-2">自转周期 (小时)</label>
            <input
              type="number"
              step="1"
              value={params.rotationPeriod}
              onChange={e => setParams(p => ({ ...p, rotationPeriod: parseFloat(e.target.value) || 0 }))}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-stardust-gold/50 transition-colors"
            />
          </div>
          <div>
            <label className="block text-white/70 text-sm mb-2">恒星类型</label>
            <select
              value={params.starType}
              onChange={e => setParams(p => ({ ...p, starType: e.target.value as PlanetParams['starType'] }))}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-stardust-gold/50 transition-colors"
            >
              {starTypes.map(s => (
                <option key={s} value={s}>{s}型星</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-white/70 text-sm mb-2">表面压强 (bar)</label>
            <input
              type="number"
              step="0.1"
              value={params.atmosphere.surfacePressure}
              onChange={e => setParams(p => ({
                ...p,
                atmosphere: { ...p.atmosphere, surfacePressure: parseFloat(e.target.value) || 0 },
              }))}
              className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-lg text-white focus:outline-none focus:border-stardust-gold/50 transition-colors"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="text-white/70 text-sm">大气成分</label>
            <span className={`text-xs ${Math.abs(totalComp - 1) > 0.01 ? 'text-lava-400' : 'text-habitable-400'}`}>
              总计: {(totalComp * 100).toFixed(1)}%
            </span>
          </div>
          <div className="space-y-3">
            {Object.entries(params.atmosphere.composition).map(([gas, value]) => (
              <div key={gas} className="flex items-center gap-3">
                <span className="w-16 text-white/70 text-sm">{gas}</span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={value}
                  onChange={e => updateComposition(gas, parseFloat(e.target.value))}
                  className="flex-1 accent-stardust-gold"
                />
                <span className="w-16 text-right text-white/70 text-sm">{(value * 100).toFixed(1)}%</span>
                <button
                  onClick={() => removeGas(gas)}
                  className="p-1 text-white/40 hover:text-lava-400 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-2">
              {gasOptions.filter(g => !(g in params.atmosphere.composition)).map(gas => (
                <button
                  key={gas}
                  onClick={() => updateComposition(gas, 0.01)}
                  className="px-3 py-1 text-xs bg-white/5 border border-white/10 rounded-full text-white/60 hover:border-stardust-gold/30 hover:text-white transition-colors"
                >
                  + {gas}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="flex justify-end gap-3">
        <button
          onClick={() => navigate('/tasks')}
          className="px-6 py-2.5 bg-white/5 border border-white/10 rounded-lg text-white hover:bg-white/10 transition-colors"
        >
          取消
        </button>
        <button
          onClick={handleSubmit}
          disabled={!name.trim() || paused}
          className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-stardust-gold to-lava-500 rounded-lg text-white font-medium hover:shadow-glow-gold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Save className="w-5 h-5" />
          创建任务
        </button>
      </div>
    </div>
  );
}
