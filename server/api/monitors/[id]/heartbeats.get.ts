export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const q = getQuery(event)
  const limit = Math.min(200, Math.max(1, Number(q.limit) || 50))
  const before = Number(q.before) || Number.MAX_SAFE_INTEGER
  const onlyDown = q.status === 'down'
  const { results } = await useDB(event).prepare(
    `SELECT id, ts, status, latency, message FROM heartbeats WHERE monitor_id = ? AND ts < ? ${onlyDown ? 'AND status = 0' : ''} ORDER BY ts DESC LIMIT ?`,
  ).bind(id, before, limit).all()
  return results
})
