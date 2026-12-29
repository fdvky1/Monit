<script setup lang="ts">
import type { PublicStatus } from '#shared/utils/status'
definePageMeta({ layout: false })
const route = useRoute()
const { data, error, refresh } = await useFetch<PublicStatus>(`/api/public/status/${route.params.slug}`)
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Status page not found', fatal: true })
// no session in this HTML (auth loadStrategy 'none'), so published pages are the same for everyone:
// edge-cache like the API. Drafts are admin-only previews and stay private.
if (import.meta.server && data.value?.page.published) useResponseHeader('cache-control').value = 'public, max-age=0, s-maxage=60'

const p = computed(() => data.value!.page)
useHead({
  htmlAttrs: { 'data-theme': () => p.value.theme, 'class': () => (p.value.theme === 'dark' ? 'dark' : undefined) },
  link: () => (p.value.logoUrl ? [{ rel: 'icon', href: p.value.logoUrl, key: 'icon' }] : []),
})
useSeoMeta({
  title: () => p.value.title,
  description: () => p.value.description ?? `Current status of ${p.value.title}`,
  ogTitle: () => p.value.title,
  ogDescription: () => p.value.description ?? `Current status of ${p.value.title}`,
})

let timer: ReturnType<typeof setInterval>
onMounted(() => (timer = setInterval(() => refresh(), 60_000)))
onBeforeUnmount(() => clearInterval(timer))

const OVERALL: Record<string, { text: string, cls: string }> = {
  operational: { text: 'All systems operational', cls: 'bg-up' },
  degraded: { text: 'Degraded performance', cls: 'bg-pending' },
  partial: { text: 'Partial outage', cls: 'bg-pending' },
  major: { text: 'Major outage', cls: 'bg-down' },
  maintenance: { text: 'Scheduled maintenance in progress', cls: 'bg-maint' },
}
const SEV_LABEL: Record<string, string> = { info: 'Notice', minor: 'Minor incident', major: 'Major incident', maintenance: 'Maintenance' }
// the stripe repeats the severity label for sighted scanning; the label carries the meaning
const SEV_BORDER: Record<string, string> = { info: 'border-l-zinc-400', minor: 'border-l-pending', major: 'border-l-down', maintenance: 'border-l-maint' }

const now = computed(() => data.value?.generatedAt ?? 0)
const active = computed(() => data.value!.announcements.filter(a => a.state !== 'resolved' && a.starts_at <= now.value))
const upcoming = computed(() => data.value!.announcements.filter(a => a.state !== 'resolved' && a.starts_at > now.value))
const past = computed(() => data.value!.announcements.filter(a => a.state === 'resolved'))
const monitorStatus = (s: number | null) => (s === null ? { label: 'Paused', cls: 'text-muted' } : { label: s === 1 ? 'Operational' : s === 0 ? 'Down' : s === 3 ? 'Maintenance' : 'Pending', cls: STATUS_TEXT[s] })
</script>

