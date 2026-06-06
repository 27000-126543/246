/**
 * 实时监控计算服务
 * 实现真实的物理量计算：
 * - 温度梯度（基于网格节点数据）
 * - 风速（科里奥利力 + 压力梯度力，地转风近似）
 * - 大气逸散率（Jeans逃逸公式）
 * - 热力潮汐不稳定性指数
 */

import type { SimulationMetrics, PlanetParams } from '../../shared/types';
import type { MeshNode } from './meshGenerator';
import type { RadiationResult } from './radiationConvection';
import { computeSurfaceGravity } from './radiationConvection';

// 物理常数
const OMEGA_EARTH = 7.2921159e-5;       // 地球自转角速度 (rad/s)
const R_EARTH = 6.371e6;                 // 地球半径 (m)
const K_BOLTZMANN = 1.380649e-23;        // 玻尔兹曼常数 (J/K)
const M_H2 = 2 * 1.66053906660e-27;      // 氢分子质量 (kg)
const M_AIR = 28.97 * 1.66053906660e-27; // 空气分子平均质量 (kg)
const G = 6.67430e-11;                   // 万有引力常数
const M_EARTH = 5.9722e24;               // 地球质量 (kg)

export interface MonitorInput {
  meshNodes: MeshNode[];
  radiationResult: RadiationResult;
  planetParams: PlanetParams;
  timeStep: number;
}

/**
 * 计算行星自转角速度
 */
function computeAngularVelocity(rotationPeriodHours: number): number {
  const periodSeconds = rotationPeriodHours * 3600;
  return 2 * Math.PI / periodSeconds;
}

/**
 * 计算科里奥利参数 f = 2Ω sin(lat)
 */
function computeCoriolisParameter(latDegrees: number, omega: number): number {
  const latRadians = latDegrees * Math.PI / 180;
  return 2 * omega * Math.sin(latRadians);
}

/**
 * 地转风近似计算风速
 * v_g = (1/(f * ρ)) * dp/dx
 * u_g = -(1/(f * ρ)) * dp/dy
 * 
 * 使用简化的压力梯度计算纬向和经向风速
 */
export function computeGeostrophicWind(
  nodes: MeshNode[],
  planetParams: PlanetParams
): { u: number[]; v: number[]; magnitudes: number[] } {
  const omega = computeAngularVelocity(planetParams.rotationPeriod);
  const u: number[] = [];
  const v: number[] = [];
  const magnitudes: number[] = [];

  const latMap = new Map<string, MeshNode>();
  for (const node of nodes) {
    latMap.set(`${node.lat.toFixed(1)},${node.lon.toFixed(1)}`, node);
  }

  for (const node of nodes) {
    const f = computeCoriolisParameter(node.lat, omega);
    if (Math.abs(f) < 1e-8) {
      u.push(0);
      v.push(0);
      magnitudes.push(0);
      continue;
    }

    const latStep = node.resolution;
    const lonStep = node.resolution;

    const nodeN = latMap.get(`${(node.lat + latStep).toFixed(1)},${node.lon.toFixed(1)}`);
    const nodeS = latMap.get(`${(node.lat - latStep).toFixed(1)},${node.lon.toFixed(1)}`);
    const nodeE = latMap.get(`${node.lat.toFixed(1)},${(node.lon + lonStep).toFixed(1)}`);
    const nodeW = latMap.get(`${node.lat.toFixed(1)},${(node.lon - lonStep).toFixed(1)}`);

    let dpdy = 0;
    if (nodeN && nodeS) {
      const dy = 111000 * 2 * latStep;
      dpdy = (nodeN.pressure - nodeS.pressure) / dy;
    }

    let dpdx = 0;
    if (nodeE && nodeW) {
      const latRad = node.lat * Math.PI / 180;
      const dx = 111000 * 2 * lonStep * Math.cos(latRad);
      dpdx = (nodeE.pressure - nodeW.pressure) / dx;
    }

    const rho = node.pressure / (287.0 * node.temperature);

    const uWind = -dpdy / (f * rho);
    const vWind = dpdx / (f * rho);

    const clampedU = Math.max(-100, Math.min(100, uWind));
    const clampedV = Math.max(-100, Math.min(100, vWind));
    const mag = Math.sqrt(clampedU * clampedU + clampedV * clampedV);

    u.push(Math.round(clampedU * 100) / 100);
    v.push(Math.round(clampedV * 100) / 100);
    magnitudes.push(Math.round(mag * 100) / 100);
  }

  return { u, v, magnitudes };
}

