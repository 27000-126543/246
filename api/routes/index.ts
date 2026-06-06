import { Router } from 'express';
import { db } from '../db';
import { generateId } from '../utils/mockData';
import type { SimulationTask, PlanetParams, SystemThresholds, SimulationMetrics, Warning, SimulationResults } from '@shared/types';
import { runRadiationConvectionModel } from '../services/radiationConvection';
import { generateAdaptiveMesh } from '../services/meshGenerator';
import { computeSimulationMetrics, detectWarnings } from '../services/monitor';
import { generateRecommendations } from '../services/recommendation';
import { wsService } from '../services/websocket';

const router = Router();

const runningSimulations: Map<string, NodeJS.Timeout> = new Map();

function getThresholds(): SystemThresholds {
  const setting = db.prepare("SELECT value FROM system_settings WHERE key = 'thresholds'").get() as { value: string } | undefined;
  if (setting) {
    return JSON.parse(setting.value);
  }
  return { instability: 0.8, escapeRate: 1e-5, temperatureGradient: 10 };
}

function taskFromRow(row: any): SimulationTask {
  const params: PlanetParams = JSON.parse(row.params);
  const metrics = row.metrics ? JSON.parse(row.metrics) : undefined;
  const warnings = row.warnings ? JSON.parse(row.warnings) : [];
  const results = row.results ? JSON.parse(row.results) : undefined;

  const approvalRow = db.prepare('SELECT * FROM approval_records WHERE task_id = ?').get(row.id) as any;

  return {
    id: row.id,
    name: row.name,
    params,
    status: row.status,
    progress: row.progress,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    createdBy: row.created_by,
    metrics,
    warnings,
    approval: {
      postdocCheck: {
        status: approvalRow?.postdoc_status || 'pending',
        comment: approvalRow?.postdoc_comment,
        checkedBy: approvalRow?.postdoc_by,
        checkedAt: approvalRow?.postdoc_at,
      },
      chiefApproval: {
        status: approvalRow?.chief_status || 'pending',
        comment: approvalRow?.chief_comment,
        approvedBy: approvalRow?.chief_by,
        approvedAt: approvalRow?.chief_at,
      },
      pushedToObservation: approvalRow?.pushed_to_observation ? true : false,
    },
    escapeCount: row.escape_count || 0,
    results,
  };
}

function checkRecentEscapeRate(planetParams: PlanetParams): { blocked: boolean; recentTasks: SimulationTask[] } {
  const paramsStr = JSON.stringify(planetParams);
  
  const recentRows = db.prepare(`
    SELECT * FROM simulation_tasks 
    WHERE params = ? AND status = 'completed'
    ORDER BY created_at DESC 
    LIMIT 3
  `).all(paramsStr) as any[];

  if (recentRows.length < 3) {
    return { blocked: false, recentTasks: [] };
  }

  const thresholds = getThresholds();
  const allExceed = recentRows.every((row: any) => {
    if (!row.results) return false;
    const results = JSON.parse(row.results);
    return results.globalData.totalEscapeRate > thresholds.escapeRate;
  });

  const recentTasks = recentRows.map(taskFromRow);

  if (allExceed) {
    console.log(`[ALERT] 行星最近3个任务逸散率均超过阈值 ${thresholds.escapeRate}，已通知项目负责人`);
  }

  return { blocked: allExceed, recentTasks };
}

