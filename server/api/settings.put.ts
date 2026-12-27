export default defineEventHandler(async (event) => {
  const b = await readBody<{ site_name?: string, retention_days?: number }>(event)
  const name = String(b.site_name ?? '').trim().slice(0, 100)
  const days = Math.round(Number(b.retention_days))
  if (!name) bad('Site name is required')
  if (!(days >= 1 && days <= 365)) bad('Retention must be between 1 and 365 days')
  const db = useDB(event)
  const upsert = `INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value`
  await db.batch([db.prepare(upsert).bind('site_name', name), db.prepare(upsert).bind('retention_days', String(days))])
  return { ok: true }
})
