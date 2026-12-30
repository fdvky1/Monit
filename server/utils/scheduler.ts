import type { D1Database, D1PreparedStatement } from '@cloudflare/workers-types'
import { DAY, STATUS, type Monitor } from '#shared/utils/status'
import type { CheckResult } from './checks'
import type { AlertPayload, NotificationRow } from './notify'

// Workers allow 6 simultaneous outbound connections; more get queued while their
// timeout clock runs, which would report healthy targets as timed out.
const CONCURRENCY = 6

// No retry or recheck starts later than this into a tick, so with the 30 s max timeout
// they finish before the next minute's tick begins.
const EXTRA_WORK_MS = 25_000

interface Outcome {
  statements: D1PreparedStatement[]
  alert?: { monitor: Monitor, payload: AlertPayload }
}

export const dayKey = (ts: number) => new Date(ts).toISOString().slice(0, 10)

export async function maintenanceMonitorIds(db: D1Database, now: number) {
  const { results } = await db.prepare(
    `SELECT monitor_ids FROM announcements WHERE severity = 'maintenance' AND state != 'resolved'
     AND starts_at <= ?1 AND (ends_at IS NULL OR ends_at > ?1)`,
  ).bind(now).all<{ monitor_ids: string }>()
  return new Set(results.flatMap(r => JSON.parse(r.monitor_ids || '[]') as number[]))
}

/**
 * Builds the writes for one check result and decides whether to alert.
 * A `recheck` that is still down is not logged: uptime is a ratio of check counts, so
 * extra down checks between scheduled runs would inflate downtime.
 */
export function recordResult(db: D1Database, m: Monitor, r: CheckResult, ts: number, inMaintenance: boolean, recheck = false): Outcome {
  const status = inMaintenance ? STATUS.MAINTENANCE : r.ok ? STATUS.UP : STATUS.DOWN
  const message = r.message.slice(0, 1000)
  const statements = [
    db.prepare('UPDATE monitors SET status = ?, last_check_at = ?, last_latency = ?, last_message = ? WHERE id = ?')
      .bind(status, ts, r.latency, message, m.id),
  ]
  if (!recheck || status !== STATUS.DOWN) statements.push(
    db.prepare('INSERT INTO heartbeats (monitor_id, ts, status, latency, message) VALUES (?, ?, ?, ?, ?)')
      .bind(m.id, ts, status, r.latency, message),
    db.prepare(
      `INSERT INTO stats_daily (monitor_id, day, up, down, maint, latency_sum, latency_count) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (monitor_id, day) DO UPDATE SET up = up + excluded.up, down = down + excluded.down, maint = maint + excluded.maint,
       latency_sum = latency_sum + excluded.latency_sum, latency_count = latency_count + excluded.latency_count`,
    ).bind(m.id, dayKey(ts), +(status === STATUS.UP), +(status === STATUS.DOWN), +(status === STATUS.MAINTENANCE), r.latency ?? 0, r.latency == null ? 0 : 1),
  )

  const base = { monitor: { id: m.id, name: m.name, url: m.url }, message, latency: r.latency, time: ts }
  if (status === STATUS.DOWN && m.status !== STATUS.DOWN) {
    statements.push(db.prepare('INSERT INTO incidents (monitor_id, started_at, cause) VALUES (?, ?, ?)').bind(m.id, ts, message))
    return { statements, alert: { monitor: m, payload: { ...base, status: 'down' } } }
  }
  if (status === STATUS.UP && m.status === STATUS.DOWN) {
    statements.push(db.prepare('UPDATE incidents SET resolved_at = ? WHERE monitor_id = ? AND resolved_at IS NULL').bind(ts, m.id))
    return { statements, alert: { monitor: m, payload: { ...base, status: 'up' } } }
  }
  return { statements }
}

export async function dispatchAlerts(db: D1Database, alerts: NonNullable<Outcome['alert']>[]) {
  if (!alerts.length) return
  const { results: channels } = await db.prepare('SELECT * FROM notifications WHERE active = 1').all<NotificationRow>()
  const byId = new Map(channels.map(c => [c.id, c]))
  await Promise.allSettled(alerts.flatMap(({ monitor, payload }) => {
    if (payload.status === 'up') {
      // downtime is measured from the incident that was just resolved
      return [db.prepare('SELECT started_at FROM incidents WHERE monitor_id = ? AND resolved_at = ? ORDER BY id DESC LIMIT 1')
        .bind(monitor.id, payload.time).first<number>('started_at')
        .then(start => send({ ...payload, downtimeMs: start ? payload.time - start : undefined }))]
    }
    return [send(payload)]

    function send(p: AlertPayload) {
      const ids = JSON.parse(monitor.notification_ids || '[]') as number[]
      return Promise.allSettled(ids.map(id => byId.get(id)).filter(Boolean).map(n =>
        sendNotification(n!, p).catch(e => console.error(`notification ${n!.id} failed:`, e?.message)),
      ))
    }
  }))
}

