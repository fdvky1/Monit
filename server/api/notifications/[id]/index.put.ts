export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const { sql, values } = sqlUpdate('notifications', parseNotification(await readBody(event)), id)
  await useDB(event).prepare(sql).bind(...values).run()
  return { id }
})
