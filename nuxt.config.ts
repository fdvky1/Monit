import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-12-01',
  devtools: { enabled: true },
  modules: ['nuxt-auth-utils'],
  css: ['~/assets/css/main.css'],
  vite: { plugins: [tailwindcss()] },
  app: {
    head: {
      title: 'Monit*',
      htmlAttrs: { lang: 'en' },
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
      // set the theme class (data-theme on <html> lets a status page force light/dark/auto)
      // set the theme class before paint to avoid a light/dark flash
      script: [{ innerHTML: `try{const h=document.documentElement,f=h.dataset.theme,t=f==='auto'?null:localStorage.getItem('theme');if(f==='dark'||(f!=='light'&&(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))))h.classList.add('dark')}catch(e){}`, tagPosition: 'head' }],
    },
  },
  runtimeConfig: {
    adminUsername: '', // NUXT_ADMIN_USERNAME
    adminPassword: '', // NUXT_ADMIN_PASSWORD
    setupToken: '', // NUXT_SETUP_TOKEN
    maxChecksPerTick: 40, // NUXT_MAX_CHECKS_PER_TICK
    session: { maxAge: 60 * 60 * 24 * 7 }, // sealed with NUXT_APP_SECRET
  },
  nitro: {
    preset: 'cloudflare_module',
    cloudflare: { deployConfig: true, nodeCompat: true },
    // bundles /migrations so /api/setup can apply the same SQL files as wrangler
    serverAssets: [{ baseName: 'migrations', dir: fileURLToPath(new URL('./migrations', import.meta.url)) }],
  },
})
