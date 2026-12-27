import type { D1Database } from '@cloudflare/workers-types'

export async function attachUpdates(db: D1Database, rows: any[]) {
  if (!rows.length) return []
  const { results } = await db.prepare(
    `SELECT * FROM announcement_updates WHERE announcement_id IN (SELECT value FROM json_each(?)) ORDER BY created_at DESC`,
  ).bind(JSON.stringify(rows.map(r => r.id))).all<any>()
  return rows.map(r => ({
    ...r,
    monitor_ids: JSON.parse(r.monitor_ids || '[]'),
    updates: results.filter(u => u.announcement_id === r.id),
  }))
}
