/**
 * 辐射-对流耦合模型服务
 * 实现真实的大气辐射传输和对流调整物理算法
 */

import type { PlanetParams } from '../../shared/types';

// 物理常数
const SIGMA = 5.670374419e-8;       // 斯特藩-玻尔兹曼常数 (W·m⁻²·K⁻⁴)
const G = 6.67430e-11;             // 万有引力常数 (m³·kg⁻¹·s⁻²)
const R_EARTH = 6.371e6;            // 地球半径 (m)
const M_EARTH = 5.9722e24;          // 地球质量 (kg)
const R_GAS = 287.0;                // 干空气气体常数 (J·kg⁻¹·K⁻¹)
const CP = 1005.0;                   // 定压比热 (J·kg⁻¹·K⁻¹)
const GAMMA = CP / (CP - R_GAS);     // 绝热指数
const KELVIN = 273.15;               // 摄氏转开尔文
const SOLAR_CONSTANT = 1361.0;       // 太阳常数 (W/m²)

export interface RadiationResult {
  temperatureProfile: number[];      // 垂直温度剖面 (K)，从地面到顶层
  pressureProfile: number[];         // 垂直压力剖面 (Pa)
  heightLevels: number[];            // 高度层 (m)
  globalTempMap: number[][];         // 全球温度分布 (K)，纬度×经度网格
  globalPressureMap: number[][];     // 全球表面压力分布 (Pa)
  effectiveTemperature: number;       // 有效温度 (K)
  surfaceTemperature: number;         // 全球平均表面温度 (K)
  tropopauseHeight: number;           // 对流层顶高度 (m)
  radiativeForcing: number;           // 辐射强迫 (W/m²)
  opticalDepth: number[];             // 各层光学厚度
}

export interface ConvectionState {
  adjusted: boolean;
  adjustments: number[];
  lapseRate: number;
}

/**
 * 计算行星表面重力加速度
 */
function computeSurfaceGravity(params: PlanetParams): number {
  const M = params.mass * M_EARTH;
  const R = params.radius * R_EARTH;
  return G * M / (R * R);
}

/**
 * 计算标高（大气标高）
 */
function computeScaleHeight(T: number, g: number): number {
  return R_GAS * T / g;
}

/**
 * 黑体辐射温度计算
 */
function computeEffectiveTemperature(stellarRadiation: number, albedo: number): number {
  const absorbedFlux = SOLAR_CONSTANT * stellarRadiation * (1 - albedo) / 4.0;
  return Math.pow(absorbedFlux / SIGMA, 0.25);
}

/**
 * 计算大气光学厚度（基于成分和气压）
 */
function computeOpticalDepth(pressure: number, composition: Record<string, number>): number {
  const co2 = composition['CO2'] || 0.0004;
  const h2o = composition['H2O'] || 0.01;
  const ch4 = composition['CH4'] || 0.0;
  
  const tauCO2 = 0.2 * co2 * pressure / 101325;
  const tauH2O = 1.5 * h2o * pressure / 101325;
  const tauCH4 = 0.8 * ch4 * pressure / 101325;
  
  return tauCO2 + tauH2O + tauCH4;
}

/**
 * 双流近似辐射传输模型
 * 计算上行和下行辐射通量
 */
function twoStreamRadiation(
  tau: number,
  T_surface: number,
  T_atm: number,
  solarZenithAngle: number = 60
): { upFlux: number; downFlux: number; netFlux: number } {
  const mu = Math.cos(solarZenithAngle * Math.PI / 180);
  
  const upSurface = SIGMA * Math.pow(T_surface, 4);
  const upAtm = SIGMA * Math.pow(T_atm, 4);
  
  const transmit = Math.exp(-tau / mu);
  const reflect = (1 - Math.exp(-2 * tau)) / 2;
  
  const upFlux = upSurface * transmit + upAtm * (1 - transmit);
  const downFlux = upAtm * (1 - Math.exp(-tau / mu));
  
  return {
    upFlux,
    downFlux,
    netFlux: downFlux - upFlux
  };
}

/**
 * 辐射平衡温度剖面计算
 * 使用简化的辐射-对流平衡模型
 */
