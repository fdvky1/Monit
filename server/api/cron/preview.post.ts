import { Cron } from 'croner'

export default defineEventHandler(async (event) => {
  const { cron, timezone = 'UTC' } = await readBody<{ cron: string, timezone?: string }>(event)
  if (!isValidTimezone(timezone)) return { error: `Unknown timezone "${timezone}"`, next: [] }
  const error = validateCron(String(cron ?? ''), timezone)
  if (error) return { error, next: [] }
  return { error: null, next: new Cron(cron, { timezone, paused: true }).nextRuns(5).map(d => d.getTime()) }
})
