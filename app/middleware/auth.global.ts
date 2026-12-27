export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path.startsWith('/status/')) return
  const { loggedIn } = useUserSession()
  if (to.path === '/login') return loggedIn.value ? navigateTo('/') : undefined
  if (!loggedIn.value) return navigateTo(`/login?next=${encodeURIComponent(to.fullPath)}`)
})
