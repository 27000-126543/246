import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '..', 'exoplanet.db');
export const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('postdoc', 'chief', 'lead', 'member')),
      email TEXT UNIQUE NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS simulation_tasks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      params JSON NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      progress INTEGER DEFAULT 0,
      escape_count INTEGER DEFAULT 0,
      metrics JSON,
      warnings JSON DEFAULT '[]',
      results JSON,
      created_by TEXT REFERENCES users(id),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  try {
    db.prepare('ALTER TABLE simulation_tasks ADD COLUMN metrics JSON').run();
  } catch (e) {}
  try {
    db.prepare("ALTER TABLE simulation_tasks ADD COLUMN warnings JSON DEFAULT '[]'").run();
  } catch (e) {}
  try {
    db.prepare('ALTER TABLE simulation_tasks ADD COLUMN results JSON').run();
  } catch (e) {}

  db.exec(`

    CREATE TABLE IF NOT EXISTS simulation_metrics (
      id TEXT PRIMARY KEY,
      task_id TEXT REFERENCES simulation_tasks(id) ON DELETE CASCADE,
      temperature_gradient JSON NOT NULL,
      wind_speed JSON NOT NULL,
      escape_rate JSON NOT NULL,
      instability_index REAL NOT NULL,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS warnings (
      id TEXT PRIMARY KEY,
      task_id TEXT REFERENCES simulation_tasks(id) ON DELETE CASCADE,
      level TEXT NOT NULL CHECK (level IN ('info', 'warning', 'critical')),
      message TEXT NOT NULL,
      reviewed BOOLEAN DEFAULT 0,
      reviewed_by TEXT REFERENCES users(id),
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS approval_records (
      id TEXT PRIMARY KEY,
      task_id TEXT UNIQUE REFERENCES simulation_tasks(id) ON DELETE CASCADE,
      postdoc_status TEXT DEFAULT 'pending',
      postdoc_comment TEXT,
      postdoc_by TEXT REFERENCES users(id),
      postdoc_at DATETIME,
      chief_status TEXT DEFAULT 'pending',
      chief_comment TEXT,
      chief_by TEXT REFERENCES users(id),
      chief_at DATETIME,
      pushed_to_observation BOOLEAN DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS simulation_results (
      id TEXT PRIMARY KEY,
      task_id TEXT UNIQUE REFERENCES simulation_tasks(id) ON DELETE CASCADE,
      temperature_distribution JSON NOT NULL,
      wind_field JSON NOT NULL,
      thermal_spectrum JSON NOT NULL,
      albedo_curve JSON NOT NULL,
      global_data JSON NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      id TEXT PRIMARY KEY,
      key TEXT UNIQUE NOT NULL,
      value JSON NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCount.count === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (id, name, role, email) VALUES (?, ?, ?, ?)
    `);
    insertUser.run('u001', '张博士后', 'postdoc', 'zhang@exoplanet-lab.edu');
    insertUser.run('u002', '李首席科学家', 'chief', 'li@exoplanet-lab.edu');
    insertUser.run('u003', '王项目负责人', 'lead', 'wang@exoplanet-lab.edu');
    insertUser.run('u004', '陈研究员', 'member', 'chen@exoplanet-lab.edu');
  }

  const settingsCount = db.prepare('SELECT COUNT(*) as count FROM system_settings').get() as { count: number };
  if (settingsCount.count === 0) {
    db.prepare(`
      INSERT INTO system_settings (id, key, value) VALUES (?, ?, ?)
    `).run('s001', 'thresholds', JSON.stringify({
      instability: 0.8,
      escapeRate: 1e-5,
      temperatureGradient: 10
    }));
  }
}
