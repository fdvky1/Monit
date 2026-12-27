import type { D1Database } from '@cloudflare/workers-types'

/** True when the monitor appears on at least one published status page. */
export async function isPublicMonitor(db: D1Database, id: number) {
  const row = await db.prepare(
    `SELECT 1 FROM status_pages p, json_each(p.config, '$.sections') s, json_each(s.value, '$.monitors') m
     WHERE p.published = 1 AND m.value = ? LIMIT 1`,
  ).bind(id).first()
  return Boolean(row)
}
