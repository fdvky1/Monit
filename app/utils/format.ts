export function timeAgo(ts: number | null | undefined) {
  if (!ts) return 'never'
  const s = Math.round((Date.now() - ts) / 1000)
  if (s < 0) return `in ${duration(-s * 1000)}`
  if (s < 10) return 'just now'
  return `${duration(s * 1000)} ago`
}

export function duration(ms: number) {
  const s = Math.round(ms / 1000)
  if (s < 60) return `${s}s`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h ${m % 60}m`
  return `${Math.floor(h / 24)}d ${h % 24}h`
}

const LOCALE = 'en-US'
const currentTz = () => (tryUseNuxtApp()?.$tz as Ref<string> | undefined)?.value

export const fmtDate = (ts: number | null | undefined, opts: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' }) =>
  ts ? new Intl.DateTimeFormat(LOCALE, { timeZone: currentTz(), ...opts }).format(ts) : 'n/a'

export const fmtPct = (v: number | null | undefined, digits = 2) => (v == null ? 'n/a' : `${v >= 99.995 && v < 100 ? '99.99' : v.toFixed(digits)}%`)

export const fmtMs = (v: number | null | undefined) => (v == null ? 'n/a' : `${Math.round(v)} ms`)

export function apiError(e: any) {
  return e?.data?.message || e?.statusMessage || e?.message || 'Something went wrong'
}

export const STATUS_COLOR: Record<number, string> = {
  0: 'bg-down',
  1: 'bg-up',
  2: 'bg-pending',
  3: 'bg-maint',
}
export const STATUS_TEXT: Record<number, string> = {
  0: 'text-down',
  1: 'text-up',
  2: 'text-pending',
  3: 'text-maint',
}

export function toLocalInput(ts: number | null | undefined) {
  if (!ts) return ''
  const d = new Date(ts)
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset())
  return d.toISOString().slice(0, 16)
}
export const fromLocalInput = (v: string) => (v ? new Date(v).getTime() : null)
