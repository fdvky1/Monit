export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const { sql, values } = sqlUpdate('announcements', { ...parseAnnouncement(await readBody(event)), updated_at: Date.now() }, id)
  await useDB(event).prepare(sql).bind(...values).run()
  return { id }
})
