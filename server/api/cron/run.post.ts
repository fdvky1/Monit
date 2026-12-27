// Runs one scheduler tick on demand (local dev has no cron trigger).
export default defineEventHandler(async (event) => {
  const limit = Number(useRuntimeConfig(event).maxChecksPerTick) || 40
  return tick(useDB(event), Math.floor(Date.now() / 60_000) * 60_000, limit)
})
