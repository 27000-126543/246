import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { Sparkles, Star, TrendingUp, Globe2, Target } from 'lucide-react';

export default function Recommendation() {
  const { recommendations, fetchRecommendations } = useStore();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRecommendations().then(() => setLoading(false));
  }, [fetchRecommendations]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-stardust-gold"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-orbitron font-bold text-white">宜居行星推荐</h1>
        <p className="text-white/50 mt-1">基于历史模拟结果的智能分析与推荐</p>
      </div>

      <div className="grid grid-cols-4 gap-4">
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-stardust-gold/20 flex items-center justify-center">
              <Globe2 className="w-5 h-5 text-stardust-gold" />
            </div>
            <div>
              <p className="text-xs text-white/50">候选行星</p>
              <p className="text-xl font-bold text-white">{recommendations.length}</p>
            </div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-habitable-500/20 flex items-center justify-center">
              <Star className="w-5 h-5 text-habitable-400" />
            </div>
            <div>
              <p className="text-xs text-white/50">高置信度</p>
              <p className="text-xl font-bold text-white">
                {recommendations.filter(r => r.confidence >= 0.8).length}
              </p>
            </div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-ice-500/20 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-ice-400" />
            </div>
            <div>
              <p className="text-xs text-white/50">稳定宜居期</p>
              <p className="text-xl font-bold text-white">
                {recommendations.filter(r => r.evolutionStage === '稳定宜居期').length}
              </p>
            </div>
          </div>
        </div>
        <div className="glass-card rounded-xl p-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-lava-500/20 flex items-center justify-center">
              <Target className="w-5 h-5 text-lava-400" />
            </div>
            <div>
              <p className="text-xs text-white/50">平均评分</p>
              <p className="text-xl font-bold text-white">
                {recommendations.length > 0 
                  ? (recommendations.reduce((a, b) => a + b.habitabilityScore, 0) / recommendations.length).toFixed(1)
                  : 0}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        {recommendations.map((rec, index) => (
          <div key={rec.planetId} className="glass-card rounded-xl p-6 glass-card-hover">
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-4">
                <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-habitable-400 to-ice-500 flex items-center justify-center flex-shrink-0">
                  <span className="text-2xl font-orbitron font-bold text-white">#{index + 1}</span>
                </div>
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-semibold text-white">{rec.planetName}</h3>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${
                      rec.evolutionStage === '稳定宜居期' ? 'bg-habitable-500/20 text-habitable-400' :
                      rec.evolutionStage === '早期宜居期' ? 'bg-ice-500/20 text-ice-400' :
                      'bg-stardust-gold/20 text-stardust-gold'
                    }`}>
                      {rec.evolutionStage}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 mt-2">
                    <div className="flex items-center gap-1">
                      <Star className="w-4 h-4 text-stardust-gold fill-stardust-gold" />
                      <span className="text-white/70 text-sm">
                        宜居评分: <span className="text-stardust-gold font-semibold">{rec.habitabilityScore}</span>
                      </span>
                    </div>
                    <span className="text-white/40 text-sm">|</span>
                    <span className="text-white/70 text-sm">
                      置信度: <span className="text-habitable-400">{(rec.confidence * 100).toFixed(0)}%</span>
                    </span>
                    <span className="text-white/40 text-sm">|</span>
                    <span className="text-white/70 text-sm">
                      恒星类型: <span className="text-ice-400">{rec.params.starType}型星</span>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    {rec.factors.map((factor, i) => (
                      <span key={i} className="px-2.5 py-1 bg-white/5 rounded-full text-xs text-white/60">
                        {factor}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="relative w-20 h-20">
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="40" cy="40" r="35" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="6" />
                    <circle
                      cx="40" cy="40" r="35" fill="none"
                      stroke={rec.habitabilityScore >= 80 ? '#26A69A' : rec.habitabilityScore >= 60 ? '#D4AF37' : '#FF6B35'}
                      strokeWidth="6"
                      strokeDasharray={`${(rec.habitabilityScore / 100) * 220} 220`}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className={`text-lg font-bold ${
                      rec.habitabilityScore >= 80 ? 'text-habitable-400' :
                      rec.habitabilityScore >= 60 ? 'text-stardust-gold' : 'text-lava-400'
                    }`}>{rec.habitabilityScore}</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-5 gap-4 mt-6 pt-4 border-t border-white/10">
              <div className="text-center">
                <p className="text-xs text-white/50">行星半径</p>
                <p className="text-white font-medium mt-1">{rec.params.radius.toFixed(2)} R⊕</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-white/50">行星质量</p>
                <p className="text-white font-medium mt-1">{rec.params.mass.toFixed(2)} M⊕</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-white/50">恒星辐射</p>
                <p className="text-white font-medium mt-1">{rec.params.stellarRadiation.toFixed(2)} S⊕</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-white/50">自转周期</p>
                <p className="text-white font-medium mt-1">{rec.params.rotationPeriod.toFixed(1)} h</p>
              </div>
              <div className="text-center">
                <p className="text-xs text-white/50">表面压强</p>
                <p className="text-white font-medium mt-1">{rec.params.atmosphere.surfacePressure.toFixed(2)} bar</p>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
