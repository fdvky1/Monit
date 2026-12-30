import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runCheck, statusMatches } from '../server/utils/checks.ts'
import { nextRunAt, validateCron } from '../server/utils/cron.ts'

test('statusMatches handles ranges and lists', () => {
  assert.equal(statusMatches('200-299', 204), true)
  assert.equal(statusMatches('200-299', 301), false)
  assert.equal(statusMatches('200-299, 301', 301), true)
  assert.equal(statusMatches('404', 404), true)
  assert.equal(statusMatches('', 200), false)
})

test('validateCron accepts 5 fields only', () => {
  assert.equal(validateCron('*/5 * * * *'), null)
  assert.match(validateCron('* * * *')!, /5 fields/)
  assert.match(validateCron('0 */5 * * * *')!, /5 fields/)
  assert.notEqual(validateCron('61 * * * *'), null)
})

test('nextRunAt respects timezone and is strictly after', () => {
  const base = Date.UTC(2026, 11, 28, 1, 0, 0) // Mon 08:00 in Jakarta (UTC+7)
  assert.equal(nextRunAt('0 9 * * 1-5', 'Asia/Jakarta', base), Date.UTC(2026, 11, 28, 2, 0, 0))
  assert.equal(nextRunAt('* * * * *', 'UTC', base), base + 60_000)
  // a monitor due exactly now schedules the following slot, not now
  assert.equal(nextRunAt('*/5 * * * *', 'UTC', base), base + 5 * 60_000)
  // cached results must not leak across timezones or start times
  assert.equal(nextRunAt('0 9 * * 1-5', 'UTC', base), Date.UTC(2026, 11, 28, 9, 0, 0))
  assert.equal(nextRunAt('0 9 * * 1-5', 'UTC', base + 86_400_000), Date.UTC(2026, 11, 29, 9, 0, 0))
  assert.equal(nextRunAt('0 9 * * 1-5', 'Asia/Jakarta', base), Date.UTC(2026, 11, 28, 2, 0, 0))
})

test('runCheck retries a failure once, only if allowed', async (t) => {
  const codes: number[] = []
  const fetchMock = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: codes.shift() ?? 500 }))
  const run = async (over: object, canRetry?: () => boolean) => {
    fetchMock.mock.resetCalls()
    const m = { type: 'http', url: 'http://x', expected_status: '200-299', timeout_ms: 1000, ...over }
    const { ok } = await runCheck(m as any, canRetry)
    return [ok, fetchMock.mock.callCount()]
  }
  codes.push(500, 200)
  assert.deepEqual(await run({}), [true, 2])
  assert.deepEqual(await run({}), [false, 2])
  assert.deepEqual(await run({}, () => false), [false, 1])
  // upside-down: a failing target is healthy, so it must not use up the retry
  assert.deepEqual(await run({ upside_down: 1 }), [true, 1])
})
