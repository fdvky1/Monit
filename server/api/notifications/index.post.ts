export default defineEventHandler(async (event) => {
  const data = parseNotification(await readBody(event))
  const { sql, values } = sqlInsert('notifications', { ...data, created_at: Date.now() })
  const res = await useDB(event).prepare(`${sql} RETURNING id`).bind(...values).first<{ id: number }>()
  return { id: res!.id }
})
