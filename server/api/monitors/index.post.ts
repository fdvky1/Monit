export default defineEventHandler(async (event) => {
  const db = useDB(event)
  const data = parseMonitor(await readBody(event))
  const now = Date.now()
  const row = {
    ...data,
    push_token: data.type === 'push' ? crypto.randomUUID().replaceAll('-', '') : null,
    next_run_at: data.active ? nextRunAt(data.cron, data.timezone, now) : null,
    created_at: now,
    updated_at: now,
  }
  const { sql, values } = sqlInsert('monitors', row)
  const res = await db.prepare(`${sql} RETURNING id`).bind(...values).first<{ id: number }>()
  return { id: res!.id }
})
