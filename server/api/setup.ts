// Run once after each deploy that adds migrations: /api/setup?token=<NUXT_SETUP_TOKEN>. Idempotent.
export default defineEventHandler(async (event) => {
  const { setupToken } = useRuntimeConfig(event)
  const token = String(getQuery(event).token ?? '')
  if (!setupToken || !(await safeEqual(token, setupToken))) throw createError({ statusCode: 403, message: 'Invalid setup token' })
  return { applied: await runMigrations(useDB(event)) }
})
