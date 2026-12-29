export const STATUS = { DOWN: 0, UP: 1, PENDING: 2, MAINTENANCE: 3 } as const
export type Status = (typeof STATUS)[keyof typeof STATUS]

export const STATUS_LABEL: Record<number, string> = { 0: 'Down', 1: 'Up', 2: 'Pending', 3: 'Maintenance' }

export const MONITOR_TYPES = ['http', 'keyword', 'tcp', 'dns', 'push'] as const
export type MonitorType = (typeof MONITOR_TYPES)[number]

export const NOTIFICATION_TYPES = ['webhook', 'discord', 'slack', 'telegram', 'ntfy'] as const
export type NotificationType = (typeof NOTIFICATION_TYPES)[number]

export const SEVERITIES = ['info', 'minor', 'major', 'maintenance'] as const
export const ANNOUNCEMENT_STATES = ['scheduled', 'investigating', 'identified', 'monitoring', 'resolved'] as const

export interface Monitor {
  id: number
  name: string
  description: string | null
  type: MonitorType
  url: string | null
  method: string
  headers: string | null
  body: string | null
  expected_status: string
  keyword: string | null
  keyword_invert: number
  hostname: string | null
  port: number | null
  dns_record_type: string
  timeout_ms: number
  retries: number
  follow_redirects: number
  upside_down: number
  cron: string
  timezone: string
  push_token: string | null
  notification_ids: string
  active: number
  status: number
  last_check_at: number | null
  last_tick_at: number | null
  last_push_at: number | null
  next_run_at: number | null
  last_latency: number | null
  last_message: string | null
  created_at: number
  updated_at: number
}

export interface StatusPageSection {
  name: string
  monitors: number[]
}

export interface StatusPageConfig {
  sections: StatusPageSection[]
  showUptime: boolean
  showLatency: boolean
}

export interface DayStat { day: string, up: number, down: number, maint: number, latency?: number | null }

export interface PublicStatus {
  siteName: string
  page: {
    slug: string
    title: string
    description: string | null
    logoUrl: string | null
    accentColor: string
    theme: 'auto' | 'light' | 'dark'
    footerText: string | null
    published: boolean
    showUptime: boolean
    showLatency: boolean
  }
  overall: 'operational' | 'degraded' | 'partial' | 'major' | 'maintenance'
  sections: {
    name: string
    monitors: { id: number, name: string, status: number | null, lastCheckAt: number | null, latency: number | null, uptime24h: number | null, uptime90d: number | null, days: DayStat[] }[]
  }[]
  announcements: {
    id: number
    title: string
    body: string | null
    severity: string
    state: string
    starts_at: number
    ends_at: number | null
    updated_at: number
    affected: string[]
    updates: { state: string, message: string, created_at: number }[]
  }[]
  generatedAt: number
}

export const DAY = 86_400_000

/** Percent of up checks, or null when there were none (maintenance-only or no data). */
export const uptimePct = (up = 0, down = 0) => (up + down ? (up / (up + down)) * 100 : null)
