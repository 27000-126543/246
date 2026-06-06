/**
 * 自适应网格生成服务
 * 根据温度梯度分布动态细化网格，温度梯度大的区域加密到0.5°×0.5°
 */

export interface MeshNode {
  id: string;
  lat: number;
  lon: number;
  resolution: number;
  weight: number;
  temperature: number;
  pressure: number;
  temperatureGradient: number;
}

export interface MeshResult {
  nodes: MeshNode[];
  totalNodes: number;
  baseResolution: number;
  fineResolution: number;
  refinementRegions: { lat: number; lon: number; radius: number }[];
  statistics: {
    coarseCount: number;
    mediumCount: number;
    fineCount: number;
    avgResolution: number;
  };
}

const BASE_RESOLUTION = 2.0;
const FINE_RESOLUTION = 0.5;
const MEDIUM_RESOLUTION = 1.0;

const GRADIENT_THRESHOLD_MEDIUM = 5.0;
const GRADIENT_THRESHOLD_FINE = 10.0;

/**
 * 计算两点之间的球面距离（单位：度）
 */
function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c / 111;
}

/**
 * 计算温度梯度场
 * 基于有限差分计算每个格点的温度梯度大小
 */
export function computeTemperatureGradient(tempMap: number[][]): number[][] {
  const rows = tempMap.length;
  const cols = tempMap[0].length;
  const gradient: number[][] = [];

  for (let i = 0; i < rows; i++) {
    const gradRow: number[] = [];
    for (let j = 0; j < cols; j++) {
      const iUp = Math.max(0, i - 1);
      const iDown = Math.min(rows - 1, i + 1);
      const jLeft = Math.max(0, j - 1);
      const jRight = Math.min(cols - 1, j + 1);

      const dTdy = (tempMap[iDown][j] - tempMap[iUp][j]) / (iDown - iUp || 1);
      const dTdx = (tempMap[i][jRight] - tempMap[i][jLeft]) / (jRight - jLeft || 1);

      const gradMagnitude = Math.sqrt(dTdx * dTdx + dTdy * dTdy);
      gradRow.push(Math.round(gradMagnitude * 100) / 100);
    }
    gradient.push(gradRow);
  }

  return gradient;
}

/**
 * 确定给定位置的网格分辨率
 * 基于温度梯度大小选择：粗网格(2°)、中网格(1°)、细网格(0.5°)
 */
function determineResolution(
  lat: number,
  lon: number,
  gradientField: number[][],
  latBins: number,
  lonBins: number
): { resolution: number; gradient: number } {
  const i = Math.round(((lat + 90) / 180) * (latBins - 1));
  const j = Math.round(((lon + 180) / 360) * (lonBins - 1));
  const clampedI = Math.max(0, Math.min(latBins - 1, i));
  const clampedJ = Math.max(0, Math.min(lonBins - 1, j));

  const gradient = gradientField[clampedI][clampedJ];

  let resolution = BASE_RESOLUTION;
  if (gradient >= GRADIENT_THRESHOLD_FINE) {
    resolution = FINE_RESOLUTION;
  } else if (gradient >= GRADIENT_THRESHOLD_MEDIUM) {
    resolution = MEDIUM_RESOLUTION;
  }

  return { resolution, gradient };
}

/**
 * 生成节点权重
 * 考虑：面积权重（与cos(lat)成正比）、分辨率权重
 */
function computeNodeWeight(lat: number, resolution: number, baseResolution: number): number {
  const latRad = lat * Math.PI / 180;
  const areaWeight = Math.cos(latRad);
  const resolutionFactor = (baseResolution / resolution) * (baseResolution / resolution);
  return areaWeight * resolutionFactor;
}

/**
 * 识别高梯度区域，用于后续细化
 */
function identifyRefinementRegions(
  gradientField: number[][],
  latBins: number,
  lonBins: number,
  threshold: number = GRADIENT_THRESHOLD_MEDIUM
): { lat: number; lon: number; radius: number }[] {
  const regions: { lat: number; lon: number; radius: number }[] = [];
  const visited = new Set<string>();

  for (let i = 0; i < latBins; i++) {
    for (let j = 0; j < lonBins; j++) {
      if (gradientField[i][j] >= threshold && !visited.has(`${i},${j}`)) {
        const regionLats: number[] = [];
        const regionLons: number[] = [];
        
        const stack = [[i, j]];
        while (stack.length > 0) {
          const [ci, cj] = stack.pop()!;
          const key = `${ci},${cj}`;
          if (visited.has(key)) continue;
          if (ci < 0 || ci >= latBins || cj < 0 || cj >= lonBins) continue;
          if (gradientField[ci][cj] < threshold * 0.7) continue;
          
          visited.add(key);
          const lat = -90 + (ci + 0.5) * (180 / latBins);
          const lon = -180 + (cj + 0.5) * (360 / lonBins);
          regionLats.push(lat);
          regionLons.push(lon);
          
          stack.push([ci - 1, cj], [ci + 1, cj], [ci, cj - 1], [ci, cj + 1]);
        }

        if (regionLats.length > 0) {
          const centerLat = regionLats.reduce((a, b) => a + b, 0) / regionLats.length;
          const centerLon = regionLons.reduce((a, b) => a + b, 0) / regionLons.length;
          
          let maxDist = 0;
          for (let k = 0; k < regionLats.length; k++) {
            const dist = haversineDistance(centerLat, centerLon, regionLats[k], regionLons[k]);
            maxDist = Math.max(maxDist, dist);
          }
          
          regions.push({
            lat: Math.round(centerLat * 10) / 10,
            lon: Math.round(centerLon * 10) / 10,
            radius: Math.max(5, Math.round(maxDist * 10) / 10)
          });
        }
      }
    }
  }

  return regions;
}

