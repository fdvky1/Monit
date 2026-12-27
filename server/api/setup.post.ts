// Idempotent: applies only migrations that have not run yet.
export default defineEventHandler(async (event) => {
  const env = useEnv(event)
  const applied = await runMigrations(env.DB)
  const { siteName } = await readBody<{ siteName?: string }>(event).catch(() => null) ?? {}
  if (siteName?.trim()) {
    await env.DB.prepare(`INSERT INTO settings (key, value) VALUES ('site_name', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value`).bind(siteName.trim().slice(0, 100)).run()
  }
  return { applied, initialized: await isInitialized(env.DB) }
})