<template>
  <div v-if="data" class="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100" :style="{ '--accent': p.accentColor }">
    <div class="h-1" aria-hidden="true" :style="{ background: p.accentColor }" />
    <main class="mx-auto max-w-3xl space-y-8 px-4 py-10">
      <div v-if="!p.published" class="rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-800 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">Draft preview: only you can see this page.</div>

      <header class="flex items-center gap-4">
        <img v-if="p.logoUrl" :src="p.logoUrl" alt="" width="160" height="48" fetchpriority="high" class="h-12 w-auto max-w-40 object-contain">
        <div>
          <h1 class="text-2xl font-semibold">{{ p.title }}</h1>
          <p v-if="p.description" class="text-sm text-muted">{{ p.description }}</p>
        </div>
      </header>

      <div class="flex items-center gap-3 rounded-xl px-5 py-4 font-medium text-on-status" :class="OVERALL[data.overall]!.cls" role="status">
        <svg class="size-5 shrink-0" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path v-if="data.overall === 'operational'" d="M5 13l4 4L19 7" /><template v-else><circle cx="12" cy="12" r="9" /><path d="M12 8v4m0 4h.01" stroke-linecap="round" /></template></svg>
        {{ OVERALL[data.overall]!.text }}
      </div>

      <section v-for="a in [...active, ...upcoming]" :key="a.id" class="card border-l-4 p-5" :class="SEV_BORDER[a.severity]">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <h2 class="font-semibold"><span class="mr-2 text-xs font-medium tracking-normal text-muted">{{ SEV_LABEL[a.severity] }}</span>{{ a.title }}</h2>
          <span class="text-xs text-muted">
            <template v-if="a.starts_at > now">Scheduled {{ fmtDate(a.starts_at) }}<template v-if="a.ends_at"> – {{ fmtDate(a.ends_at) }}</template></template>
            <template v-else>Since {{ fmtDate(a.starts_at) }}<template v-if="a.ends_at"> · until {{ fmtDate(a.ends_at) }}</template></template>
          </span>
        </div>
        <p v-if="a.affected.length" class="mt-1 text-xs text-muted">Affects: {{ a.affected.join(', ') }}</p>
        <ol class="mt-3 space-y-3">
          <li v-for="(u, i) in a.updates" :key="i" class="text-sm">
            <span class="font-medium capitalize">{{ u.state }}</span>
            <span class="ml-2 text-xs text-muted">{{ fmtDate(u.created_at) }}</span>
            <p class="whitespace-pre-line text-zinc-600 dark:text-zinc-400">{{ u.message }}</p>
          </li>
          <li v-if="!a.updates.length && a.body" class="text-sm whitespace-pre-line text-zinc-600 dark:text-zinc-400">{{ a.body }}</li>
        </ol>
      </section>

      <section v-for="sec in data.sections" :key="sec.name" class="space-y-3">
        <h2 v-if="sec.name" class="font-semibold">{{ sec.name }}</h2>
        <div class="card divide-y divide-zinc-200 dark:divide-zinc-800">
          <div v-for="m in sec.monitors" :key="m.id" class="space-y-2 p-4">
            <div class="flex items-center justify-between gap-3">
              <span class="font-medium">{{ m.name }}</span>
              <span class="flex items-center gap-3 text-sm">
                <span v-if="p.showLatency && m.latency != null" class="text-muted">{{ fmtMs(m.latency) }}</span>
                <span v-if="p.showUptime" class="text-muted">{{ fmtPct(m.uptime90d) }}</span>
                <span class="font-medium" :class="monitorStatus(m.status).cls">{{ monitorStatus(m.status).label }}</span>
              </span>
            </div>
            <UptimeBars :days="m.days" />
            <div class="flex justify-between text-xs text-muted"><span>90 days ago</span><span>Today</span></div>
          </div>
          <p v-if="!sec.monitors.length" class="p-4 text-sm text-muted">No monitors in this section.</p>
        </div>
      </section>

      <section v-if="past.length" class="space-y-3">
        <h2 class="font-semibold">Resolved in the past 7 days</h2>
        <div class="card divide-y divide-zinc-200 dark:divide-zinc-800">
          <details v-for="a in past" :key="a.id" class="p-4">
            <summary class="min-h-11 py-2">
              <span class="font-medium">{{ a.title }}</span>
              <span class="ml-2 text-xs text-muted">Resolved {{ fmtDate(a.ends_at ?? a.updated_at) }}</span>
            </summary>
            <ol class="mt-3 space-y-2">
              <li v-for="(u, i) in a.updates" :key="i" class="text-sm">
                <span class="font-medium capitalize">{{ u.state }}</span>
                <span class="ml-2 text-xs text-muted">{{ fmtDate(u.created_at) }}</span>
                <p class="whitespace-pre-line text-zinc-600 dark:text-zinc-400">{{ u.message }}</p>
              </li>
            </ol>
          </details>
        </div>
      </section>

      <footer class="flex flex-wrap justify-between gap-2 border-t border-zinc-200 pt-6 text-xs text-muted dark:border-zinc-800">
        <span>{{ p.footerText }}</span>
        <span>Updated {{ fmtDate(data.generatedAt, { timeStyle: 'short' }) }}, refreshes every minute</span>
      </footer>
    </main>
  </div>
</template>