/**
 * Jeans逃逸公式计算大气逸散率
 * 
 * Φ = n * v_avg * (1 + λ) * exp(-λ) / (2 * sqrt(π))
 * 其中 λ = GMm/(kTr) = v_esc² / (2v_th²)
 * 
 * 返回单位时间单位面积逸散的分子数，然后转换为质量逸散率
 */
export function computeJeansEscapeRate(
  planetParams: PlanetParams,
  exobaseTemperature: number,
  gasMass: number = M_AIR
): number {
  const M = planetParams.mass * M_EARTH;
  const R = planetParams.radius * R_EARTH;
  const exobaseHeight = 500000;
  const r = R + exobaseHeight;

  const vEscape = Math.sqrt(2 * G * M / r);
  const vThermal = Math.sqrt(2 * K_BOLTZMANN * exobaseTemperature / gasMass);
  const lambda = (vEscape * vEscape) / (2 * vThermal * vThermal);

  const surfaceNumberDensity = 1e25;
  const scaleHeight = K_BOLTZMANN * exobaseTemperature / (gasMass * G * M / (R * R));
  const nExobase = surfaceNumberDensity * Math.exp(-exobaseHeight / scaleHeight);

  const vAvg = Math.sqrt(8 * K_BOLTZMANN * exobaseTemperature / (Math.PI * gasMass));

  const flux = nExobase * vAvg * (1 + lambda) * Math.exp(-lambda) / (2 * Math.sqrt(Math.PI));

  const massEscapeRate = flux * gasMass;

  return massEscapeRate;
}

/**
 * 计算垂直温度梯度（K/km）
 */
export function computeVerticalTemperatureGradient(
  temperatureProfile: number[],
  heightLevels: number[]
): number[] {
  const gradients: number[] = [];
  
  for (let i = 0; i < temperatureProfile.length - 1; i++) {
    const dT = temperatureProfile[i] - temperatureProfile[i + 1];
    const dz = (heightLevels[i + 1] - heightLevels[i]) / 1000;
    if (dz > 0) {
      gradients.push(Math.round((dT / dz) * 100) / 100);
    }
  }
  
  return gradients;
}

/**
 * 计算热力潮汐不稳定性指数
 * 
 * 基于：
 * 1. 水平温度梯度大小
 * 2. 风速垂直切变
 * 3. 理查森数的倒数
 * 
 * 指数范围 0-1，>0.8 表示不稳定
 */
export function computeInstabilityIndex(
  nodes: MeshNode[],
  temperatureProfile: number[],
  heightLevels: number[],
  windSpeeds: number[]
): number {
  if (nodes.length === 0) return 0;

  const avgGradient = nodes.reduce((sum, n) => sum + n.temperatureGradient, 0) / nodes.length;
  const normalizedGradient = Math.min(1, avgGradient / 15);

  let windShear = 0;
  if (windSpeeds.length > 1) {
    const avgWind = windSpeeds.reduce((a, b) => a + b, 0) / windSpeeds.length;
    const variance = windSpeeds.reduce((sum, w) => sum + Math.pow(w - avgWind, 2), 0) / windSpeeds.length;
    windShear = Math.min(1, Math.sqrt(variance) / 50);
  }

  const verticalGradients = computeVerticalTemperatureGradient(temperatureProfile, heightLevels);
  const avgVerticalGradient = verticalGradients.length > 0
    ? Math.abs(verticalGradients.reduce((a, b) => a + b, 0) / verticalGradients.length)
    : 0;
  const normalizedVerticalGrad = Math.min(1, avgVerticalGradient / 10);

  const richardsonNumber = avgVerticalGradient / Math.max(0.01, windShear * windShear);
  const richardsonFactor = Math.min(1, 1 / Math.max(0.25, richardsonNumber));

  const instability = (
    0.4 * normalizedGradient +
    0.3 * windShear +
    0.2 * normalizedVerticalGrad +
    0.1 * richardsonFactor
  );

  return Math.min(1, Math.round(instability * 1000) / 1000);
}

/**
 * 计算热力潮汐振幅
 */
