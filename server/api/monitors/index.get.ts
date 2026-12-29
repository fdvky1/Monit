import type { Monitor } from '#shared/utils/status'

export default defineEventHandler(async (event) => {
  const db = useDB(event)
  // pickers (announcements, status page editor) only need names; skip the heartbeat scans
  if (getQuery(event).basic) return (await db.prepare('SELECT id, name FROM monitors ORDER BY name COLLATE NOCASE').all()).results
  const since = Date.now() - DAY
  const [monitors, stats, beats] = await db.batch([
    db.prepare('SELECT * FROM monitors ORDER BY name COLLATE NOCASE'),
    db.prepare(`SELECT monitor_id, SUM(status = 1) AS up, SUM(status = 0) AS down, AVG(latency) AS avg_latency
                FROM heartbeats WHERE ts > ? GROUP BY monitor_id`).bind(since),
    // per-monitor LIMIT walks idx_heartbeats_monitor_ts backwards: reads 40 rows per monitor, not the whole day
    db.prepare(`SELECT h.monitor_id, h.ts, h.status, h.latency, h.message FROM monitors m JOIN heartbeats h
                ON h.id IN (SELECT id FROM heartbeats WHERE monitor_id = m.id AND ts > ? ORDER BY ts DESC LIMIT 40)
                ORDER BY h.ts`).bind(since),
  ])
  const statMap = new Map((stats!.results as any[]).map(s => [s.monitor_id, s]))
  const beatMap = Map.groupBy(beats!.results as any[], b => b.monitor_id)
  return (monitors!.results as unknown as Monitor[]).map((m) => {
    const s = statMap.get(m.id)
    return {
      ...m,
      uptime24h: uptimePct(s?.up, s?.down),
      avgLatency24h: s?.avg_latency == null ? null : Math.round(s.avg_latency),
      heartbeats: (beatMap.get(m.id) ?? []).map(({ monitor_id, ...b }) => b),
    }
  })
})
