import type { Monitor } from '#shared/utils/status'

export default defineEventHandler(async (event) => {
  const db = useDB(event)
  const id = routeId(event)
  const m = await db.prepare('SELECT * FROM monitors WHERE id = ?').bind(id).first<Monitor>()
  if (!m) throw createError({ statusCode: 404, message: 'Monitor not found' })
  if (m.type === 'push') throw createError({ statusCode: 400, message: 'Push monitors are checked by incoming requests' })
  const maint = await maintenanceMonitorIds(db, Date.now())
  const outcome = await checkMonitor(db, m, maint)
  await db.batch(outcome.statements)
  if (outcome.alert) event.waitUntil(dispatchAlerts(db, [outcome.alert]))
  return db.prepare('SELECT status, last_latency, last_message, last_check_at FROM monitors WHERE id = ?').bind(id).first()
})
