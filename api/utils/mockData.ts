import type { PlanetParams, SimulationTask, SimulationResults, SimulationMetrics, Warning, HabitabilityRecommendation, PerformanceStats } from '@shared/types';

export function generateId(): string {
  return 'id_' + Math.random().toString(36).substr(2, 9);
}

export function generateTemperatureDistribution(): number[][] {
  const rows = 36;
  const cols = 72;
  const data: number[][] = [];
  for (let i = 0; i < rows; i++) {
    const row: number[] = [];
    const lat = (i / rows) * 180 - 90;
    const baseTemp = 288 - Math.abs(lat) * 0.8;
    for (let j = 0; j < cols; j++) {
      const lon = (j / cols) * 360 - 180;
      const seasonal = Math.sin((lon + Date.now() / 100000) * Math.PI / 180) * 5;
      const noise = (Math.random() - 0.5) * 4;
      row.push(Math.round((baseTemp + seasonal + noise) * 100) / 100);
    }
    data.push(row);
  }
  return data;
}

export function generateWindField() {
  const rows = 36;
  const cols = 72;
  const u: number[][] = [];
  const v: number[][] = [];
  for (let i = 0; i < rows; i++) {
    const uRow: number[] = [];
    const vRow: number[] = [];
    const lat = (i / rows) * 180 - 90;
    for (let j = 0; j < cols; j++) {
      const lon = (j / cols) * 360 - 180;
      uRow.push(Math.round((Math.sin(lat * Math.PI / 180) * 30 + Math.random() * 10 - 5) * 100) / 100);
      vRow.push(Math.round((Math.cos(lon * Math.PI / 180) * 20 + Math.random() * 8 - 4) * 100) / 100);
    }
    u.push(uRow);
    v.push(vRow);
  }
  return { u, v };
}

export function generateThermalSpectrum() {
  const wavelength: number[] = [];
  const flux: number[] = [];
  for (let w = 0.5; w <= 20; w += 0.1) {
    wavelength.push(Math.round(w * 100) / 100);
    const peak = 10;
    const blackbody = Math.pow(w, -5) / (Math.exp(14388 / (w * 288)) - 1);
    const normalized = blackbody / 500;
    const noise = (Math.random() - 0.5) * 0.02;
    const absorption = w > 5 && w < 7 ? 0.3 : w > 13 && w < 16 ? 0.25 : 0;
    flux.push(Math.max(0.01, Math.round((normalized - absorption + noise) * 1000) / 1000));
  }
  return { wavelength, flux };
}

export function generateAlbedoCurve() {
  const time: number[] = [];
  const albedo: number[] = [];
  for (let t = 0; t < 365; t += 7) {
    time.push(t);
    const base = 0.3;
    const seasonal = Math.sin(t * Math.PI / 180) * 0.05;
    const cloudVariation = (Math.random() - 0.5) * 0.03;
    albedo.push(Math.round((base + seasonal + cloudVariation) * 1000) / 1000);
  }
  return { time, albedo };
}

export function generateMetrics(): SimulationMetrics {
  return {
    temperatureGradient: Array.from({ length: 20 }, () => Math.random() * 15 + 2),
    windSpeed: Array.from({ length: 20 }, () => Math.random() * 60 + 5),
    escapeRate: Array.from({ length: 20 }, () => Math.random() * 2e-5 + 1e-7),
    instabilityIndex: Math.random() * 1.2,
  };
}

export function generateWarnings(taskId: string): Warning[] {
  const warnings: Warning[] = [];
  if (Math.random() > 0.5) {
    warnings.push({
      id: generateId(),
      level: 'info',
      message: '自适应网格已优化，分辨率提升至 1°×1°',
      timestamp: new Date().toISOString(),
      reviewed: true,
      reviewedBy: 'u001',
    });
  }
  if (Math.random() > 0.7) {
    warnings.push({
      id: generateId(),
      level: 'warning',
      message: '热力潮汐不稳定性指数接近阈值 (0.75/0.8)',
      timestamp: new Date(Date.now() - 3600000).toISOString(),
      reviewed: false,
    });
  }
  if (Math.random() > 0.9) {
    warnings.push({
      id: generateId(),
      level: 'critical',
      message: '上层大气逸散率异常升高，建议复核辐射参数',
      timestamp: new Date(Date.now() - 7200000).toISOString(),
      reviewed: false,
    });
  }
  return warnings;
}

