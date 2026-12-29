export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path.startsWith('/status/')) return
  const { loggedIn, fetch } = useUserSession()
  if (!loggedIn.value) await fetch()
  if (to.path === '/login') return loggedIn.value ? navigateTo('/') : undefined
  if (!loggedIn.value) return navigateTo(`/login?next=${encodeURIComponent(to.fullPath)}`)
})