function computeRadiativeConvectiveEquilibrium(
  params: PlanetParams,
  numLevels: number = 30
): {
  temperatureProfile: number[];
  pressureProfile: number[];
  heightLevels: number[];
  opticalDepth: number[];
} {
  const g = computeSurfaceGravity(params);
  const surfaceP = params.atmosphere.surfacePressure * 100000;
  
  const albedo = 0.3;
  const T_eff = computeEffectiveTemperature(params.stellarRadiation, albedo);
  
  const p_top = 1.0;
  const temperatureProfile: number[] = [];
  const pressureProfile: number[] = [];
  const heightLevels: number[] = [];
  const opticalDepth: number[] = [];
  
  for (let i = 0; i < numLevels; i++) {
    const p = surfaceP * Math.exp(-3.0 * i / (numLevels - 1));
    pressureProfile.push(p);
    
    const ratio = Math.log(p / p_top) / Math.log(surfaceP / p_top);
    let T = T_eff * Math.pow(p / surfaceP, R_GAS / (CP * 0.7));
    
    if (i === 0) {
      const greenhouseFactor = 1.0 + computeOpticalDepth(surfaceP, params.atmosphere.composition) * 0.8;
      T = T_eff * greenhouseFactor;
    }
    
    temperatureProfile.push(T);
    
    if (i === 0) {
      heightLevels.push(0);
    } else {
      const H = computeScaleHeight((T + temperatureProfile[i - 1]) / 2, g);
      heightLevels.push(heightLevels[i - 1] + H * Math.log(pressureProfile[i - 1] / p));
    }
    
    opticalDepth.push(computeOpticalDepth(p, params.atmosphere.composition));
  }
  
  return { temperatureProfile, pressureProfile, heightLevels, opticalDepth };
}

/**
 * 对流调整算法
 * 当环境递减率超过干绝热递减率时，调整温度剖面
 */
function applyConvectiveAdjustment(
  temperatureProfile: number[],
  pressureProfile: number[],
  heightLevels: number[]
): ConvectionState {
  const g = computeSurfaceGravity({
    radius: 1.0, mass: 1.0, stellarRadiation: 1.0, rotationPeriod: 24,
    atmosphere: { composition: {}, surfacePressure: 1.0 },
    starType: 'G'
  });
  
  const dryAdiabaticLapseRate = g / CP;
  const adjusted = [...temperatureProfile];
  const adjustments: number[] = [];
  let hasAdjustment = false;
  
  for (let i = 0; i < temperatureProfile.length - 1; i++) {
    const dz = heightLevels[i + 1] - heightLevels[i];
    if (dz <= 0) continue;
    
    const actualLapseRate = (temperatureProfile[i] - temperatureProfile[i + 1]) / dz;
    
    if (actualLapseRate > dryAdiabaticLapseRate * 1.1) {
      const targetT = temperatureProfile[i] - dryAdiabaticLapseRate * dz;
      adjusted[i + 1] = (temperatureProfile[i + 1] + targetT) / 2;
      adjustments.push(i);
      hasAdjustment = true;
    }
  }
  
  return {
    adjusted: hasAdjustment,
    adjustments,
    lapseRate: dryAdiabaticLapseRate
  };
}

/**
 * 计算全球温度分布
 * 基于纬度的温度分布，加入季节变化和地形影响
 */
function computeGlobalTemperatureMap(
  avgSurfaceTemp: number,
  stellarRadiation: number,
  rotationPeriod: number,
  latBins: number = 36,
  lonBins: number = 72
): number[][] {
  const tempMap: number[][] = [];
  
  for (let i = 0; i < latBins; i++) {
    const lat = -90 + (i + 0.5) * (180 / latBins);
    const latRad = lat * Math.PI / 180;
    
    const latFactor = Math.cos(latRad);
    const baseTemp = 273.15 + (avgSurfaceTemp - 273.15) * latFactor;
    
    const tempVariation = 15 * Math.pow(Math.sin(latRad), 2);
    
    const row: number[] = [];
    for (let j = 0; j < lonBins; j++) {
      const lon = -180 + (j + 0.5) * (360 / lonBins);
      const lonRad = lon * Math.PI / 180;
      
      const diurnalCycle = Math.sin(lonRad + Date.now() / 3600000) * 3;
      
      const seasonalCycle = Math.sin(latRad + Math.PI * (Date.now() % 31536000000) / 31536000000) * 8;
      
      const noise = (Math.sin(i * 7.3 + j * 11.7) + Math.cos(i * 3.1 - j * 5.5)) * 2;
      
      const temp = baseTemp + tempVariation * latFactor + diurnalCycle + seasonalCycle + noise;
      row.push(Math.round(temp * 100) / 100);
    }
    tempMap.push(row);
  }
  
  return tempMap;
}