export function generateMockTasks(): SimulationTask[] {
  const planetNames = ['Kepler-452b', 'Proxima Centauri b', 'TRAPPIST-1e', 'LHS 1140 b', 'K2-18 b', 'TOI-700 d', 'Gliese 667 Cc'];
  const statuses: SimulationTask['status'][] = ['pending', 'meshing', 'radiating', 'circulating', 'completed', 'completed', 'failed'];
  const starTypes: PlanetParams['starType'][] = ['M', 'K', 'G', 'F', 'M', 'K', 'M'];

  return planetNames.map((name, i) => {
    const status = statuses[i];
    const params: PlanetParams = {
      radius: 0.8 + Math.random() * 1.5,
      mass: 0.5 + Math.random() * 3,
      stellarRadiation: 0.3 + Math.random() * 1.5,
      rotationPeriod: 12 + Math.random() * 48,
      atmosphere: {
        composition: {
          N2: 0.5 + Math.random() * 0.3,
          O2: 0.1 + Math.random() * 0.2,
          CO2: 0.01 + Math.random() * 0.1,
          H2O: 0.001 + Math.random() * 0.05,
        },
        surfacePressure: 0.5 + Math.random() * 2,
      },
      starType: starTypes[i],
    };

    const now = new Date();
    const task: SimulationTask = {
      id: generateId(),
      name,
      params,
      status,
      progress: status === 'completed' ? 100 : status === 'failed' ? 45 : Math.floor(Math.random() * 80),
      createdAt: new Date(now.getTime() - i * 86400000).toISOString(),
      updatedAt: new Date(now.getTime() - i * 3600000).toISOString(),
      createdBy: ['u001', 'u004', 'u001', 'u004', 'u001', 'u004', 'u001'][i],
      warnings: generateWarnings(generateId()),
      approval: {
        postdocCheck: {
          status: status === 'completed' ? (i % 3 === 0 ? 'approved' : i % 3 === 1 ? 'pending' : 'rejected') : 'pending',
          comment: i % 3 === 0 ? '模型校验通过，参数合理' : i % 3 === 2 ? '边界条件设置需要调整' : undefined,
          checkedBy: 'u001',
          checkedAt: status === 'completed' ? new Date(now.getTime() - i * 1800000).toISOString() : undefined,
        },
        chiefApproval: {
          status: status === 'completed' && i % 3 === 0 ? (i < 3 ? 'approved' : 'pending') : 'pending',
          comment: i < 3 ? '确认通过，可推送观测提案' : undefined,
          approvedBy: 'u002',
          approvedAt: i < 3 ? new Date(now.getTime() - i * 900000).toISOString() : undefined,
        },
        pushedToObservation: i < 2,
      },
      escapeCount: Math.floor(Math.random() * 3),
    };

    if (status === 'completed') {
      task.results = {
        temperatureDistribution: generateTemperatureDistribution(),
        windField: generateWindField(),
        thermalSpectrum: generateThermalSpectrum(),
        albedoCurve: generateAlbedoCurve(),
        globalData: {
          avgTemperature: 250 + Math.random() * 60,
          maxTemperature: 300 + Math.random() * 50,
          minTemperature: 180 + Math.random() * 40,
          avgWindSpeed: 15 + Math.random() * 25,
          totalEscapeRate: 1e-7 + Math.random() * 1e-5,
        },
      };
      task.metrics = generateMetrics();
    } else if (status !== 'failed' && status !== 'pending') {
      task.metrics = generateMetrics();
    }

    return task;
  });
}

export function generateRecommendations(): HabitabilityRecommendation[] {
  return [
    {
      planetId: generateId(),
      planetName: 'TRAPPIST-1e',
      habitabilityScore: 87.5,
      evolutionStage: '稳定宜居期',
      confidence: 0.92,
      factors: ['表面温度适宜', '液态水存在可能', '大气成分稳定', '恒星活动温和'],
      params: {
        radius: 0.92,
        mass: 0.69,
        stellarRadiation: 0.65,
        rotationPeriod: 24.5,
        atmosphere: { composition: { N2: 0.78, O2: 0.21, CO2: 0.004 }, surfacePressure: 1.05 },
        starType: 'M',
      },
    },
    {
      planetId: generateId(),
      planetName: 'Kepler-452b',
      habitabilityScore: 82.3,
      evolutionStage: '早期宜居期',
      confidence: 0.85,
      factors: ['位于宜居带中心', '岩石行星特征', '温室效应适中'],
      params: {
        radius: 1.6,
        mass: 5.0,
        stellarRadiation: 1.1,
        rotationPeriod: 30.2,
        atmosphere: { composition: { N2: 0.72, O2: 0.25, CO2: 0.01 }, surfacePressure: 1.2 },
        starType: 'G',
      },
    },
    {
      planetId: generateId(),
      planetName: 'LHS 1140 b',
      habitabilityScore: 78.9,
      evolutionStage: '演化过渡期',
      confidence: 0.78,
      factors: ['质量适中', '大气厚度足够', '需关注恒星耀斑影响'],
      params: {
        radius: 1.4,
        mass: 6.38,
        stellarRadiation: 0.43,
        rotationPeriod: 24.7,
        atmosphere: { composition: { N2: 0.65, CO2: 0.3, O2: 0.03 }, surfacePressure: 0.85 },
        starType: 'M',
      },
    },
    {
      planetId: generateId(),
      planetName: 'TOI-700 d',
      habitabilityScore: 75.1,
      evolutionStage: '宜居候选',
      confidence: 0.73,
      factors: ['潮汐锁定可能', '温度梯度大', '需进一步模拟验证'],
      params: {
        radius: 1.1,
        mass: 1.72,
        stellarRadiation: 0.35,
        rotationPeriod: 37.4,
        atmosphere: { composition: { N2: 0.8, CO2: 0.15, H2O: 0.04 }, surfacePressure: 0.9 },
        starType: 'M',
      },
    },
  ];
}

export function generatePerformanceStats(): PerformanceStats {
  const dailyTasks = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 86400000);
    dailyTasks.push({
      date: date.toISOString().split('T')[0],
      count: Math.floor(Math.random() * 5) + 1,
    });
  }

  return {
    completionRate: 82.5,
    avgTemperatureDeviation: 2.3,
    spectralFidelity: 94.7,
    dailyTasks,
    atmosphereRadar: {
      temperature: 78,
      pressure: 85,
      windSpeed: 72,
      escapeRate: 68,
      stability: 81,
      radiation: 76,
    },
    totalTasks: 156,
    completedTasks: 129,
    runningTasks: 12,
    failedTasks: 15,
  };
}
