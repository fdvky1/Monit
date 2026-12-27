export default defineEventHandler(async (event) => {
  const id = routeId(event)
  await useDB(event).prepare('DELETE FROM monitors WHERE id = ?').bind(id).run()
  return { ok: true }
})
