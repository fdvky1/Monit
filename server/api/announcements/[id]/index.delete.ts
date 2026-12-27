export default defineEventHandler(async (event) => {
  await useDB(event).prepare('DELETE FROM announcements WHERE id = ?').bind(routeId(event)).run()
  return { ok: true }
})