async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>) {
  const out: R[] = Array.from({ length: items.length })
  let next = 0
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++
      out[i] = await fn(items[i]!)
    }
  }))
  return out
}

/** Checks one monitor now and stores the result. Used by the scheduler and "Check now". */
export async function checkMonitor(db: D1Database, m: Monitor, maint: Set<number>, canRetry?: () => boolean, recheck = false) {
  const result = await runCheck(m, canRetry)
  return recordResult(db, m, result, Date.now(), maint.has(m.id), recheck)
}

export async function tick(db: D1Database, scheduledTime: number, limit: number) {
  const now = scheduledTime
  const deadline = Date.now() + EXTRA_WORK_MS
  // Scheduled monitors, plus down ones on every tick to catch recovery early. Ordering by
  // next_run_at puts scheduled runs first, so rechecks only use leftover slots.
  const { results: due } = await db.prepare(
    `SELECT * FROM monitors WHERE id IN (
       SELECT id FROM monitors WHERE active = 1 AND next_run_at <= ?
       UNION SELECT id FROM monitors WHERE status = 0 AND active = 1 AND type != 'push' AND next_run_at IS NOT NULL
     ) ORDER BY next_run_at LIMIT ?`,
  ).bind(now, limit).all<Monitor>()

  if (due.length) {
    let spare = limit - due.length
    const maint = await maintenanceMonitorIds(db, now)
    const outcomes = await pool(due, CONCURRENCY, async (m): Promise<Outcome> => {
      // a monitor already known to be down is retried by the next tick instead
      const canRetry = () => m.status !== STATUS.DOWN && Date.now() < deadline && spare-- > 0
      if (m.next_run_at! > now) return Date.now() < deadline ? checkMonitor(db, m, maint, canRetry, true) : { statements: [] }
      // Next run is computed from now, so missed ticks never pile up into a burst.
      const schedule = db.prepare('UPDATE monitors SET next_run_at = ?, last_tick_at = ? WHERE id = ?')
        .bind(nextRunAt(m.cron, m.timezone, now), now, m.id)
      if (m.type === 'push') {
        // the first tick after creation/resume only opens the window; a push must arrive before the next one
        if (m.last_tick_at == null || (m.last_push_at ?? 0) > m.last_tick_at) return { statements: [schedule] }
        const r = recordResult(db, m, { ok: false, latency: null, message: 'No push received since the previous check' }, now, maint.has(m.id))
        return { ...r, statements: [...r.statements, schedule] }
      }
      const r = await checkMonitor(db, m, maint, canRetry)
      return { ...r, statements: [...r.statements, schedule] }
    })
    const statements = outcomes.flatMap(o => o.statements)
    if (statements.length) await db.batch(statements)
    await dispatchAlerts(db, outcomes.flatMap(o => (o.alert ? [o.alert] : [])))
  }

  await dailyCleanup(db, now)
  return { checked: due.length }
}

async function dailyCleanup(db: D1Database, now: number) {
  const today = dayKey(now)
  // runs every minute: read both settings in one query
  const { results } = await db.prepare(`SELECT key, value FROM settings WHERE key IN ('last_cleanup', 'retention_days')`).all<{ key: string, value: string }>()
  const s = Object.fromEntries(results.map(r => [r.key, r.value]))
  if (s.last_cleanup === today) return
  const days = Number(s.retention_days) || 30
  await db.batch([
    db.prepare('DELETE FROM heartbeats WHERE ts < ?').bind(now - days * DAY),
    db.prepare('DELETE FROM stats_daily WHERE day < ?').bind(dayKey(now - 400 * DAY)),
    db.prepare('DELETE FROM login_attempts WHERE ts < ?').bind(now - DAY),
    db.prepare(`INSERT INTO settings (key, value) VALUES ('last_cleanup', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value`).bind(today),
  ])
}
