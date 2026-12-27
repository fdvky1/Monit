export default defineEventHandler(async (event) => {
  const env = useEnv(event)
  const pending = await pendingMigrations(env.DB)
  return {
    initialized: pending.length === 0,
    pending: pending.map(m => m.id),
    r2: Boolean(env.BUCKET),
  }
})