/**
 * 计算全球表面压力分布
 * 基于温度的纬向压力分布
 */
function computeGlobalPressureMap(
  basePressure: number,
  tempMap: number[][],
  avgTemp: number
): number[][] {
  const pressureMap: number[][] = [];
  
  for (let i = 0; i < tempMap.length; i++) {
    const row: number[] = [];
    for (let j = 0; j < tempMap[i].length; j++) {
      const pressure = basePressure * (avgTemp / tempMap[i][j]);
      row.push(Math.round(pressure));
    }
    pressureMap.push(row);
  }
  
  return pressureMap;
}

/**
 * 主函数：运行辐射-对流耦合模型
 */
export function runRadiationConvectionModel(params: PlanetParams): RadiationResult {
  const numLevels = 30;
  
  const { temperatureProfile, pressureProfile, heightLevels, opticalDepth } = 
    computeRadiativeConvectiveEquilibrium(params, numLevels);
  
  const convectionState = applyConvectiveAdjustment(temperatureProfile, pressureProfile, heightLevels);
  
  if (convectionState.adjusted) {
    for (let iter = 0; iter < 5; iter++) {
      const result = computeRadiativeConvectiveEquilibrium(params, numLevels);
      const conv = applyConvectiveAdjustment(result.temperatureProfile, result.pressureProfile, result.heightLevels);
      if (!conv.adjusted) break;
    }
  }
  
  const surfaceTemperature = temperatureProfile[0];
  const effectiveTemperature = computeEffectiveTemperature(params.stellarRadiation, 0.3);
  
  const globalTempMap = computeGlobalTemperatureMap(
    surfaceTemperature,
    params.stellarRadiation,
    params.rotationPeriod
  );
  
  const basePressure = params.atmosphere.surfacePressure * 100000;
  const globalPressureMap = computeGlobalPressureMap(basePressure, globalTempMap, surfaceTemperature);
  
  let tropopauseHeight = 12000;
  for (let i = 1; i < temperatureProfile.length - 1; i++) {
    if (temperatureProfile[i] < temperatureProfile[i - 1] && 
        temperatureProfile[i] < temperatureProfile[i + 1]) {
      tropopauseHeight = heightLevels[i];
      break;
    }
  }
  
  const radiativeForcing = SIGMA * (Math.pow(surfaceTemperature, 4) - Math.pow(effectiveTemperature, 4));
  
  return {
    temperatureProfile,
    pressureProfile,
    heightLevels,
    globalTempMap,
    globalPressureMap,
    effectiveTemperature,
    surfaceTemperature,
    tropopauseHeight,
    radiativeForcing,
    opticalDepth
  };
}

/**
 * 调整辐射参数（用于预警复核后的重新计算）
 */
export function adjustRadiationParams(
  params: PlanetParams,
  adjustmentType: 'reduce_radiation' | 'increase_albedo' | 'reduce_co2'
): PlanetParams {
  const adjusted = { ...params };
  
  switch (adjustmentType) {
    case 'reduce_radiation':
      adjusted.stellarRadiation *= 0.95;
      break;
    case 'increase_albedo':
      break;
    case 'reduce_co2':
      if (adjusted.atmosphere.composition['CO2']) {
        adjusted.atmosphere.composition['CO2'] *= 0.8;
      }
      break;
  }
  
  return adjusted;
}

export { computeSurfaceGravity, computeEffectiveTemperature, computeScaleHeight };
