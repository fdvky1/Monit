export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path.startsWith('/status/')) return
  const { loggedIn } = useUserSession()
  if (to.path === '/login') return loggedIn.value ? navigateTo('/') : undefined
  if (!loggedIn.value) return navigateTo(`/login?next=${encodeURIComponent(to.fullPath)}`)

  // Send the admin to /setup until every migration has been applied.
  const ready = useState<boolean | null>('initialized', () => null)
  if (ready.value !== true) {
    const setup = await $fetch('/api/setup', { headers: useRequestHeaders(['cookie']) }).catch(() => null)
    ready.value = setup?.initialized ?? false
  }
  if (!ready.value && to.path !== '/setup') return navigateTo('/setup')
})
