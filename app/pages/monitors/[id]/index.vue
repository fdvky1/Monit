<script setup lang="ts">
import cronstrue from 'cronstrue'

const route = useRoute()
const toast = useToast()
const id = route.params.id as string
const range = ref<'1h' | '24h' | '7d' | '30d'>('24h')
const { data, refresh, error } = await useFetch(`/api/monitors/${id}`, { query: { range } })
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Monitor not found', fatal: true })
const m = computed(() => data.value!.monitor as any)
useHead({ title: () => m.value?.name ?? 'Monitor' })

const RANGE_MS = { '1h': 3_600_000, '24h': DAY, '7d': 7 * DAY, '30d': 30 * DAY }
// recomputed whenever data refreshes so the x-axis ends at "now"
const chartTo = computed(() => (data.value, Date.now()))

const beats = ref<any[]>([])
const beatsDone = ref(false)
const beatsLoading = ref(true)
const beatsError = ref<unknown>(null)
const onlyDown = ref(false)
async function loadBeats(reset = false) {
  if (reset) {
    beats.value = []
    beatsDone.value = false
  }
  beatsLoading.value = true
  beatsError.value = null
  try {
    const before = beats.value.at(-1)?.ts
    const rows = await $fetch<any[]>(`/api/monitors/${id}/heartbeats`, { query: { before, limit: 50, status: onlyDown.value ? 'down' : undefined } })
    beats.value.push(...rows)
    beatsDone.value = rows.length < 50
  }
  catch (e) {
    beatsError.value = e
  }
  finally {
    beatsLoading.value = false
  }
}
onMounted(() => loadBeats())
watch(onlyDown, () => loadBeats(true))

let timer: ReturnType<typeof setInterval>
onMounted(() => (timer = setInterval(() => refresh(), 30_000)))
onBeforeUnmount(() => clearInterval(timer))

const cronText = computed(() => {
  try {
    return cronstrue.toString(m.value.cron, { use24HourTimeFormat: true, verbose: true })
  }
  catch {
    return m.value.cron
  }
})
const pushUrl = computed(() => (import.meta.client && m.value.push_token ? `${location.origin}/api/push/${m.value.push_token}?status=up&msg=OK&ping=` : ''))
const badgeBase = computed(() => (import.meta.client ? `${location.origin}/api/badge/${m.value.id}` : ''))

const busy = ref('')
async function checkNow() {
  busy.value = 'check'
  try {
    const r: any = await $fetch(`/api/monitors/${id}/check`, { method: 'POST' })
    toast.success(`${STATUS_LABEL[r.status]}: ${r.last_message}`)
    await Promise.all([refresh(), loadBeats(true)])
  }
  catch (e) {
    toast.error(e)
  }
  finally {
    busy.value = ''
  }
}
async function toggle() {
  busy.value = 'toggle'
  try {
    await $fetch(`/api/monitors/${id}/toggle`, { method: 'POST', body: { active: !m.value.active } })
    toast.success(m.value.active ? 'Monitor paused' : 'Monitor resumed')
    await refresh()
  }
  catch (e) {
    toast.error(e)
  }
  finally {
    busy.value = ''
  }
}
async function remove() {
  if (!confirm(`Delete "${m.value.name}" and all its history? This cannot be undone.`)) return
  try {
    await $fetch(`/api/monitors/${id}`, { method: 'DELETE' })
    toast.success('Monitor deleted')
    await navigateTo('/')
  }
  catch (e) {
    toast.error(e)
  }
}
async function copy(text: string) {
  await navigator.clipboard.writeText(text)
  toast.success('Copied')
}
const target = computed(() => m.value.url ?? (m.value.hostname ? `${m.value.hostname}${m.value.port ? `:${m.value.port}` : ''} ${m.value.type === 'dns' ? `(${m.value.dns_record_type})` : ''}` : 'Push monitor'))
</script>

