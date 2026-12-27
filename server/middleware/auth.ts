// Everything under /api is admin-only except these public prefixes.
const PUBLIC = ['/api/auth/login', '/api/setup', '/api/_auth/', '/api/public/', '/api/push/', '/api/badge/', '/api/assets/']

export default defineEventHandler(async (event) => {
  const path = event.path
  if (!path.startsWith('/api/') || PUBLIC.some(p => path.startsWith(p))) return
  await requireUserSession(event)
})
