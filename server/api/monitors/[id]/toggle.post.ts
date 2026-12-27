import type { Monitor } from '#shared/utils/status'

export default defineEventHandler(async (event) => {
  const db = useDB(event)
  const id = routeId(event)
  const { active } = await readBody<{ active: boolean }>(event)
  const m = await db.prepare('SELECT cron, timezone FROM monitors WHERE id = ?').bind(id).first<Pick<Monitor, 'cron' | 'timezone'>>()
  if (!m) throw createError({ statusCode: 404, message: 'Monitor not found' })
  const now = Date.now()
  await db.prepare('UPDATE monitors SET active = ?, next_run_at = ?, status = CASE WHEN ? THEN 2 ELSE status END, last_tick_at = ?, updated_at = ? WHERE id = ?')
    .bind(active ? 1 : 0, active ? nextRunAt(m.cron, m.timezone, now) : null, active ? 1 : 0, now, now, id).run()
  return { ok: true }
})
