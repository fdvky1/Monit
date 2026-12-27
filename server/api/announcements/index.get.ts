export default defineEventHandler(async (event) => {
  const db = useDB(event)
  const { results } = await db.prepare(
    `SELECT a.*, p.title AS status_page_title FROM announcements a LEFT JOIN status_pages p ON p.id = a.status_page_id
     ORDER BY (a.state = 'resolved'), a.starts_at DESC LIMIT 200`,
  ).all()
  return attachUpdates(db, results)
})
