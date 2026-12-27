export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('cloudflare:scheduled' as any, async ({ controller, env }: any) => {
    const limit = Number(env.NUXT_MAX_CHECKS_PER_TICK) || 40
    // floor to the minute so cron matching is exact even if the trigger fires late
    const scheduled = Math.floor(controller.scheduledTime / 60_000) * 60_000
    const res = await tick(env.DB, scheduled, limit).catch((e) => {
      console.error('scheduler tick failed', e)
      return null
    })
    if (res?.checked) console.log(`scheduler: checked ${res.checked} monitor(s)`)
  })
})
