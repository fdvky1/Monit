<script setup lang="ts">
useHead({ title: 'Dashboard' })
const { data: monitors, error, refresh, status } = await useFetch('/api/monitors', { default: () => [] })
const { data: incidents, error: incError, refresh: refreshIncidents } = await useFetch('/api/incidents', { default: () => [] as any[] })
const q = ref('')
const filter = ref<'all' | 'up' | 'down' | 'paused'>('all')

let timer: ReturnType<typeof setInterval>
onMounted(() => (timer = setInterval(() => { refresh(); refreshIncidents() }, 30_000)))
onBeforeUnmount(() => clearInterval(timer))

const counts = computed(() => ({
  total: monitors.value.length,
  up: monitors.value.filter(m => m.active && m.status === 1).length,
  down: monitors.value.filter(m => m.active && m.status === 0).length,
  maintenance: monitors.value.filter(m => m.active && m.status === 3).length,
  pending: monitors.value.filter(m => m.active && m.status === 2).length,
  paused: monitors.value.filter(m => !m.active).length,
}))
const avgUptime = computed(() => {
  const v = monitors.value.map(m => m.uptime24h).filter((x): x is number => x != null)
  return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null
})
const shown = computed(() => monitors.value.filter((m) => {
  if (q.value && !`${m.name} ${m.url ?? ''} ${m.hostname ?? ''}`.toLowerCase().includes(q.value.toLowerCase())) return false
  if (filter.value === 'up') return m.active && m.status === 1
  if (filter.value === 'down') return m.active && m.status === 0
  if (filter.value === 'paused') return !m.active
  return true
}).sort((a, b) => Number(b.active && b.status === 0) - Number(a.active && a.status === 0)))

const target = (m: any) => m.url ?? (m.hostname ? `${m.hostname}${m.port ? `:${m.port}` : ''}` : m.type === 'push' ? 'Push' : '')
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="text-2xl font-semibold">Dashboard</h1>
      <NuxtLink to="/monitors/new" class="btn-primary">New monitor</NuxtLink>
    </div>

    <FetchError v-if="error" :error="error" what="monitors" @retry="refresh" />

    <!-- one focal answer: is anything down? -->
    <section v-if="counts.total" class="card p-5" aria-live="polite">
      <p class="text-xl font-semibold" :class="counts.down ? 'text-down' : ''">
        {{ counts.down ? `${plural(counts.down, 'monitor')} down` : `All ${counts.total - counts.paused} active monitors are up` }}
      </p>
      <p class="mt-1 text-sm text-muted tabular-nums">
        {{ counts.up }} up
        <template v-if="counts.maintenance"> · {{ counts.maintenance }} in maintenance</template>
        <template v-if="counts.pending"> · {{ counts.pending }} waiting for first check</template>
        <template v-if="counts.paused"> · {{ counts.paused }} paused</template>
        · average uptime over 24h {{ fmtPct(avgUptime) }}
      </p>
    </section>

    <div class="grid gap-6 lg:grid-cols-[1fr_18rem]">
      <section class="card min-w-0 overflow-hidden" aria-labelledby="monitors-h">
        <h2 id="monitors-h" class="sr-only">Monitors</h2>
        <div class="flex flex-wrap items-end gap-3 border-b border-zinc-200 p-3 dark:border-zinc-800">
          <div class="w-full sm:max-w-xs">
            <label for="search" class="label">Search</label>
            <input id="search" v-model="q" type="search" class="input" placeholder="Name, URL or host">
          </div>
          <div class="segmented" role="group" aria-label="Filter by status">
            <button v-for="f in ['all', 'up', 'down', 'paused'] as const" :key="f" type="button" class="segment capitalize" :aria-pressed="filter === f" @click="filter = f">{{ f }}</button>
          </div>
        </div>
        <p v-if="status === 'pending' && !monitors.length" class="p-6 text-center text-sm text-muted">Loading monitors…</p>
        <div v-else-if="!monitors.length && !error" class="p-10 text-center">
          <p class="font-medium">No monitors yet</p>
          <p class="mt-1 text-sm text-muted">Add a URL, TCP port, DNS record or push heartbeat. The first check runs within a minute of its schedule.</p>
          <NuxtLink to="/monitors/new" class="btn-primary mt-4">Create your first monitor</NuxtLink>
        </div>
        <p v-else-if="monitors.length && !shown.length" class="p-6 text-center text-sm text-muted">No monitors match this search or filter.</p>
        <ul class="divide-y divide-zinc-200 dark:divide-zinc-800">
          <li v-for="m in shown" :key="m.id">
            <NuxtLink :to="`/monitors/${m.id}`" class="grid gap-3 px-4 py-3 hover:bg-zinc-50 sm:grid-cols-[1fr_14rem_5rem] sm:items-center dark:hover:bg-zinc-800/60">
              <div class="min-w-0">
                <div class="flex items-center gap-2">
                  <StatusPill :status="m.status" :active="m.active" />
                  <span class="truncate font-medium">{{ m.name }}</span>
                </div>
                <div class="mt-0.5 truncate text-xs text-muted">{{ target(m) }} · <span class="font-mono">{{ m.cron }}</span></div>
              </div>
              <HeartbeatBar :beats="m.heartbeats" :slots="30" />
              <div class="text-sm tabular-nums sm:text-right">
                <span class="font-medium">{{ fmtPct(m.uptime24h, 1) }}</span>
                <span class="ml-2 text-xs text-muted sm:ml-0 sm:block">{{ fmtMs(m.avgLatency24h) }}</span>
              </div>
            </NuxtLink>
          </li>
        </ul>
      </section>

      <section class="card h-fit min-w-0" aria-labelledby="inc-h">
        <h2 id="inc-h" class="border-b border-zinc-200 px-4 py-3 font-semibold dark:border-zinc-800">Recent incidents</h2>
        <div v-if="incError" class="p-4"><FetchError :error="incError" what="incidents" @retry="refreshIncidents" /></div>
        <p v-else-if="!incidents.length" class="p-4 text-sm text-muted">No incidents yet. One is opened when a monitor goes down.</p>
        <ul class="divide-y divide-zinc-200 dark:divide-zinc-800">
          <li v-for="i in incidents" :key="i.id" class="px-4 py-3 text-sm">
            <NuxtLink :to="`/monitors/${i.monitor_id}`" class="font-medium underline-offset-2 hover:underline">{{ i.monitor_name }}</NuxtLink>
            <div class="text-xs" :class="i.resolved_at ? 'text-muted' : 'font-medium text-down'">
              {{ i.resolved_at ? `Resolved after ${duration(i.resolved_at - i.started_at)}` : `Ongoing, down for ${duration(Date.now() - i.started_at)}` }}
            </div>
            <div class="truncate text-xs text-muted" :title="i.cause">{{ fmtDate(i.started_at) }} · {{ i.cause }}</div>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>
