export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const db = useDB(event)
  const old = await db.prepare('SELECT logo_key FROM status_pages WHERE id = ?').bind(id).first<{ logo_key: string | null }>()
  await db.prepare('DELETE FROM status_pages WHERE id = ?').bind(id).run()
  if (old?.logo_key) event.waitUntil(deleteAsset(event, old.logo_key))
  return { ok: true }
})
