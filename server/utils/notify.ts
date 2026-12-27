import type { NotificationType } from '#shared/utils/status'

export interface NotificationRow {
  id: number
  name: string
  type: NotificationType
  config: string
  is_default: number
  active: number
}

export interface AlertPayload {
  monitor: { id: number, name: string, url: string | null }
  status: 'up' | 'down' | 'test'
  message: string
  latency: number | null
  time: number
  downtimeMs?: number
}

function formatDuration(ms: number) {
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ${s % 60}s`
  const h = Math.floor(m / 60)
  return h < 24 ? `${h}h ${m % 60}m` : `${Math.floor(h / 24)}d ${h % 24}h`
}

function text(p: AlertPayload) {
  if (p.status === 'test') return `Test notification from Monit* (${p.monitor.name})`
  const head = p.status === 'down' ? `🔴 ${p.monitor.name} is DOWN` : `🟢 ${p.monitor.name} is UP`
  const extra = p.status === 'up' && p.downtimeMs ? ` after ${formatDuration(p.downtimeMs)} of downtime` : ''
  return `${head}${extra}\n${p.message}${p.monitor.url ? `\n${p.monitor.url}` : ''}`
}

async function post(url: string, body: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  })
  if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`)
}

export async function sendNotification(n: Pick<NotificationRow, 'type' | 'config'>, p: AlertPayload) {
  const c = JSON.parse(n.config || '{}') as Record<string, string>
  const msg = text(p)
  switch (n.type) {
    case 'webhook':
      return post(c.url!, { ...p, text: msg }, c.secret ? { authorization: `Bearer ${c.secret}` } : {})
    case 'discord':
      return post(c.webhookUrl!, {
        username: c.username || 'Monit*',
        embeds: [{
          title: p.status === 'test' ? 'Test notification' : `${p.monitor.name} is ${p.status.toUpperCase()}`,
          description: msg,
          color: p.status === 'down' ? 0xDC2626 : 0x16A34A,
          timestamp: new Date(p.time).toISOString(),
        }],
      })
    case 'slack':
      return post(c.webhookUrl!, { text: msg })
    case 'telegram':
      return post(`https://api.telegram.org/bot${c.botToken}/sendMessage`, { chat_id: c.chatId, text: msg, disable_web_page_preview: true })
    case 'ntfy': {
      const server = (c.server || 'https://ntfy.sh').replace(/\/$/, '')
      const headers: Record<string, string> = {
        'content-type': 'text/plain',
        'title': p.status === 'test' ? 'Monit* test' : `${p.monitor.name} is ${p.status.toUpperCase()}`,
        'priority': p.status === 'down' ? '5' : '3',
        'tags': p.status === 'down' ? 'red_circle' : 'green_circle',
      }
      if (c.token) headers.authorization = `Bearer ${c.token}`
      return post(`${server}/${encodeURIComponent(c.topic!)}`, msg, headers)
    }
    default:
      throw new Error(`Unknown notification type ${n.type}`)
  }
}

const REQUIRED: Record<NotificationType, string[]> = {
  webhook: ['url'],
  discord: ['webhookUrl'],
  slack: ['webhookUrl'],
  telegram: ['botToken', 'chatId'],
  ntfy: ['topic'],
}

export function validateNotificationConfig(type: NotificationType, config: Record<string, unknown>) {
  const missing = (REQUIRED[type] ?? []).filter(k => !String(config[k] ?? '').trim())
  if (missing.length) return `Missing: ${missing.join(', ')}`
  for (const k of ['url', 'webhookUrl', 'server']) {
    if (config[k] && !/^https?:\/\//.test(String(config[k]))) return `${k} must start with http:// or https://`
  }
  return null
}