/**
 * 生成自适应网格
 * 
 * 算法流程：
 * 1. 首先生成基础网格（2°×2°）
 * 2. 计算温度梯度场
 * 3. 在高梯度区域递归细化网格
 * 4. 为每个节点分配权重
 */
export function generateAdaptiveMesh(
  temperatureMap: number[][],
  pressureMap: number[][]
): MeshResult {
  const latBins = temperatureMap.length;
  const lonBins = temperatureMap[0].length;

  const gradientField = computeTemperatureGradient(temperatureMap);

  const refinementRegions = identifyRefinementRegions(gradientField, latBins, lonBins);

  const nodes: MeshNode[] = [];
  const nodeSet = new Set<string>();
  let nodeId = 0;

  function addNode(lat: number, lon: number, resolution: number) {
    const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    if (nodeSet.has(key)) return;
    nodeSet.add(key);

    const { gradient } = determineResolution(lat, lon, gradientField, latBins, lonBins);
    
    const i = Math.max(0, Math.min(latBins - 1, Math.round(((lat + 90) / 180) * (latBins - 1))));
    const j = Math.max(0, Math.min(lonBins - 1, Math.round(((lon + 180) / 360) * (lonBins - 1))));

    nodes.push({
      id: `node_${nodeId++}`,
      lat: Math.round(lat * 100) / 100,
      lon: Math.round(lon * 100) / 100,
      resolution,
      weight: Math.round(computeNodeWeight(lat, resolution, BASE_RESOLUTION) * 1000) / 1000,
      temperature: Math.round(temperatureMap[i][j] * 100) / 100,
      pressure: Math.round(pressureMap[i][j]),
      temperatureGradient: Math.round(gradient * 100) / 100,
    });
  }

  function refineRegion(centerLat: number, centerLon: number, currentRes: number, depth: number = 0) {
    if (depth > 2 || currentRes < FINE_RESOLUTION) return;

    const { gradient } = determineResolution(centerLat, centerLon, gradientField, latBins, lonBins);
    
    let targetRes = BASE_RESOLUTION;
    if (gradient >= GRADIENT_THRESHOLD_FINE) {
      targetRes = FINE_RESOLUTION;
    } else if (gradient >= GRADIENT_THRESHOLD_MEDIUM) {
      targetRes = MEDIUM_RESOLUTION;
    }

    if (currentRes > targetRes && depth < 2) {
      const newRes = currentRes / 2;
      const halfStep = currentRes / 4;
      refineRegion(centerLat - halfStep, centerLon - halfStep, newRes, depth + 1);
      refineRegion(centerLat + halfStep, centerLon - halfStep, newRes, depth + 1);
      refineRegion(centerLat - halfStep, centerLon + halfStep, newRes, depth + 1);
      refineRegion(centerLat + halfStep, centerLon + halfStep, newRes, depth + 1);
    } else {
      addNode(centerLat, centerLon, currentRes);
    }
  }

  for (let lat = -90 + BASE_RESOLUTION / 2; lat <= 90; lat += BASE_RESOLUTION) {
    for (let lon = -180 + BASE_RESOLUTION / 2; lon <= 180; lon += BASE_RESOLUTION) {
      refineRegion(lat, lon, BASE_RESOLUTION, 0);
    }
  }

  let coarseCount = 0;
  let mediumCount = 0;
  let fineCount = 0;
  let totalResolution = 0;

  for (const node of nodes) {
    if (node.resolution >= BASE_RESOLUTION - 0.1) {
      coarseCount++;
    } else if (node.resolution >= MEDIUM_RESOLUTION - 0.1) {
      mediumCount++;
    } else {
      fineCount++;
    }
    totalResolution += node.resolution;
  }

  return {
    nodes,
    totalNodes: nodes.length,
    baseResolution: BASE_RESOLUTION,
    fineResolution: FINE_RESOLUTION,
    refinementRegions,
    statistics: {
      coarseCount,
      mediumCount,
      fineCount,
      avgResolution: Math.round((totalResolution / nodes.length) * 100) / 100,
    },
  };
}

/**
 * 在细化区域进行网格插值
 */
export function interpolateMeshValues(
  mesh: MeshResult,
  tempMap: number[][],
  pressureMap: number[][]
): MeshResult {
  const latBins = tempMap.length;
  const lonBins = tempMap[0].length;

  const updatedNodes = mesh.nodes.map(node => {
    const iFrac = ((node.lat + 90) / 180) * (latBins - 1);
    const jFrac = ((node.lon + 180) / 360) * (lonBins - 1);
    
    const i0 = Math.floor(iFrac);
    const j0 = Math.floor(jFrac);
    const i1 = Math.min(latBins - 1, i0 + 1);
    const j1 = Math.min(lonBins - 1, j0 + 1);
    
    const di = iFrac - i0;
    const dj = jFrac - j0;

    const temp = tempMap[i0][j0] * (1 - di) * (1 - dj) +
                 tempMap[i1][j0] * di * (1 - dj) +
                 tempMap[i0][j1] * (1 - di) * dj +
                 tempMap[i1][j1] * di * dj;

    const pres = pressureMap[i0][j0] * (1 - di) * (1 - dj) +
                 pressureMap[i1][j0] * di * (1 - dj) +
                 pressureMap[i0][j1] * (1 - di) * dj +
                 pressureMap[i1][j1] * di * dj;

    return {
      ...node,
      temperature: Math.round(temp * 100) / 100,
      pressure: Math.round(pres),
    };
  });

  return { ...mesh, nodes: updatedNodes };
}
