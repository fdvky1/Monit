import { STATUS, type StatusPageConfig } from '#shared/utils/status'

const DAY = 86_400_000

export default defineEventHandler(async (event) => {
  const db = useDB(event)
  const slug = String(getRouterParam(event, 'slug') ?? '').toLowerCase()
  const page = await db.prepare('SELECT * FROM status_pages WHERE slug = ?').bind(slug).first<any>()
  // unpublished pages are visible to the signed-in admin only (preview)
  if (!page || (!page.published && !(await getUserSession(event)).user)) {
    throw createError({ statusCode: 404, message: 'Status page not found' })
  }
  const config = JSON.parse(page.config) as StatusPageConfig
  const ids = [...new Set(config.sections.flatMap(s => s.monitors))]
  const now = Date.now()
  const idsJson = JSON.stringify(ids)

  const [monitors, days, last24, announcements, site] = await db.batch([
    db.prepare(`SELECT id, name, type, status, active, last_check_at, last_latency FROM monitors WHERE id IN (SELECT value FROM json_each(?))`).bind(idsJson),
    db.prepare(`SELECT monitor_id, day, up, down, maint, latency_sum, latency_count FROM stats_daily
                WHERE monitor_id IN (SELECT value FROM json_each(?)) AND day >= ? ORDER BY day`).bind(idsJson, dayKey(now - 89 * DAY)),
    db.prepare(`SELECT monitor_id, SUM(status = 1) AS up, SUM(status = 0) AS down FROM heartbeats
                WHERE monitor_id IN (SELECT value FROM json_each(?)) AND ts > ? GROUP BY monitor_id`).bind(idsJson, now - DAY),
    db.prepare(`SELECT * FROM announcements WHERE (status_page_id = ?1 OR status_page_id IS NULL)
                AND (state != 'resolved' OR updated_at > ?2) AND starts_at <= ?3 ORDER BY starts_at DESC LIMIT 20`)
      .bind(page.id, now - 7 * DAY, now + 30 * DAY),
    db.prepare(`SELECT value FROM settings WHERE key = 'site_name'`),
  ])

  const byId = new Map((monitors!.results as any[]).map(m => [m.id, m]))
  const daysBy = new Map<number, any[]>()
  for (const d of days!.results as any[]) {
    if (!daysBy.has(d.monitor_id)) daysBy.set(d.monitor_id, [])
    daysBy.get(d.monitor_id)!.push({ day: d.day, up: d.up, down: d.down, maint: d.maint, latency: d.latency_count ? Math.round(d.latency_sum / d.latency_count) : null })
  }
  const h24 = new Map((last24!.results as any[]).map(r => [r.monitor_id, r]))
  const pct = (up: number, down: number) => (up + down ? (up / (up + down)) * 100 : null)

  const sections = config.sections.map(s => ({
    name: s.name,
    monitors: s.monitors.map(id => byId.get(id)).filter(Boolean).map((m) => {
      const d = daysBy.get(m.id) ?? []
      const r = h24.get(m.id)
      return {
        id: m.id,
        name: m.name,
        status: m.active ? m.status : null,
        lastCheckAt: m.last_check_at,
        latency: config.showLatency ? m.last_latency : null,
        uptime24h: r ? pct(r.up, r.down) : null,
        uptime90d: pct(d.reduce((a, x) => a + x.up, 0), d.reduce((a, x) => a + x.down, 0)),
        days: d.map(x => (config.showLatency ? x : { ...x, latency: undefined })),
      }
    }),
  }))

  const anns = await attachUpdates(db, announcements!.results as any[])
  const all = sections.flatMap(s => s.monitors).filter(m => m.status !== null)
  const down = all.filter(m => m.status === STATUS.DOWN).length
  const activeAnns = anns.filter(a => a.state !== 'resolved' && a.starts_at <= now)
  const overall
    = down && down === all.length ? 'major'
      : down || activeAnns.some(a => a.severity === 'major') ? 'partial'
        : activeAnns.some(a => a.severity === 'maintenance') || all.some(m => m.status === STATUS.MAINTENANCE) ? 'maintenance'
          : activeAnns.some(a => a.severity === 'minor') ? 'degraded'
            : 'operational'

  // published pages are the same for everyone: edge-cache 60s (one Worker run per minute at most);
  // drafts are admin-only previews and keep the private default
  if (page.published) setHeader(event, 'cache-control', 'public, max-age=0, s-maxage=60')
  return {
    siteName: (site!.results[0] as any)?.value ?? 'Monit*',
    page: {
      slug: page.slug,
      title: page.title,
      description: page.description,
      logoUrl: page.logo_key ? `/api/assets/${page.logo_key}` : null,
      accentColor: page.accent_color,
      theme: page.theme,
      footerText: page.footer_text,
      published: !!page.published,
      showUptime: config.showUptime,
      showLatency: config.showLatency,
    },
    overall,
    sections,
    announcements: anns.map(a => ({
      id: a.id, title: a.title, body: a.body, severity: a.severity, state: a.state,
      starts_at: a.starts_at, ends_at: a.ends_at, updated_at: a.updated_at,
      affected: (a.monitor_ids as number[]).map(id => byId.get(id)?.name).filter(Boolean),
      updates: a.updates.map((u: any) => ({ state: u.state, message: u.message, created_at: u.created_at })),
    })),
    generatedAt: now,
  }
})
