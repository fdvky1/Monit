const RANGES: Record<string, number> = { '1h': 3_600_000, '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY }

export default defineEventHandler(async (event) => {
  const db = useDB(event)
  const id = routeId(event)
  const range = String(getQuery(event).range || '24h')
  const span = RANGES[range] ?? RANGES['24h']!
  const now = Date.now()
  // ~200 buckets per chart, whatever the range
  const bucket = Math.max(60_000, Math.ceil(span / 200 / 60_000) * 60_000)

  const [monitor, chart, h24, days, incidents] = await db.batch([
    db.prepare('SELECT * FROM monitors WHERE id = ?').bind(id),
    db.prepare(`SELECT (ts / ?1) * ?1 AS t, AVG(latency) AS latency, MIN(status) AS status, COUNT(*) AS n
                FROM heartbeats WHERE monitor_id = ?2 AND ts > ?3 GROUP BY t ORDER BY t`).bind(bucket, id, now - span),
    db.prepare(`SELECT SUM(status = 1) AS up, SUM(status = 0) AS down, AVG(latency) AS avg FROM heartbeats WHERE monitor_id = ? AND ts > ?`).bind(id, now - DAY),
    db.prepare(`SELECT day, up, down, maint, latency_sum, latency_count FROM stats_daily WHERE monitor_id = ? AND day >= ? ORDER BY day`).bind(id, dayKey(now - 89 * DAY)),
    db.prepare('SELECT * FROM incidents WHERE monitor_id = ? ORDER BY started_at DESC LIMIT 20').bind(id),
  ])
  const m = monitor!.results[0]
  if (!m) throw createError({ statusCode: 404, message: 'Monitor not found' })

  const dayRows = days!.results as any[]
  const uptimeFor = (n: number) => {
    const from = dayKey(now - (n - 1) * DAY)
    const rows = dayRows.filter(d => d.day >= from)
    return uptimePct(rows.reduce((a, d) => a + d.up, 0), rows.reduce((a, d) => a + d.down, 0))
  }
  const s24 = h24!.results[0] as any

  return {
    monitor: m,
    chart: chart!.results,
    bucketMs: bucket,
    stats: {
      uptime24h: uptimePct(s24?.up, s24?.down),
      uptime7d: uptimeFor(7),
      uptime30d: uptimeFor(30),
      uptime90d: uptimeFor(90),
      avgLatency24h: s24?.avg == null ? null : Math.round(s24.avg),
    },
    days: dayRows,
    incidents: incidents!.results,
  }
})
