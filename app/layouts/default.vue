<script setup lang="ts">
const route = useRoute()
const { clear, user } = useUserSession()
const { dark, toggle } = useTheme()
const open = ref(false)
const ready = useState<boolean | null>('initialized')
const { data: settings } = await useFetch('/api/settings', { immediate: !!ready.value, default: () => ({ site_name: 'Monit*', retention_days: 30 }) })

const nav = [
  { to: '/', label: 'Dashboard', icon: 'M3 12l9-9 9 9M5 10v10h14V10' },
  { to: '/status-pages', label: 'Status pages', icon: 'M4 5h16v14H4zM4 9h16' },
  { to: '/announcements', label: 'Announcements', icon: 'M4 10v4l12 5V5L4 10zM16 9a3 3 0 0 1 0 6' },
  { to: '/notifications', label: 'Notifications', icon: 'M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10 20a2 2 0 0 0 4 0' },
  { to: '/settings', label: 'Settings', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 10h.1a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1z' },
]
const isActive = (to: string) => (to === '/' ? route.path === '/' || route.path.startsWith('/monitors') : route.path.startsWith(to))
watch(() => route.path, () => (open.value = false))
const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (open.value = false)
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))

async function logout() {
  await clear()
  await navigateTo('/login')
}
</script>

<template>
  <div class="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
    <header class="sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200 bg-white px-4 py-2 lg:hidden dark:border-zinc-800 dark:bg-zinc-900">
      <NuxtLink to="/" class="font-semibold">{{ settings.site_name }}</NuxtLink>
      <button type="button" class="btn-ghost px-3" aria-label="Menu" aria-controls="sidebar" :aria-expanded="open" @click="open = !open">
        <svg class="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
      </button>
    </header>

    <aside
      id="sidebar"
      class="fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-zinc-200 bg-white transition-transform lg:w-60 lg:translate-x-0 dark:border-zinc-800 dark:bg-zinc-900"
      :class="open ? 'translate-x-0' : '-translate-x-full max-lg:invisible'"
    >
      <NuxtLink to="/" class="px-5 py-5 text-lg font-semibold">{{ settings.site_name }}</NuxtLink>
      <nav class="flex-1 space-y-1 px-3" aria-label="Main">
        <NuxtLink
          v-for="n in nav"
          :key="n.to"
          :to="n.to"
          class="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm sm:min-h-9"
          :class="isActive(n.to) ? 'bg-zinc-100 font-semibold text-zinc-900 dark:bg-zinc-800 dark:text-white' : 'font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800 dark:hover:text-white'"
          :aria-current="isActive(n.to) ? 'page' : undefined"
        >
          <svg class="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="n.icon" /></svg>
          {{ n.label }}
        </NuxtLink>
      </nav>
      <div class="space-y-2 border-t border-zinc-200 p-3 dark:border-zinc-800">
        <button type="button" class="btn-ghost w-full justify-between" :aria-pressed="dark" @click="toggle">
          Dark mode <span class="text-xs text-muted">{{ dark ? 'On' : 'Off' }}</span>
        </button>
        <div class="flex items-center justify-between gap-2 pl-1 text-sm">
          <span class="truncate text-muted">{{ user?.username }}</span>
          <button type="button" class="btn px-2 text-zinc-700 hover:bg-zinc-100 active:bg-zinc-200 dark:text-zinc-300 dark:hover:bg-zinc-800" @click="logout">Sign out</button>
        </div>
      </div>
    </aside>
    <div v-if="open" class="fixed inset-0 z-30 bg-black/30 lg:hidden" aria-hidden="true" @click="open = false" />

    <main class="lg:pl-60">
      <div class="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
        <slot />
      </div>
    </main>
  </div>
</template>
