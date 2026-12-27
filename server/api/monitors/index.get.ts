import type { Monitor } from '#shared/utils/status'

export default defineEventHandler(async (event) => {
  const db = useDB(event)
  const since = Date.now() - 86_400_000
  const [monitors, stats, beats] = await db.batch([
    db.prepare('SELECT * FROM monitors ORDER BY name COLLATE NOCASE'),
    db.prepare(`SELECT monitor_id, SUM(status = 1) AS up, SUM(status = 0) AS down, AVG(latency) AS avg_latency
                FROM heartbeats WHERE ts > ? GROUP BY monitor_id`).bind(since),
    db.prepare(`SELECT monitor_id, ts, status, latency, message FROM (
                  SELECT *, ROW_NUMBER() OVER (PARTITION BY monitor_id ORDER BY ts DESC) AS rn FROM heartbeats WHERE ts > ?
                ) WHERE rn <= 40 ORDER BY ts`).bind(since),
  ])
  const statMap = new Map((stats!.results as any[]).map(s => [s.monitor_id, s]))
  const beatMap = new Map<number, any[]>()
  for (const b of beats!.results as any[]) {
    if (!beatMap.has(b.monitor_id)) beatMap.set(b.monitor_id, [])
    beatMap.get(b.monitor_id)!.push({ ts: b.ts, status: b.status, latency: b.latency, message: b.message })
  }
  return (monitors!.results as unknown as Monitor[]).map((m) => {
    const s = statMap.get(m.id)
    const total = (s?.up ?? 0) + (s?.down ?? 0)
    return {
      ...m,
      uptime24h: total ? (s.up / total) * 100 : null,
      avgLatency24h: s?.avg_latency == null ? null : Math.round(s.avg_latency),
      heartbeats: beatMap.get(m.id) ?? [],
    }
  })
})