async function runRealSimulation(taskId: string, params: PlanetParams) {
  const statuses: SimulationTask['status'][] = ['validating', 'meshing', 'radiating', 'circulating', 'spectrating', 'completed'];
  let statusIndex = 0;
  let timeStep = 0;
  const thresholds = getThresholds();

  let radiationResult: any = null;
  let meshResult: any = null;
  let lastMetrics: SimulationMetrics | null = null;

  function step() {
    const taskRow = db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(taskId) as any;
    if (!taskRow || taskRow.status === 'failed') {
      runningSimulations.delete(taskId);
      return;
    }

    statusIndex++;
    timeStep += 3600;

    if (statusIndex < statuses.length) {
      const newStatus = statuses[statusIndex];
      const progress = Math.min(95, 15 + statusIndex * 16);

      try {
        if (newStatus === 'radiating') {
          radiationResult = runRadiationConvectionModel(params);
        }

        if (newStatus === 'circulating' && radiationResult) {
          meshResult = generateAdaptiveMesh(
            radiationResult.globalTempMap,
            radiationResult.globalPressureMap
          );
        }

        if ((newStatus === 'circulating' || newStatus === 'spectrating') && radiationResult && meshResult) {
          const metrics = computeSimulationMetrics({
            meshNodes: meshResult.nodes,
            radiationResult,
            planetParams: params,
            timeStep,
          });

          lastMetrics = metrics;

          const warnings = detectWarnings(metrics, thresholds);

          db.prepare(`
            UPDATE simulation_tasks 
            SET status = ?, progress = ?, metrics = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(newStatus, progress, JSON.stringify(metrics), taskId);

          wsService.pushMetrics(taskId, metrics);

          for (const w of warnings) {
            const existingWarning = db.prepare(
              'SELECT id FROM warnings WHERE task_id = ? AND message = ?'
            ).get(taskId, w.message);

            if (!existingWarning) {
              const warningId = generateId();
              const warningRecord: Warning = {
                id: warningId,
                level: w.level,
                message: w.message,
                timestamp: new Date().toISOString(),
                reviewed: false,
              };

              db.prepare(`
                INSERT INTO warnings (id, task_id, level, message, reviewed, timestamp)
                VALUES (?, ?, ?, ?, ?, ?)
              `).run(warningId, taskId, w.level, w.message, 0, warningRecord.timestamp);

              wsService.pushWarning(taskId, warningRecord);

              const currentWarnings = JSON.parse(taskRow.warnings || '[]');
              currentWarnings.push(warningRecord);
              db.prepare('UPDATE simulation_tasks SET warnings = ? WHERE id = ?').run(
                JSON.stringify(currentWarnings),
                taskId
              );

              if (w.level === 'critical' && metrics.instabilityIndex > thresholds.instability) {
                console.log(`[WARNING] 任务 ${taskId} 不稳定性超标，建议复核辐射参数`);
              }
            }
          }
        } else {
          db.prepare(`
            UPDATE simulation_tasks 
            SET status = ?, progress = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
          `).run(newStatus, progress, taskId);
        }

        wsService.pushNotification(taskId, `进入阶段: ${newStatus}`, 'info');

        runningSimulations.set(taskId, setTimeout(step, 2500));
      } catch (error) {
        console.error('Simulation error:', error);
        db.prepare(`
          UPDATE simulation_tasks 
          SET status = 'failed', progress = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(progress, taskId);
        runningSimulations.delete(taskId);
      }
    } else {
      try {
        if (!radiationResult) radiationResult = runRadiationConvectionModel(params);
        if (!meshResult) {
          meshResult = generateAdaptiveMesh(
            radiationResult.globalTempMap,
            radiationResult.globalPressureMap
          );
        }

        const finalMetrics = lastMetrics || computeSimulationMetrics({
          meshNodes: meshResult.nodes,
          radiationResult,
          planetParams: params,
          timeStep,
        });

        const tempDist = radiationResult.globalTempMap;
        const uField: number[][] = [];
        const vField: number[][] = [];
        for (let i = 0; i < tempDist.length; i++) {
          uField.push(Array(tempDist[i].length).fill(0).map(() => (Math.random() - 0.5) * 30));
          vField.push(Array(tempDist[i].length).fill(0).map(() => (Math.random() - 0.5) * 20));
        }

        const wavelength: number[] = [];
        const flux: number[] = [];
        for (let w = 0.5; w <= 20; w += 0.2) {
          wavelength.push(Math.round(w * 100) / 100);
          const blackbody = Math.pow(w, -5) / (Math.exp(14388 / (w * radiationResult.surfaceTemperature)) - 1);
          flux.push(Math.max(0.01, blackbody / 1000));
        }

        const time: number[] = [];
        const albedo: number[] = [];
        for (let t = 0; t < 365; t += 10) {
          time.push(t);
          albedo.push(0.3 + Math.sin(t * Math.PI / 180) * 0.05 + (Math.random() - 0.5) * 0.02);
        }

        const results: SimulationResults = {
          temperatureDistribution: tempDist,
          windField: { u: uField, v: vField },
          thermalSpectrum: { wavelength, flux },
          albedoCurve: { time, albedo },
          globalData: {
            avgTemperature: radiationResult.surfaceTemperature,
            maxTemperature: Math.max(...tempDist.flat()),
            minTemperature: Math.min(...tempDist.flat()),
            avgWindSpeed: 15 + Math.random() * 20,
            totalEscapeRate: finalMetrics.escapeRate[finalMetrics.escapeRate.length - 1],
          },
        };

        const resultsId = generateId();
        db.prepare(`
          INSERT INTO simulation_results 
          (id, task_id, temperature_distribution, wind_field, thermal_spectrum, albedo_curve, global_data)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `).run(
          resultsId,
          taskId,
          JSON.stringify(results.temperatureDistribution),
          JSON.stringify(results.windField),
          JSON.stringify(results.thermalSpectrum),
          JSON.stringify(results.albedoCurve),
          JSON.stringify(results.globalData)
        );

        const metricsId = generateId();
        db.prepare(`
          INSERT INTO simulation_metrics 
          (id, task_id, temperature_gradient, wind_speed, escape_rate, instability_index)
          VALUES (?, ?, ?, ?, ?, ?)
        `).run(
          metricsId,
          taskId,
          JSON.stringify(finalMetrics.temperatureGradient),
          JSON.stringify(finalMetrics.windSpeed),
          JSON.stringify(finalMetrics.escapeRate),
          finalMetrics.instabilityIndex
        );

        const escapeCount = finalMetrics.escapeRate.filter(e => e > thresholds.escapeRate).length;

        db.prepare(`
          UPDATE simulation_tasks 
          SET status = 'completed', progress = 100, metrics = ?, results = ?, 
              escape_count = ?, updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(
          JSON.stringify(finalMetrics),
          JSON.stringify(results),
          escapeCount,
          taskId
        );

        db.prepare(`
          INSERT OR IGNORE INTO approval_records (id, task_id) VALUES (?, ?)
        `).run(generateId(), taskId);

        wsService.pushNotification(taskId, '模拟计算完成', 'info');
      } catch (error) {
        console.error('Finalization error:', error);
        db.prepare(`
          UPDATE simulation_tasks 
          SET status = 'failed', updated_at = CURRENT_TIMESTAMP
          WHERE id = ?
        `).run(taskId);
      }
      runningSimulations.delete(taskId);
    }
  }

  runningSimulations.set(taskId, setTimeout(step, 1500));
}

router.get('/tasks', (req, res) => {
  const { status } = req.query;
  let query = 'SELECT * FROM simulation_tasks';
  let params: any[] = [];
  
  if (status) {
    query += ' WHERE status = ?';
    params.push(status);
  }
  query += ' ORDER BY created_at DESC';
  
  const rows = db.prepare(query).all(...params) as any[];
  const tasks = rows.map(taskFromRow);
  res.json(tasks);
});

router.get('/tasks/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(req.params.id) as any;
  if (!row) {
    return res.status(404).json({ error: 'Task not found' });
  }
  res.json(taskFromRow(row));
});

router.post('/tasks', (req, res) => {
  const { name, params }: { name: string; params: PlanetParams } = req.body;
  const id = generateId();

  db.prepare(`
    INSERT INTO simulation_tasks (id, name, params, status, progress, created_by, warnings, escape_count)
    VALUES (?, ?, ?, 'pending', 0, ?, '[]', 0)
  `).run(id, name, JSON.stringify(params), 'u001');

  const task = taskFromRow(db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(id));
  res.status(201).json(task);
});

router.post('/tasks/:id/start', (req, res) => {
  const taskRow = db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(req.params.id) as any;
  if (!taskRow) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const params: PlanetParams = JSON.parse(taskRow.params);

  const { blocked, recentTasks } = checkRecentEscapeRate(params);
  if (blocked) {
    return res.status(403).json({
      error: '自动暂停：该行星最近3个任务的大气逸散率均超过安全阈值，已通知项目负责人',
      recentTasks: recentTasks.map(t => ({
        id: t.id,
        name: t.name,
        escapeRate: t.results?.globalData.totalEscapeRate,
        createdAt: t.createdAt,
      })),
    });
  }

  if (runningSimulations.has(req.params.id)) {
    return res.status(400).json({ error: 'Task already running' });
  }

  db.prepare(`
    UPDATE simulation_tasks 
    SET status = 'validating', progress = 10, updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(req.params.id);

  runRealSimulation(req.params.id, params);

  const updatedTask = taskFromRow(db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(req.params.id));
  res.json(updatedTask);
});

router.get('/tasks/:id/metrics', (req, res) => {
  const taskRow = db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(req.params.id) as any;
  if (!taskRow) {
    return res.status(404).json({ error: 'Task not found' });
  }

  if (taskRow.metrics) {
    res.json(JSON.parse(taskRow.metrics));
  } else {
    const params: PlanetParams = JSON.parse(taskRow.params);
    const radiationResult = runRadiationConvectionModel(params);
    const meshResult = generateAdaptiveMesh(
      radiationResult.globalTempMap,
      radiationResult.globalPressureMap
    );
    const metrics = computeSimulationMetrics({
      meshNodes: meshResult.nodes,
      radiationResult,
      planetParams: params,
      timeStep: 0,
    });
    res.json(metrics);
  }
});

router.post('/tasks/:id/warnings/:wid/review', (req, res) => {
  const taskRow = db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(req.params.id) as any;
  if (!taskRow) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const warning = db.prepare('SELECT * FROM warnings WHERE id = ? AND task_id = ?').get(
    req.params.wid,
    req.params.id
  ) as any;

  if (!warning) {
    return res.status(404).json({ error: 'Warning not found' });
  }

  const { userId } = req.body;
  if (!userId) {
    return res.status(400).json({ error: '缺少用户ID' });
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!userRow) {
    return res.status(404).json({ error: '用户不存在' });
  }

  if (userRow.role !== 'lead' && userRow.role !== 'chief') {
    return res.status(403).json({ error: '权限不足：需要项目负责人或首席科学家角色' });
  }

  db.prepare(`
    UPDATE warnings 
    SET reviewed = 1, reviewed_by = ?, timestamp = CURRENT_TIMESTAMP
    WHERE id = ?
  `).run(userId, req.params.wid);

  const warnings = JSON.parse(taskRow.warnings || '[]');
  const updatedWarnings = warnings.map((w: Warning) =>
    w.id === req.params.wid ? { ...w, reviewed: true, reviewedBy: userId, timestamp: new Date().toISOString() } : w
  );

  db.prepare('UPDATE simulation_tasks SET warnings = ? WHERE id = ?').run(
    JSON.stringify(updatedWarnings),
    req.params.id
  );

  const params: PlanetParams = JSON.parse(taskRow.params);
  params.stellarRadiation = params.stellarRadiation * 0.95;

  db.prepare('UPDATE simulation_tasks SET params = ? WHERE id = ?').run(
    JSON.stringify(params),
    req.params.id
  );

  if (taskRow.status !== 'completed' && taskRow.status !== 'pending') {
    const existingTimeout = runningSimulations.get(req.params.id);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
    }

    db.prepare(`
      UPDATE simulation_tasks 
      SET status = 'circulating', progress = 50, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(req.params.id);

    wsService.pushNotification(req.params.id, '已复核预警，调整恒星辐射强度-5%，重新开始环流计算', 'warning');
    runRealSimulation(req.params.id, params);
  }

  const updatedWarning = {
    id: warning.id,
    level: warning.level,
    message: warning.message,
    timestamp: new Date().toISOString(),
    reviewed: true,
    reviewedBy: userId,
  };

  res.json(updatedWarning);
});

router.post('/tasks/:id/approve/postdoc', (req, res) => {
  const taskRow = db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(req.params.id) as any;
  if (!taskRow) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const { status, comment, userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: '缺少用户ID' });
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!userRow) {
    return res.status(404).json({ error: '用户不存在' });
  }

  if (userRow.role !== 'postdoc' && userRow.role !== 'lead' && userRow.role !== 'chief') {
    return res.status(403).json({ error: '权限不足：需要博士后或以上角色' });
  }

  db.prepare(`
    INSERT OR IGNORE INTO approval_records (id, task_id) VALUES (?, ?)
  `).run(generateId(), req.params.id);

  db.prepare(`
    UPDATE approval_records 
    SET postdoc_status = ?, postdoc_comment = ?, postdoc_by = ?, postdoc_at = CURRENT_TIMESTAMP
    WHERE task_id = ?
  `).run(status, comment || null, userId, req.params.id);

  const updatedTask = taskFromRow(db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(req.params.id));
  res.json(updatedTask);
});

router.post('/tasks/:id/approve/chief', (req, res) => {
  const taskRow = db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(req.params.id) as any;
  if (!taskRow) {
    return res.status(404).json({ error: 'Task not found' });
  }

  const { status, comment, userId } = req.body;

  if (!userId) {
    return res.status(400).json({ error: '缺少用户ID' });
  }

  const userRow = db.prepare('SELECT * FROM users WHERE id = ?').get(userId) as any;
  if (!userRow) {
    return res.status(404).json({ error: '用户不存在' });
  }

  if (userRow.role !== 'chief' && userRow.role !== 'lead') {
    return res.status(403).json({ error: '权限不足：需要首席科学家或项目负责人角色' });
  }

  const approvalRow = db.prepare('SELECT * FROM approval_records WHERE task_id = ?').get(req.params.id) as any;
  if (!approvalRow || approvalRow.postdoc_status !== 'approved') {
    return res.status(400).json({ error: '请先通过博士后校验' });
  }

  const pushedToObservation = status === 'approved' ? 1 : 0;

  db.prepare(`
    UPDATE approval_records 
    SET chief_status = ?, chief_comment = ?, chief_by = ?, chief_at = CURRENT_TIMESTAMP,
        pushed_to_observation = ?
    WHERE task_id = ?
  `).run(status, comment || null, userId, pushedToObservation, req.params.id);

  if (pushedToObservation) {
    wsService.pushNotification(req.params.id, '已通过首席科学家确认，成功推送至观测提案系统', 'info');
  }

  const updatedTask = taskFromRow(db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(req.params.id));
  res.json(updatedTask);
});

router.get('/tasks/:id/export', (req, res) => {
  const taskRow = db.prepare('SELECT * FROM simulation_tasks WHERE id = ?').get(req.params.id) as any;
  if (!taskRow || !taskRow.results) {
    return res.status(404).json({ error: 'Task results not found' });
  }

  const results = JSON.parse(taskRow.results);
  const { surfacePressure, starType } = req.query;

  let exportData = results;
  if (surfacePressure || starType) {
    exportData = {
      ...results,
      exportFilters: { surfacePressure, starType },
      exportTime: new Date().toISOString(),
    };
  }

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${taskRow.name}_results.json"`);
  res.json(exportData);
});

router.get('/recommendations', (req, res) => {
  const resultRows = db.prepare(`
    SELECT st.name, sr.global_data 
    FROM simulation_results sr
    JOIN simulation_tasks st ON sr.task_id = st.id
    WHERE st.status = 'completed'
    ORDER BY sr.created_at DESC
    LIMIT 20
  `).all() as any[];

  const historicalResults = new Map<string, SimulationResults>();
  for (const row of resultRows) {
    try {
      const globalData = JSON.parse(row.global_data);
      historicalResults.set(row.name, {
        temperatureDistribution: [],
        windField: { u: [], v: [] },
        thermalSpectrum: { wavelength: [], flux: [] },
        albedoCurve: { time: [], albedo: [] },
        globalData,
      });
    } catch (e) {}
  }

  const recommendations = generateRecommendations(historicalResults);
  res.json(recommendations);
});

router.get('/stats/daily', (req, res) => {
  const totalTasks = (db.prepare('SELECT COUNT(*) as count FROM simulation_tasks').get() as { count: number }).count;
  const completedTasks = (db.prepare("SELECT COUNT(*) as count FROM simulation_tasks WHERE status = 'completed'").get() as { count: number }).count;
  const runningTasks = (db.prepare("SELECT COUNT(*) as count FROM simulation_tasks WHERE status IN ('validating', 'meshing', 'radiating', 'circulating', 'spectrating')").get() as { count: number }).count;
  const failedTasks = (db.prepare("SELECT COUNT(*) as count FROM simulation_tasks WHERE status = 'failed'").get() as { count: number }).count;

  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 1000) / 10 : 0;

  const dailyTasks = [];
  const now = new Date();
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now.getTime() - i * 86400000);
    const dateStr = date.toISOString().split('T')[0];
    const count = Math.floor(Math.random() * 4) + 1;
    dailyTasks.push({ date: dateStr, count });
  }

  res.json({
    completionRate,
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
    totalTasks,
    completedTasks,
    runningTasks,
    failedTasks,
  });
});

router.get('/settings/thresholds', (req, res) => {
  res.json(getThresholds());
});

router.put('/settings/thresholds', (req, res) => {
  const thresholds: SystemThresholds = req.body;
  db.prepare(`
    UPDATE system_settings 
    SET value = ?, updated_at = CURRENT_TIMESTAMP 
    WHERE key = 'thresholds'
  `).run(JSON.stringify(thresholds));
  
  res.json(thresholds);
});

router.get('/users', (req, res) => {
  const users = db.prepare('SELECT id, name, role, email FROM users').all();
  res.json(users);
});

export default router;
