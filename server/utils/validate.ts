import { MONITOR_TYPES, NOTIFICATION_TYPES, SEVERITIES, ANNOUNCEMENT_STATES, type MonitorType } from '#shared/utils/status'

export function bad(message: string): never {
  throw createError({ statusCode: 400, message })
}

const str = (v: unknown, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '')
const int = (v: unknown, min: number, max: number, def: number) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : def
}
const ids = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map(Number).filter(n => Number.isInteger(n) && n > 0))] : [])

const HTTP_METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']
const DNS_TYPES = ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'CAA', 'SRV']

export function parseMonitor(b: any) {
  const type = str(b.type) as MonitorType
  if (!MONITOR_TYPES.includes(type)) bad('Invalid monitor type')
  const name = str(b.name, 120)
  if (!name) bad('Name is required')

  const cron = str(b.cron, 100) || '*/5 * * * *'
  const timezone = str(b.timezone, 64) || 'UTC'
  if (!isValidTimezone(timezone)) bad(`Unknown timezone "${timezone}"`)
  const cronError = validateCron(cron, timezone)
  if (cronError) bad(`Cron: ${cronError}`)

  const m = {
    name,
    description: str(b.description, 500) || null,
    type,
    url: null as string | null,
    method: 'GET',
    headers: null as string | null,
    body: null as string | null,
    expected_status: '200-299',
    keyword: null as string | null,
    keyword_invert: b.keyword_invert ? 1 : 0,
    hostname: null as string | null,
    port: null as number | null,
    dns_record_type: 'A',
    timeout_ms: int(b.timeout_ms, 1000, 30_000, 10_000),
    retries: int(b.retries, 0, 3, 0),
    follow_redirects: b.follow_redirects === false || b.follow_redirects === 0 ? 0 : 1,
    upside_down: b.upside_down ? 1 : 0,
    cron,
    timezone,
    notification_ids: JSON.stringify(ids(b.notification_ids)),
    active: b.active === false || b.active === 0 ? 0 : 1,
  }

  if (type === 'http' || type === 'keyword') {
    const url = str(b.url, 2000)
    try {
      const u = new URL(url)
      if (!['http:', 'https:'].includes(u.protocol)) throw new Error('protocol')
    }
    catch {
      bad('URL must be a valid http(s) URL')
    }
    m.url = url
    m.method = HTTP_METHODS.includes(str(b.method).toUpperCase()) ? str(b.method).toUpperCase() : 'GET'
    m.expected_status = str(b.expected_status, 100) || '200-299'
    if (!/^\s*\d{3}(\s*-\s*\d{3})?(\s*,\s*\d{3}(\s*-\s*\d{3})?)*\s*$/.test(m.expected_status)) bad('Expected status must look like "200-299,301"')
    m.body = str(b.body, 10_000) || null
    const headers = str(b.headers, 5000)
    if (headers) {
      try {
        const h = JSON.parse(headers)
        if (typeof h !== 'object' || Array.isArray(h) || !h) throw new Error('shape')
      }
      catch {
        bad('Headers must be a JSON object, e.g. {"Authorization": "Bearer ..."}')
      }
      m.headers = headers
    }
    if (type === 'keyword') {
      m.keyword = str(b.keyword, 500)
      if (!m.keyword) bad('Keyword is required')
    }
  }
  if (type === 'tcp' || type === 'dns') {
    m.hostname = str(b.hostname, 253)
    if (!/^[a-z0-9.-]+$|^\[?[0-9a-f:]+\]?$/i.test(m.hostname)) bad('Hostname is invalid')
  }
  if (type === 'tcp') {
    m.port = int(b.port, 1, 65535, 0)
    if (!m.port) bad('Port is required')
  }
  if (type === 'dns') {
    m.dns_record_type = DNS_TYPES.includes(str(b.dns_record_type).toUpperCase()) ? str(b.dns_record_type).toUpperCase() : 'A'
    m.keyword = str(b.keyword, 500) || null
  }
  return m
}

export function parseNotification(b: any) {
  const type = str(b.type)
  if (!(NOTIFICATION_TYPES as readonly string[]).includes(type)) bad('Invalid notification type')
  const name = str(b.name, 120)
  if (!name) bad('Name is required')
  const config = typeof b.config === 'object' && b.config ? Object.fromEntries(Object.entries(b.config).map(([k, v]) => [k, str(v, 2000)])) : {}
  const err = validateNotificationConfig(type as any, config)
  if (err) bad(err)
  return { name, type, config: JSON.stringify(config), is_default: b.is_default ? 1 : 0, active: b.active === false ? 0 : 1 }
}

export function parseStatusPage(b: any) {
  const slug = str(b.slug, 64).toLowerCase()
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/.test(slug)) bad('Slug may only contain a-z, 0-9 and dashes')
  const title = str(b.title, 120)
  if (!title) bad('Title is required')
  const accent = str(b.accent_color, 7) || '#16a34a'
  if (!/^#[0-9a-f]{6}$/i.test(accent)) bad('Accent color must be a hex color like #16a34a')
  const theme = ['auto', 'light', 'dark'].includes(str(b.theme)) ? str(b.theme) : 'auto'
  const cfg = b.config ?? {}
  const sections = Array.isArray(cfg.sections)
    ? cfg.sections.slice(0, 50).map((s: any) => ({ name: str(s?.name, 120), monitors: ids(s?.monitors) }))
    : []
  const logo = str(b.logo_key, 200) || null
  if (logo && !/^uploads\/[\w.-]+$/.test(logo)) bad('Invalid logo')
  return {
    slug,
    title,
    description: str(b.description, 2000) || null,
    logo_key: logo,
    accent_color: accent,
    theme,
    footer_text: str(b.footer_text, 500) || null,
    config: JSON.stringify({ sections, showUptime: cfg.showUptime !== false, showLatency: !!cfg.showLatency }),
    published: b.published === false ? 0 : 1,
  }
}

export function parseAnnouncement(b: any) {
  const title = str(b.title, 200)
  if (!title) bad('Title is required')
  const severity = str(b.severity)
  if (!(SEVERITIES as readonly string[]).includes(severity)) bad('Invalid severity')
  const state = str(b.state)
  if (!(ANNOUNCEMENT_STATES as readonly string[]).includes(state)) bad('Invalid state')
  const startsAt = Number(b.starts_at) || Date.now()
  const endsAt = b.ends_at ? Number(b.ends_at) : null
  if (endsAt !== null && (!Number.isFinite(endsAt) || endsAt <= startsAt)) bad('End time must be after start time')
  return {
    status_page_id: Number(b.status_page_id) || null,
    title,
    body: str(b.body, 10_000) || null,
    severity,
    state,
    monitor_ids: JSON.stringify(ids(b.monitor_ids)),
    starts_at: startsAt,
    ends_at: endsAt,
  }
}

export function routeId(event: Parameters<typeof getRouterParam>[0]) {
  const id = Number(getRouterParam(event, 'id'))
  if (!Number.isInteger(id) || id <= 0) bad('Invalid id')
  return id
}

/** Builds "INSERT (...) VALUES (...)" / "UPDATE SET ..." pieces from a plain object. */
export function sqlInsert(table: string, row: Record<string, unknown>) {
  const keys = Object.keys(row)
  return { sql: `INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`, values: Object.values(row) }
}
export function sqlUpdate(table: string, row: Record<string, unknown>, id: number) {
  const keys = Object.keys(row)
  return { sql: `UPDATE ${table} SET ${keys.map(k => `${k} = ?`).join(', ')} WHERE id = ?`, values: [...Object.values(row), id] }
}