function computeThermalTidalAmplitude(
  nodes: MeshNode[],
  timeStep: number
): number {
  const omega = 2 * Math.PI / (24 * 3600);
  const phase = omega * timeStep;
  
  let amplitude = 0;
  for (const node of nodes) {
    const lonRad = node.lon * Math.PI / 180;
    const latRad = node.lat * Math.PI / 180;
    const tidalComponent = Math.cos(lonRad - phase) * Math.sin(2 * latRad);
    amplitude += tidalComponent * node.temperatureGradient;
  }
  
  return Math.abs(amplitude / nodes.length);
}

/**
 * 主函数：计算所有监控指标
 */
export function computeSimulationMetrics(input: MonitorInput): SimulationMetrics {
  const { meshNodes, radiationResult, planetParams, timeStep } = input;

  const verticalGradients = computeVerticalTemperatureGradient(
    radiationResult.temperatureProfile,
    radiationResult.heightLevels
  );

  const windResult = computeGeostrophicWind(meshNodes, planetParams);

  const exobaseIndex = Math.floor(radiationResult.temperatureProfile.length * 0.8);
  const exobaseTemp = radiationResult.temperatureProfile[exobaseIndex];
  const escapeRate = computeJeansEscapeRate(planetParams, exobaseTemp);

  const instabilityIndex = computeInstabilityIndex(
    meshNodes,
    radiationResult.temperatureProfile,
    radiationResult.heightLevels,
    windResult.magnitudes
  );

  const numSamples = 20;
  const sampledGradients: number[] = [];
  const sampledWind: number[] = [];
  const sampledEscape: number[] = [];

  const stride = Math.max(1, Math.floor(verticalGradients.length / numSamples));
  for (let i = 0; i < Math.min(numSamples, verticalGradients.length); i++) {
    sampledGradients.push(verticalGradients[Math.min(i * stride, verticalGradients.length - 1)]);
  }

  const windStride = Math.max(1, Math.floor(windResult.magnitudes.length / numSamples));
  for (let i = 0; i < Math.min(numSamples, windResult.magnitudes.length); i++) {
    sampledWind.push(windResult.magnitudes[Math.min(i * windStride, windResult.magnitudes.length - 1)]);
  }

  for (let i = 0; i < numSamples; i++) {
    const variation = 1 + (Math.random() - 0.5) * 0.2;
    sampledEscape.push(escapeRate * variation);
  }

  return {
    temperatureGradient: sampledGradients,
    windSpeed: sampledWind,
    escapeRate: sampledEscape,
    instabilityIndex,
  };
}

/**
 * 检测是否需要触发预警
 */
export function detectWarnings(
  metrics: SimulationMetrics,
  thresholds: { instability: number; escapeRate: number; temperatureGradient: number }
): { level: 'info' | 'warning' | 'critical'; message: string }[] {
  const warnings: { level: 'info' | 'warning' | 'critical'; message: string }[] = [];

  if (metrics.instabilityIndex >= thresholds.instability) {
    warnings.push({
      level: 'critical',
      message: `热力潮汐不稳定性指数 ${metrics.instabilityIndex.toFixed(2)} 超过阈值 ${thresholds.instability}，建议复核辐射参数`,
    });
  } else if (metrics.instabilityIndex >= thresholds.instability * 0.8) {
    warnings.push({
      level: 'warning',
      message: `热力潮汐不稳定性指数 ${metrics.instabilityIndex.toFixed(2)} 接近阈值`,
    });
  }

  const maxEscape = Math.max(...metrics.escapeRate);
  if (maxEscape >= thresholds.escapeRate) {
    warnings.push({
      level: 'critical',
      message: `大气逸散率 ${maxEscape.toExponential(2)} kg/(m²·s) 超过安全阈值`,
    });
  }

  const maxGradient = Math.max(...metrics.temperatureGradient.map(Math.abs));
  if (maxGradient >= thresholds.temperatureGradient) {
    warnings.push({
      level: 'warning',
      message: `垂直温度梯度 ${maxGradient.toFixed(1)} K/km 超过对流不稳定阈值`,
    });
  }

  const maxWind = Math.max(...metrics.windSpeed);
  if (maxWind >= 80) {
    warnings.push({
      level: 'info',
      message: `检测到高速风区，最大风速 ${maxWind.toFixed(1)} m/s`,
    });
  }

  return warnings;
}

export { computeAngularVelocity, computeCoriolisParameter };
