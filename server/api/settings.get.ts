export default defineEventHandler(async (event) => {
  const env = useEnv(event)
  const { results } = await env.DB.prepare('SELECT key, value FROM settings').all<{ key: string, value: string }>()
  const s = Object.fromEntries(results.map(r => [r.key, r.value]))
  return { site_name: s.site_name ?? 'Monit*', retention_days: Number(s.retention_days ?? 30), r2: Boolean(env.BUCKET) }
})
