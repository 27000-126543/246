import type { PlanetParams, HabitabilityRecommendation, SimulationResults } from '../../shared/types';

const PLANET_DATABASE: { name: string; params: PlanetParams }[] = [
  {
    name: 'TRAPPIST-1e',
    params: {
      radius: 0.92,
      mass: 0.69,
      stellarRadiation: 0.65,
      rotationPeriod: 24.5,
      atmosphere: { composition: { N2: 0.78, O2: 0.21, CO2: 0.004, H2O: 0.006 }, surfacePressure: 1.05 },
      starType: 'M',
    },
  },
  {
    name: 'Kepler-452b',
    params: {
      radius: 1.6,
      mass: 5.0,
      stellarRadiation: 1.1,
      rotationPeriod: 30.2,
      atmosphere: { composition: { N2: 0.72, O2: 0.25, CO2: 0.01, H2O: 0.02 }, surfacePressure: 1.2 },
      starType: 'G',
    },
  },
  {
    name: 'LHS 1140 b',
    params: {
      radius: 1.4,
      mass: 6.38,
      stellarRadiation: 0.43,
      rotationPeriod: 24.7,
      atmosphere: { composition: { N2: 0.65, CO2: 0.3, O2: 0.03, H2O: 0.02 }, surfacePressure: 0.85 },
      starType: 'M',
    },
  },
  {
    name: 'TOI-700 d',
    params: {
      radius: 1.1,
      mass: 1.72,
      stellarRadiation: 0.35,
      rotationPeriod: 37.4,
      atmosphere: { composition: { N2: 0.8, CO2: 0.15, H2O: 0.04, O2: 0.01 }, surfacePressure: 0.9 },
      starType: 'M',
    },
  },
  {
    name: 'Proxima Centauri b',
    params: {
      radius: 1.08,
      mass: 1.27,
      stellarRadiation: 0.65,
      rotationPeriod: 11.2,
      atmosphere: { composition: { N2: 0.7, O2: 0.2, CO2: 0.05, H2O: 0.05 }, surfacePressure: 0.88 },
      starType: 'M',
    },
  },
  {
    name: 'K2-18 b',
    params: {
      radius: 2.6,
      mass: 8.63,
      stellarRadiation: 0.48,
      rotationPeriod: 32.9,
      atmosphere: { composition: { H2: 0.8, He: 0.15, H2O: 0.05 }, surfacePressure: 1.5 },
      starType: 'M',
    },
  },
  {
    name: 'Gliese 667 Cc',
    params: {
      radius: 1.54,
      mass: 3.81,
      stellarRadiation: 0.58,
      rotationPeriod: 28.1,
      atmosphere: { composition: { N2: 0.75, CO2: 0.15, O2: 0.05, H2O: 0.05 }, surfacePressure: 1.1 },
      starType: 'M',
    },
  },
  {
    name: 'Kepler-186f',
    params: {
      radius: 1.17,
      mass: 1.44,
      stellarRadiation: 0.29,
      rotationPeriod: 129.9,
      atmosphere: { composition: { N2: 0.7, CO2: 0.2, O2: 0.05, H2O: 0.05 }, surfacePressure: 0.95 },
      starType: 'M',
    },
  },
];

