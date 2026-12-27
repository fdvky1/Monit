import type { D1Database } from '@cloudflare/workers-types'

// SQL files in /migrations are shared with `wrangler d1 migrations apply`, and both record
// applied files in wrangler's d1_migrations table, so either path skips what the other ran.
// Append-only: never edit a migration that has shipped; add a new file.
async function migrationFiles() {
  const storage = useStorage('assets:migrations')
  const keys = (await storage.getKeys()).filter(k => k.endsWith('.sql')).sort()
  return Promise.all(keys.map(async k => ({ name: k, sql: String(await storage.getItem(k)) })))
}

export async function pendingMigrations(db: D1Database) {
  await db.prepare(`CREATE TABLE IF NOT EXISTS d1_migrations (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP NOT NULL)`).run()
  const { results } = await db.prepare('SELECT name FROM d1_migrations').all<{ name: string }>()
  const done = new Set(results.map(r => r.name))
  return (await migrationFiles()).filter(m => !done.has(m.name))
}

export async function runMigrations(db: D1Database) {
  const applied: string[] = []
  for (const m of await pendingMigrations(db)) {
    // statements end with ";" at end of line; db.batch is one transaction, so nothing is half-applied
    const statements = m.sql.split(/;\s*$/m).map(s => s.trim()).filter(Boolean)
    await db.batch([
      ...statements.map(s => db.prepare(s)),
      db.prepare('INSERT INTO d1_migrations (name) VALUES (?)').bind(m.name),
    ])
    applied.push(m.name)
  }
  return applied
}

let initialized = false
/** Memoized once true. The scheduler pauses until every migration has been applied. */
export async function isInitialized(db: D1Database) {
  if (initialized) return true
  initialized = (await pendingMigrations(db)).length === 0
  return initialized
}
