import { Cron } from 'croner'

export function validateCron(expr: string, timezone = 'UTC') {
  const parts = expr.trim().split(/\s+/)
  // Ticks happen once a minute, so seconds-level expressions are rejected.
  if (parts.length !== 5) return 'Use 5 fields: minute hour day-of-month month day-of-week'
  try {
    const next = new Cron(expr, { timezone, paused: true }).nextRun()
    if (!next) return 'Expression never fires'
  }
  catch (e: any) {
    return e?.message || 'Invalid cron expression'
  }
  return null
}

export function isValidTimezone(tz: string) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz })
    return true
  }
  catch {
    return false
  }
}

/** Next run strictly after `after` (ms). Returns null if the expression never fires again. */
export function nextRunAt(expr: string, timezone: string, after: number) {
  try {
    return new Cron(expr, { timezone, paused: true }).nextRun(new Date(after))?.getTime() ?? null
  }
  catch {
    return null
  }
}
