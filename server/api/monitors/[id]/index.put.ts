import type { Monitor } from '#shared/utils/status'

export default defineEventHandler(async (event) => {
  const db = useDB(event)
  const id = routeId(event)
  const existing = await db.prepare('SELECT * FROM monitors WHERE id = ?').bind(id).first<Monitor>()
  if (!existing) throw createError({ statusCode: 404, message: 'Monitor not found' })
  const data = parseMonitor(await readBody(event))
  const now = Date.now()
  const row = {
    ...data,
    push_token: data.type === 'push' ? (existing.push_token ?? crypto.randomUUID().replaceAll('-', '')) : existing.push_token,
    next_run_at: data.active ? nextRunAt(data.cron, data.timezone, now) : null,
    // a type or target change makes the old state meaningless
    status: existing.type !== data.type || existing.url !== data.url || existing.hostname !== data.hostname ? 2 : existing.status,
    updated_at: now,
  }
  const { sql, values } = sqlUpdate('monitors', row, id)
  await db.prepare(sql).bind(...values).run()
  return { id }
})