<template>
  <div v-if="data" class="space-y-6">
    <div>
      <NuxtLink to="/" class="text-sm text-muted hover:underline">← Dashboard</NuxtLink>
      <div class="mt-1 flex flex-wrap items-start justify-between gap-3">
        <div class="min-w-0">
          <div class="flex items-center gap-3">
            <h1 class="truncate text-2xl font-semibold">{{ m.name }}</h1>
            <StatusPill :status="m.status" :active="m.active" />
          </div>
          <p class="mt-1 truncate text-sm text-muted">
            <a v-if="m.url" :href="m.url" target="_blank" rel="noopener" class="underline-offset-2 hover:underline">{{ target }}<span class="sr-only"> (opens in new tab)</span></a>
            <span v-else>{{ target }}</span>
          </p>
          <p v-if="m.description" class="mt-1 text-sm">{{ m.description }}</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" v-if="m.type !== 'push'" class="btn-ghost" :disabled="!!busy" @click="checkNow">{{ busy === 'check' ? 'Checking…' : 'Check now' }}</button>
          <button type="button" class="btn-ghost" :disabled="!!busy" @click="toggle">{{ m.active ? 'Pause' : 'Resume' }}</button>
          <NuxtLink :to="`/monitors/${m.id}/edit`" class="btn-ghost">Edit</NuxtLink>
          <button type="button" class="btn-danger" @click="remove">Delete</button>
        </div>
      </div>
    </div>

    <!-- the last result is the focal point; uptime windows are grouped as one comparison -->
    <section class="card grid gap-5 p-5 md:grid-cols-[1fr_auto]">
      <div class="min-w-0">
        <p class="text-sm text-muted">Last check {{ m.last_check_at ? fmtDate(m.last_check_at) : 'not run yet' }}</p>
        <p class="mt-1 truncate text-lg font-semibold" :class="m.active && m.status === 0 ? 'text-down' : ''" :title="m.last_message ?? ''">{{ m.last_message ?? 'No checks yet' }}</p>
        <p class="mt-1 text-sm tabular-nums">{{ fmtMs(m.last_latency) }} <span class="text-muted">· 24h average {{ fmtMs(data.stats.avgLatency24h) }}</span></p>
      </div>
      <dl class="grid grid-cols-4 gap-4 text-sm tabular-nums md:gap-6">
        <div v-for="u in [{ l: '24h', v: data.stats.uptime24h }, { l: '7d', v: data.stats.uptime7d }, { l: '30d', v: data.stats.uptime30d }, { l: '90d', v: data.stats.uptime90d }]" :key="u.l">
          <dt class="text-muted">Uptime {{ u.l }}</dt>
          <dd class="text-lg font-semibold">{{ fmtPct(u.v) }}</dd>
        </div>
      </dl>
    </section>

    <section class="card p-4">
      <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 class="font-semibold">Response time</h2>
        <div class="segmented" role="group" aria-label="Time range">
          <button v-for="r in (['1h', '24h', '7d', '30d'] as const)" :key="r" type="button" class="segment" :aria-pressed="range === r" @click="range = r">{{ r }}</button>
        </div>
      </div>
      <ClientOnly>
        <LatencyChart :points="data.chart as any" :bucket-ms="data.bucketMs" :from="chartTo - RANGE_MS[range]" :to="chartTo" />
        <template #fallback><div class="h-52" /></template>
      </ClientOnly>
    </section>

    <section class="card p-4">
      <div class="mb-3 flex items-center justify-between">
        <h2 class="font-semibold">Last 90 days</h2>
        <span class="text-xs text-muted">Each bar is one UTC day</span>
      </div>
      <UptimeBars :days="data.days as any" />
    </section>

    <div class="grid gap-6 lg:grid-cols-2">
      <section class="card space-y-3 p-4 text-sm">
        <h2 class="font-semibold">Schedule</h2>
        <div class="flex justify-between gap-4"><span class="text-muted">Cron</span><span class="font-mono">{{ m.cron }}</span></div>
        <div class="flex justify-between gap-4"><span class="text-muted">Meaning</span><span class="text-right">{{ cronText }}</span></div>
        <div class="flex justify-between gap-4"><span class="text-muted">Timezone</span><span>{{ m.timezone }}</span></div>
        <div class="flex justify-between gap-4"><span class="text-muted">Last check</span><span>{{ fmtDate(m.last_check_at) }}</span></div>
        <div class="flex justify-between gap-4"><span class="text-muted">Next check</span><span>{{ !m.active ? 'Paused' : m.status === 0 && m.type !== 'push' ? 'Within a minute (down)' : fmtDate(m.next_run_at) }}</span></div>
        <div class="flex justify-between gap-4"><span class="text-muted">Last result</span><span class="truncate text-right" :title="m.last_message">{{ m.last_message ?? 'No checks yet' }}</span></div>
      </section>

      <section class="card space-y-3 p-4 text-sm">
        <template v-if="m.type === 'push'">
          <h2 class="font-semibold">Push URL</h2>
          <p class="text-muted">Call this from your job (GET or POST). Use <code>status=down</code> to report a failure.</p>
          <label for="push-url" class="label">Push URL</label>
          <div class="flex gap-2">
            <input id="push-url" :value="pushUrl" readonly class="input font-mono text-xs">
            <button type="button" class="btn-ghost" @click="copy(pushUrl)">Copy</button>
          </div>
          <pre class="overflow-x-auto rounded-lg bg-zinc-50 p-3 text-xs dark:bg-zinc-950">curl -fsS "{{ pushUrl }}"</pre>
        </template>
        <h2 class="font-semibold">Badges</h2>
        <p class="text-muted">Available while this monitor is on a published status page.</p>
        <div v-for="b in [{ q: 'type=status', l: 'Status' }, { q: 'type=uptime&days=30', l: 'Uptime 30d' }, { q: 'type=latency', l: 'Latency' }]" :key="b.q">
          <label :for="`badge-${b.l}`" class="label">{{ b.l }} badge</label>
          <div class="flex gap-2">
            <input :id="`badge-${b.l}`" :value="`${badgeBase}?${b.q}`" readonly class="input font-mono text-xs">
            <button type="button" class="btn-ghost shrink-0 whitespace-nowrap" :aria-label="`Copy ${b.l} badge as Markdown`" @click="copy(`![${b.l}](${badgeBase}?${b.q})`)">Copy Markdown</button>
          </div>
        </div>
      </section>
    </div>

    <section class="card overflow-hidden">
      <h2 class="border-b border-zinc-200 px-4 py-3 font-semibold dark:border-zinc-800">Incidents</h2>
      <p v-if="!data.incidents.length" class="p-4 text-sm text-muted">No incidents recorded.</p>
      <div v-else class="overflow-x-auto"><table class="w-full min-w-[32rem] text-sm">
        <thead><tr><th class="table-head">Started</th><th class="table-head">Duration</th><th class="table-head">Cause</th></tr></thead>
        <tbody class="divide-y divide-zinc-200 dark:divide-zinc-800">
          <tr v-for="i in data.incidents as any[]" :key="i.id">
            <td class="px-4 py-2 whitespace-nowrap">{{ fmtDate(i.started_at) }}</td>
            <td class="px-4 py-2 whitespace-nowrap" :class="i.resolved_at ? '' : 'text-down'">{{ i.resolved_at ? duration(i.resolved_at - i.started_at) : `Ongoing (${duration(Date.now() - i.started_at)})` }}</td>
            <td class="px-4 py-2 text-muted">{{ i.cause }}</td>
          </tr>
        </tbody>
      </table></div>
    </section>

    <section class="card overflow-hidden">
      <div class="flex items-center justify-between border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
        <h2 class="font-semibold">Check history</h2>
        <label class="flex min-h-11 items-center gap-2 text-sm sm:min-h-0"><input v-model="onlyDown" type="checkbox"> Failures only</label>
      </div>
      <div class="overflow-x-auto"><table class="w-full min-w-[36rem] text-sm">
        <thead><tr><th class="table-head">Time</th><th class="table-head">Status</th><th class="table-head">Response</th><th class="table-head">Message</th></tr></thead>
        <tbody class="divide-y divide-zinc-200 dark:divide-zinc-800">
          <tr v-for="b in beats" :key="b.id">
            <td class="px-4 py-2 whitespace-nowrap">{{ fmtDate(b.ts, { dateStyle: 'short', timeStyle: 'medium' }) }}</td>
            <td class="px-4 py-2"><StatusPill :status="b.status" /></td>
            <td class="px-4 py-2 whitespace-nowrap">{{ fmtMs(b.latency) }}</td>
            <td class="max-w-md truncate px-4 py-2 text-muted" :title="b.message">{{ b.message }}</td>
          </tr>
        </tbody>
      </table></div>
      <div v-if="beatsError" class="p-4"><FetchError :error="beatsError" what="check history" @retry="loadBeats()" /></div>
      <p v-else-if="beatsLoading" class="p-4 text-sm text-muted">Loading checks…</p>
      <p v-else-if="!beats.length" class="p-4 text-sm text-muted">{{ onlyDown ? 'No failed checks in the stored history.' : m.active ? `No checks yet. The first one runs at ${fmtDate(m.next_run_at)}.` : 'No checks yet. Resume the monitor to start checking.' }}</p>
      <div v-if="beats.length && !beatsDone && !beatsLoading" class="border-t border-zinc-200 p-3 text-center dark:border-zinc-800">
        <button type="button" class="btn-ghost" @click="loadBeats()">Load older checks</button>
      </div>
    </section>
  </div>
</template>
