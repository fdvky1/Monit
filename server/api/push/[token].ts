import type { Monitor } from '#shared/utils/status'

// GET or POST /api/push/:token?status=up|down&msg=...&ping=123
export default defineEventHandler(async (event) => {
  if (!['GET', 'POST'].includes(event.method)) throw createError({ statusCode: 405 })
  const token = String(getRouterParam(event, 'token') ?? '')
  if (!/^[a-f0-9]{32}$/.test(token)) throw createError({ statusCode: 404, message: 'Unknown push token' })
  const db = useDB(event)
  const m = await db.prepare(`SELECT * FROM monitors WHERE push_token = ? AND type = 'push'`).bind(token).first<Monitor>()
  if (!m) throw createError({ statusCode: 404, message: 'Unknown push token' })
  if (!m.active) return { ok: false, message: 'Monitor is paused' }

  const q = getQuery(event)
  const now = Date.now()
  const ping = Number(q.ping)
  const result = {
    ok: String(q.status ?? 'up').toLowerCase() !== 'down',
    latency: Number.isFinite(ping) && ping >= 0 ? Math.round(ping) : null,
    message: String(q.msg ?? 'OK').slice(0, 500),
  }
  const outcome = recordResult(db, m, result, now, (await maintenanceMonitorIds(db, now)).has(m.id))
  await db.batch([...outcome.statements, db.prepare('UPDATE monitors SET last_push_at = ? WHERE id = ?').bind(now, m.id)])
  if (outcome.alert) event.waitUntil(dispatchAlerts(db, [outcome.alert]))
  return { ok: true }
})
