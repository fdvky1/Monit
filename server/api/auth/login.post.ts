const WINDOW = 15 * 60_000
const MAX_FAILURES = 10

export default defineEventHandler(async (event) => {
  const { username, password } = await readBody<{ username?: string, password?: string }>(event) ?? {}
  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    throw createError({ statusCode: 400, message: 'Username and password are required' })
  }
  const config = useRuntimeConfig(event)
  if (!config.adminUsername || !config.adminPassword || !config.appSecret) {
    throw createError({ statusCode: 500, message: 'Set NUXT_ADMIN_USERNAME, NUXT_ADMIN_PASSWORD and NUXT_APP_SECRET' })
  }

  const db = useDB(event)
  const ip = clientIp(event)
  // Rate limiting needs the schema; before /api/setup has run there is nothing to throttle against.
  const ready = await isInitialized(db)
  if (ready) {
    const failures = await db.prepare('SELECT COUNT(*) AS n FROM login_attempts WHERE ip = ? AND ts > ?').bind(ip, Date.now() - WINDOW).first<number>('n')
    if ((failures ?? 0) >= MAX_FAILURES) throw createError({ statusCode: 429, message: 'Too many failed attempts. Try again in 15 minutes.' })
  }

  // compare both fields every time so timing doesn't reveal which one was wrong
  const [userOk, passOk] = await Promise.all([safeEqual(username, config.adminUsername), safeEqual(password, config.adminPassword)])
  if (!userOk || !passOk) {
    if (ready) await db.prepare('INSERT INTO login_attempts (ip, ts) VALUES (?, ?)').bind(ip, Date.now()).run()
    throw createError({ statusCode: 401, message: 'Invalid username or password' })
  }

  if (ready) await db.prepare('DELETE FROM login_attempts WHERE ip = ?').bind(ip).run()
  await setUserSession(event, { user: { username }, loggedInAt: Date.now() })
  return { ok: true, initialized: ready }
})
