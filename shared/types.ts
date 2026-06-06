export interface PlanetParams {
  radius: number;
  mass: number;
  stellarRadiation: number;
  rotationPeriod: number;
  atmosphere: {
    composition: Record<string, number>;
    surfacePressure: number;
  };
  starType: 'M' | 'K' | 'G' | 'F' | 'A' | 'B';
}

export type TaskStatus = 'pending' | 'validating' | 'meshing' | 'radiating' | 'circulating' | 'spectrating' | 'completed' | 'failed' | 'rollback';

export interface SimulationMetrics {
  temperatureGradient: number[];
  windSpeed: number[];
  escapeRate: number[];
  instabilityIndex: number;
}

export interface Warning {
  id: string;
  level: 'info' | 'warning' | 'critical';
  message: string;
  timestamp: string;
  reviewed: boolean;
  reviewedBy?: string;
}

export interface ApprovalRecord {
  postdocCheck: {
    status: 'pending' | 'approved' | 'rejected';
    comment?: string;
    checkedBy?: string;
    checkedAt?: string;
  };
  chiefApproval: {
    status: 'pending' | 'approved' | 'rejected';
    comment?: string;
    approvedBy?: string;
    approvedAt?: string;
  };
  pushedToObservation: boolean;
}

export interface SimulationTask {
  id: string;
  name: string;
  params: PlanetParams;
  status: TaskStatus;
  progress: number;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  metrics?: SimulationMetrics;
  warnings: Warning[];
  approval: ApprovalRecord;
  escapeCount: number;
  results?: SimulationResults;
}

export interface SimulationResults {
  temperatureDistribution: number[][];
  windField: { u: number[][]; v: number[][] };
  thermalSpectrum: { wavelength: number[]; flux: number[] };
  albedoCurve: { time: number[]; albedo: number[] };
  globalData: {
    avgTemperature: number;
    maxTemperature: number;
    minTemperature: number;
    avgWindSpeed: number;
    totalEscapeRate: number;
  };
}

export interface HabitabilityRecommendation {
  planetId: string;
  planetName: string;
  habitabilityScore: number;
  evolutionStage: string;
  confidence: number;
  factors: string[];
  params: PlanetParams;
}

export interface PerformanceStats {
  completionRate: number;
  avgTemperatureDeviation: number;
  spectralFidelity: number;
  dailyTasks: { date: string; count: number }[];
  atmosphereRadar: {
    temperature: number;
    pressure: number;
    windSpeed: number;
    escapeRate: number;
    stability: number;
    radiation: number;
  };
  totalTasks: number;
  completedTasks: number;
  runningTasks: number;
  failedTasks: number;
}

export interface SystemThresholds {
  instability: number;
  escapeRate: number;
  temperatureGradient: number;
}

export interface User {
  id: string;
  name: string;
  role: 'postdoc' | 'chief' | 'lead' | 'member';
  email: string;
}

export const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: '待校验',
  validating: '参数校验',
  meshing: '网格生成',
  radiating: '辐射传输',
  circulating: '环流计算',
  spectrating: '光谱合成',
  completed: '已完成',
  failed: '失败',
  rollback: '异常回退',
};

export const STATUS_COLORS: Record<TaskStatus, string> = {
  pending: 'bg-ice-500',
  validating: 'bg-ice-500',
  meshing: 'bg-stardust-gold',
  radiating: 'bg-stardust-gold',
  circulating: 'bg-stardust-gold',
  spectrating: 'bg-stardust-gold',
  completed: 'bg-habitable-500',
  failed: 'bg-red-500',
  rollback: 'bg-lava-500',
};
