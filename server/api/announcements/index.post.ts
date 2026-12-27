export default defineEventHandler(async (event) => {
  const db = useDB(event)
  const data = parseAnnouncement(await readBody(event))
  const now = Date.now()
  const { sql, values } = sqlInsert('announcements', { ...data, created_at: now, updated_at: now })
  const res = await db.prepare(`${sql} RETURNING id`).bind(...values).first<{ id: number }>()
  if (data.body) {
    await db.prepare('INSERT INTO announcement_updates (announcement_id, state, message, created_at) VALUES (?, ?, ?, ?)')
      .bind(res!.id, data.state, data.body, now).run()
  }
  return { id: res!.id }
})