export function computeHabitabilityScore(
  params: PlanetParams,
  results?: SimulationResults
): { score: number; factors: string[]; stage: string; confidence: number } {
  const factors: string[] = [];
  let score = 50;
  let confidence = 0.5;

  const { radius, mass, stellarRadiation, rotationPeriod, atmosphere, starType } = params;

  const surfaceGravity = mass / (radius * radius);

  if (surfaceGravity >= 0.5 && surfaceGravity <= 2.0) {
    score += 10;
    factors.push('表面重力适宜');
    confidence += 0.1;
  } else if (surfaceGravity > 2.0) {
    score -= 5;
    factors.push('重力偏高');
  } else {
    score -= 10;
    factors.push('重力偏低，大气逃逸风险高');
  }

  if (stellarRadiation >= 0.3 && stellarRadiation <= 1.5) {
    score += 15;
    factors.push('位于宜居带内');
    confidence += 0.15;
    if (stellarRadiation >= 0.6 && stellarRadiation <= 1.1) {
      score += 5;
      factors.push('恒星辐射适中');
    }
  } else if (stellarRadiation > 1.5) {
    score -= 15;
    factors.push('恒星辐射过强，温室效应失控风险');
  } else {
    score -= 10;
    factors.push('恒星辐射偏弱，可能全球冰冻');
  }

  if (rotationPeriod >= 10 && rotationPeriod <= 60) {
    score += 8;
    factors.push('自转周期适宜');
    confidence += 0.05;
  } else if (rotationPeriod > 100) {
    score -= 10;
    factors.push('自转过慢，昼夜温差过大');
  }

  if (atmosphere.surfacePressure >= 0.5 && atmosphere.surfacePressure <= 2.0) {
    score += 10;
    factors.push('大气压强适宜');
    confidence += 0.1;
  } else if (atmosphere.surfacePressure > 5) {
    score -= 15;
    factors.push('大气压过高，超级温室效应');
  }

  const co2Level = atmosphere.composition.CO2 || 0;
  const o2Level = atmosphere.composition.O2 || 0;
  const h2oLevel = atmosphere.composition.H2O || 0;

  if (co2Level >= 0.001 && co2Level <= 0.05) {
    score += 5;
    factors.push('CO2浓度适中，温室效应稳定');
  }

  if (o2Level >= 0.15 && o2Level <= 0.3) {
    score += 8;
    factors.push('氧气浓度支持复杂生命');
    confidence += 0.1;
  }

  if (h2oLevel >= 0.001 && h2oLevel <= 0.05) {
    score += 5;
    factors.push('水蒸气含量适宜，降水循环稳定');
  }

  if (starType === 'M') {
    score -= 5;
    factors.push('M型星，需关注耀斑活动');
    confidence -= 0.05;
  } else if (starType === 'G') {
    score += 5;
    factors.push('G型星，恒星活动温和');
    confidence += 0.05;
  } else if (starType === 'K') {
    score += 3;
    factors.push('K型星，寿命长且稳定');
  }

  if (results) {
    const avgTemp = results.globalData.avgTemperature;
    if (avgTemp >= 250 && avgTemp <= 320) {
      score += 10;
      factors.push('模拟平均温度支持液态水');
      confidence += 0.1;
    }

    const escapeRate = results.globalData.totalEscapeRate;
    if (escapeRate < 1e-6) {
      score += 5;
      factors.push('大气逸散率低，大气层稳定');
    } else if (escapeRate > 1e-4) {
      score -= 10;
      factors.push('大气逸散率高，大气层难以长期维持');
    }
  }

  score = Math.max(0, Math.min(100, score));
  confidence = Math.max(0.3, Math.min(0.98, confidence));

  let stage: string;
  if (score >= 80) {
    stage = '稳定宜居期';
  } else if (score >= 65) {
    stage = '早期宜居期';
  } else if (score >= 50) {
    stage = '演化过渡期';
  } else {
    stage = '宜居候选';
  }

  return { score: Math.round(score * 10) / 10, factors, stage, confidence: Math.round(confidence * 100) / 100 };
}

export function generateRecommendations(
  historicalResults?: Map<string, SimulationResults>
): HabitabilityRecommendation[] {
  const recommendations: HabitabilityRecommendation[] = PLANET_DATABASE.map((planet) => {
    const results = historicalResults?.get(planet.name);
    const { score, factors, stage, confidence } = computeHabitabilityScore(planet.params, results);

    return {
      planetId: 'planet_' + Math.random().toString(36).substr(2, 9),
      planetName: planet.name,
      habitabilityScore: score,
      evolutionStage: stage,
      confidence,
      factors,
      params: planet.params,
    };
  });

  recommendations.sort((a, b) => b.habitabilityScore - a.habitabilityScore);

  return recommendations;
}

export { PLANET_DATABASE };
