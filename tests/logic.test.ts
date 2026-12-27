import { test } from 'node:test'
import assert from 'node:assert/strict'
import { statusMatches } from '../server/utils/checks.ts'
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
})
