export default defineEventHandler(async (event) => {
  const { results } = await useDB(event).prepare(
    `SELECT i.*, m.name AS monitor_name FROM incidents i JOIN monitors m ON m.id = i.monitor_id ORDER BY i.started_at DESC LIMIT 25`,
  ).all()
  return results
})
