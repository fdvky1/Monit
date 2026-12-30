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

// Cron evaluation dominates a tick's CPU time and monitors often share a schedule, so results
// are reused for the same `after`. Starting over when it changes keeps the map small.
const memo = new Map<string, number | null>()
let memoAfter = Number.NaN

/** Next run strictly after `after` (ms). Returns null if the expression never fires again. */
export function nextRunAt(expr: string, timezone: string, after: number) {
  if (after !== memoAfter) {
    memo.clear()
    memoAfter = after
  }
  const key = `${expr}|${timezone}`
  let next = memo.get(key)
  if (next === undefined) {
    next = computeNextRun(expr, timezone, after)
    memo.set(key, next)
  }
  return next
}

function computeNextRun(expr: string, timezone: string, after: number) {
  try {
    // a fixed offset skips croner's slow Intl timezone conversion
    const zone = timezone === 'UTC' ? { utcOffset: 0 } : { timezone }
    return new Cron(expr, { ...zone, paused: true }).nextRun(new Date(after))?.getTime() ?? null
  }
  catch {
    return null
  }
}
