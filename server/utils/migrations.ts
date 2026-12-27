import type { D1Database } from '@cloudflare/workers-types'

// Append-only. Never edit a migration that has shipped; add a new one.
export const MIGRATIONS: { id: string, sql: string[] }[] = [
  {
    id: '0001_init',
    sql: [
      `CREATE TABLE monitors (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        type TEXT NOT NULL DEFAULT 'http',
        url TEXT,
        method TEXT NOT NULL DEFAULT 'GET',
        headers TEXT,
        body TEXT,
        expected_status TEXT NOT NULL DEFAULT '200-299',
        keyword TEXT,
        keyword_invert INTEGER NOT NULL DEFAULT 0,
        hostname TEXT,
        port INTEGER,
        dns_record_type TEXT NOT NULL DEFAULT 'A',
        timeout_ms INTEGER NOT NULL DEFAULT 10000,
        retries INTEGER NOT NULL DEFAULT 0,
        follow_redirects INTEGER NOT NULL DEFAULT 1,
        upside_down INTEGER NOT NULL DEFAULT 0,
        cron TEXT NOT NULL DEFAULT '*/5 * * * *',
        timezone TEXT NOT NULL DEFAULT 'UTC',
        push_token TEXT UNIQUE,
        notification_ids TEXT NOT NULL DEFAULT '[]',
        active INTEGER NOT NULL DEFAULT 1,
        status INTEGER NOT NULL DEFAULT 2,
        last_check_at INTEGER,
        last_tick_at INTEGER,
        last_push_at INTEGER,
        next_run_at INTEGER,
        last_latency INTEGER,
        last_message TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      `CREATE INDEX idx_monitors_due ON monitors (active, next_run_at)`,
      `CREATE TABLE heartbeats (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        monitor_id INTEGER NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
        ts INTEGER NOT NULL,
        status INTEGER NOT NULL,
        latency INTEGER,
        message TEXT
      )`,
      `CREATE INDEX idx_heartbeats_monitor_ts ON heartbeats (monitor_id, ts)`,
      `CREATE INDEX idx_heartbeats_ts ON heartbeats (ts)`,
      `CREATE TABLE stats_daily (
        monitor_id INTEGER NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
        day TEXT NOT NULL,
        up INTEGER NOT NULL DEFAULT 0,
        down INTEGER NOT NULL DEFAULT 0,
        maint INTEGER NOT NULL DEFAULT 0,
        latency_sum INTEGER NOT NULL DEFAULT 0,
        latency_count INTEGER NOT NULL DEFAULT 0,
        PRIMARY KEY (monitor_id, day)
      )`,
      `CREATE TABLE incidents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        monitor_id INTEGER NOT NULL REFERENCES monitors(id) ON DELETE CASCADE,
        started_at INTEGER NOT NULL,
        resolved_at INTEGER,
        cause TEXT
      )`,
      `CREATE INDEX idx_incidents_monitor ON incidents (monitor_id, started_at)`,
      `CREATE TABLE notifications (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        config TEXT NOT NULL DEFAULT '{}',
        is_default INTEGER NOT NULL DEFAULT 0,
        active INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL
      )`,
      `CREATE TABLE status_pages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        slug TEXT NOT NULL UNIQUE,
        title TEXT NOT NULL,
        description TEXT,
        logo_key TEXT,
        accent_color TEXT NOT NULL DEFAULT '#16a34a',
        theme TEXT NOT NULL DEFAULT 'auto',
        footer_text TEXT,
        config TEXT NOT NULL DEFAULT '{"sections":[],"showUptime":true,"showLatency":false}',
        published INTEGER NOT NULL DEFAULT 1,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      `CREATE TABLE announcements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        status_page_id INTEGER REFERENCES status_pages(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        body TEXT,
        severity TEXT NOT NULL DEFAULT 'info',
        state TEXT NOT NULL DEFAULT 'investigating',
        monitor_ids TEXT NOT NULL DEFAULT '[]',
        starts_at INTEGER NOT NULL,
        ends_at INTEGER,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      `CREATE INDEX idx_announcements_time ON announcements (starts_at)`,
      `CREATE TABLE announcement_updates (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        announcement_id INTEGER NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
        state TEXT NOT NULL,
        message TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )`,
      `CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
      `CREATE TABLE login_attempts (ip TEXT NOT NULL, ts INTEGER NOT NULL)`,
      `CREATE INDEX idx_login_attempts ON login_attempts (ip, ts)`,
      `INSERT INTO settings (key, value) VALUES ('retention_days', '30'), ('site_name', 'Monit*')`,
    ],
  },
]

export async function pendingMigrations(db: D1Database) {
  await db.prepare('CREATE TABLE IF NOT EXISTS _migrations (id TEXT PRIMARY KEY, applied_at INTEGER NOT NULL)').run()
  const { results } = await db.prepare('SELECT id FROM _migrations').all<{ id: string }>()
  const done = new Set(results.map(r => r.id))
  return MIGRATIONS.filter(m => !done.has(m.id))
}

export async function runMigrations(db: D1Database) {
  const applied: string[] = []
  for (const m of await pendingMigrations(db)) {
    // db.batch runs as one transaction, so a failed migration leaves nothing half-applied
    await db.batch([
      ...m.sql.map(s => db.prepare(s)),
      db.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)').bind(m.id, Date.now()),
    ])
    applied.push(m.id)
  }
  return applied
}

let initialized = false
export async function isInitialized(db: D1Database) {
  if (initialized) return true
  try {
    initialized = (await pendingMigrations(db)).length === 0
  }
  catch {
    initialized = false
  }
  return initialized
}
