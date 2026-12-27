export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const db = useDB(event)
  // drop the id from every monitor that references it
  await db.batch([
    db.prepare(`UPDATE monitors SET notification_ids = (SELECT json_group_array(value) FROM json_each(monitors.notification_ids) WHERE value != ?1)
                WHERE EXISTS (SELECT 1 FROM json_each(monitors.notification_ids) WHERE value = ?1)`).bind(id),
    db.prepare('DELETE FROM notifications WHERE id = ?').bind(id),
  ])
  return { ok: true }
})
