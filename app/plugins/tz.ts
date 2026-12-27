// SSR runs in UTC on Workers. The browser's timezone is remembered in a cookie so
// server-rendered dates match the client and hydrate without mismatches.
export default defineNuxtPlugin((nuxtApp) => {
  const cookie = useCookie<string | null>('tz', { maxAge: 31_536_000, sameSite: 'lax' })
  const tz = useState('tz', () => cookie.value || 'UTC')
  if (import.meta.client) {
    const actual = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    if (cookie.value !== actual) cookie.value = actual
    // switch after hydration so the first client render matches the server HTML
    nuxtApp.hook('app:mounted', () => { tz.value = actual })
  }
  return { provide: { tz } }
})
