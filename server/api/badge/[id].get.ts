import { STATUS_LABEL } from '#shared/utils/status'

// shields.io-style SVG badge: /api/badge/1?type=status|uptime|latency&days=1|7|30|90
const COLORS: Record<string, string> = { green: '#16a34a', red: '#dc2626', amber: '#d97706', blue: '#2563eb', gray: '#71717a' }
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

function badge(label: string, value: string, color: string) {
  const w = (t: string) => Math.round(t.length * 6.5 + 12)
  const lw = w(label)
  const vw = w(value)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${lw + vw}" height="20" role="img" aria-label="${esc(label)}: ${esc(value)}">
<clipPath id="r"><rect width="${lw + vw}" height="20" rx="3"/></clipPath>
<g clip-path="url(#r)"><rect width="${lw}" height="20" fill="#555"/><rect x="${lw}" width="${vw}" height="20" fill="${color}"/></g>
<g fill="#fff" text-anchor="middle" font-family="Verdana,DejaVu Sans,sans-serif" font-size="11">
<text x="${lw / 2}" y="14">${esc(label)}</text><text x="${lw + vw / 2}" y="14">${esc(value)}</text></g></svg>`
}

export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const db = useDB(event)
  const q = getQuery(event)
  const type = String(q.type ?? 'status')
  const days = [1, 7, 30, 90].includes(Number(q.days)) ? Number(q.days) : 30
  // one D1 round trip instead of three
  const [isPublic, monitor, uptime] = await db.batch([
    publicMonitorQuery(db, id),
    db.prepare('SELECT name, status, active, last_latency FROM monitors WHERE id = ?').bind(id),
    db.prepare('SELECT SUM(up) AS up, SUM(down) AS down FROM stats_daily WHERE monitor_id = ? AND day >= ?').bind(id, dayKey(Date.now() - (days - 1) * DAY)),
  ])
  const m = monitor!.results[0] as any
  if (!isPublic!.results.length || !m) throw createError({ statusCode: 404, message: 'Badge not available' })
  const label = String(q.label ?? (type === 'status' ? m.name : type)).slice(0, 40)
  let svg: string

  if (type === 'uptime') {
    const s = uptime!.results[0] as { up: number | null, down: number | null } | undefined
    const pct = uptimePct(s?.up ?? 0, s?.down ?? 0)
    svg = badge(`${label} ${days}d`, pct == null ? 'n/a' : `${pct.toFixed(2)}%`, pct == null ? COLORS.gray! : pct >= 99 ? COLORS.green! : pct >= 95 ? COLORS.amber! : COLORS.red!)
  }
  else if (type === 'latency') {
    svg = badge(label, m.last_latency == null ? 'n/a' : `${m.last_latency} ms`, COLORS.blue!)
  }
  else {
    const color = !m.active ? COLORS.gray! : [COLORS.red, COLORS.green, COLORS.amber, COLORS.blue][m.status]!
    svg = badge(label, m.active ? STATUS_LABEL[m.status]!.toLowerCase() : 'paused', color)
  }
  setHeaders(event, { 'content-type': 'image/svg+xml; charset=utf-8', 'cache-control': 'public, max-age=60' })
  return svg
})
