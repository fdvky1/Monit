export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const data = parseStatusPage(await readBody(event))
  const db = useDB(event)
  const old = await db.prepare('SELECT logo_key FROM status_pages WHERE id = ?').bind(id).first<{ logo_key: string | null }>()
  if (!old) throw createError({ statusCode: 404, message: 'Status page not found' })
  const { sql, values } = sqlUpdate('status_pages', { ...data, updated_at: Date.now() }, id)
  try {
    await db.prepare(sql).bind(...values).run()
  }
  catch (e: any) {
    if (String(e?.message).includes('UNIQUE')) bad(`Slug "${data.slug}" is already taken`)
    throw e
  }
  if (old.logo_key && old.logo_key !== data.logo_key) event.waitUntil(deleteAsset(event, old.logo_key))
  return { id }
})
