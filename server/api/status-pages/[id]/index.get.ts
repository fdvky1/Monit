export default defineEventHandler(async (event) => {
  const p = await useDB(event).prepare('SELECT * FROM status_pages WHERE id = ?').bind(routeId(event)).first<any>()
  if (!p) throw createError({ statusCode: 404, message: 'Status page not found' })
  return { ...p, config: JSON.parse(p.config) }
})
