<script setup lang="ts">
import type { Monitor } from '#shared/utils/status'

const props = defineProps<{ monitor?: Monitor | null }>()
const emit = defineEmits<{ saved: [id: number] }>()
const toast = useToast()
const { data: notifications } = await useFetch('/api/notifications', { default: () => [] as any[] })

const m = props.monitor
const form = reactive({
  name: m?.name ?? '',
  description: m?.description ?? '',
  type: m?.type ?? 'http',
  url: m?.url ?? 'https://',
  method: m?.method ?? 'GET',
  headers: m?.headers ?? '',
  body: m?.body ?? '',
  expected_status: m?.expected_status ?? '200-299',
  keyword: m?.keyword ?? '',
  keyword_invert: !!m?.keyword_invert,
  hostname: m?.hostname ?? '',
  port: m?.port ?? null as number | null,
  dns_record_type: m?.dns_record_type ?? 'A',
  timeout_ms: m?.timeout_ms ?? 10000,
  retries: m?.retries ?? 0,
  follow_redirects: m ? !!m.follow_redirects : true,
  upside_down: !!m?.upside_down,
  cron: m?.cron ?? '*/5 * * * *',
  timezone: m?.timezone ?? 'UTC',
  notification_ids: m ? JSON.parse(m.notification_ids || '[]') as number[] : [] as number[],
  active: m ? !!m.active : true,
})
// browser timezone is only known after hydration
if (!m) onMounted(() => (form.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'))
if (!m) watch(notifications, list => (form.notification_ids = list.filter(n => n.is_default).map(n => n.id)), { immediate: true })

const TYPES = [
  { value: 'http', label: 'HTTP(s)', hint: 'Request a URL and check the status code' },
  { value: 'keyword', label: 'HTTP(s) + keyword', hint: 'Also require a word in the response body' },
  { value: 'tcp', label: 'TCP port', hint: 'Open a TCP connection to host:port' },
  { value: 'dns', label: 'DNS', hint: 'Resolve a record over DNS-over-HTTPS' },
  { value: 'push', label: 'Push (heartbeat)', hint: 'Your job calls a URL; silence means down' },
]
const isHttp = computed(() => form.type === 'http' || form.type === 'keyword')
const saving = ref(false)

async function save() {
  saving.value = true
  try {
    const res = m
      ? await $fetch(`/api/monitors/${m.id}`, { method: 'PUT', body: form })
      : await $fetch('/api/monitors', { method: 'POST', body: form })
    toast.success(m ? 'Monitor updated' : 'Monitor created')
    emit('saved', res.id)
  }
  catch (e) {
    toast.error(e)
  }
  finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="space-y-6" @submit.prevent="save">
    <section class="card space-y-4 p-5">
      <h2 class="font-semibold">General</h2>
      <div>
        <span id="type-label" class="label">Type</span>
        <div role="radiogroup" aria-labelledby="type-label" class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          <label v-for="t in TYPES" :key="t.value" class="rounded-lg border p-3 text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-current" :class="form.type === t.value ? 'border-zinc-900 ring-1 ring-zinc-900 dark:border-zinc-100 dark:ring-zinc-100' : 'border-zinc-200 dark:border-zinc-800'">
            <input v-model="form.type" type="radio" :value="t.value" class="sr-only">
            <span class="font-medium">{{ t.label }}</span>
            <span class="block text-xs text-muted">{{ t.hint }}</span>
          </label>
        </div>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label class="label" for="name">Name</label>
          <input id="name" v-model="form.name" class="input" required maxlength="120">
        </div>
        <div>
          <label class="label" for="desc">Description <span class="font-normal text-muted">(optional)</span></label>
          <input id="desc" v-model="form.description" class="input" maxlength="500">
        </div>
      </div>

      <template v-if="isHttp">
        <div class="grid gap-4 sm:grid-cols-[8rem_1fr]">
          <div>
            <label class="label" for="method">Method</label>
            <select id="method" v-model="form.method" class="input">
              <option v-for="x in ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS']" :key="x">{{ x }}</option>
            </select>
          </div>
          <div>
            <label class="label" for="url">URL</label>
            <input id="url" v-model="form.url" type="url" class="input" required>
          </div>
        </div>
        <div v-if="form.type === 'keyword'" class="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label class="label" for="kw">Keyword</label>
            <input id="kw" v-model="form.keyword" class="input" required>
            <p class="hint">Case-sensitive match against the first 1 MB of the body.</p>
          </div>
          <label class="flex min-h-11 items-center gap-2 pb-6 text-sm"><input v-model="form.keyword_invert" type="checkbox"> Down when found</label>
        </div>
      </template>

      <div v-if="form.type === 'tcp' || form.type === 'dns'" class="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <div>
          <label class="label" for="host">Hostname</label>
          <input id="host" v-model="form.hostname" class="input" required placeholder="example.com">
        </div>
        <div v-if="form.type === 'tcp'">
          <label class="label" for="port">Port</label>
          <input id="port" v-model.number="form.port" type="number" min="1" max="65535" class="input" required>
        </div>
        <div v-else>
          <label class="label" for="rr">Record type</label>
          <select id="rr" v-model="form.dns_record_type" class="input">
            <option v-for="x in ['A', 'AAAA', 'CNAME', 'MX', 'NS', 'TXT', 'SOA', 'CAA', 'SRV']" :key="x">{{ x }}</option>
          </select>
        </div>
      </div>
      <div v-if="form.type === 'dns'">
        <label class="label" for="dnsexp">Expected value <span class="font-normal text-muted">(optional)</span></label>
        <input id="dnsexp" v-model="form.keyword" class="input" placeholder="203.0.113.10">
        <p class="hint">Down when no answer contains this text.</p>
      </div>
      <p v-if="form.type === 'tcp'" class="hint">TCP checks use Cloudflare's socket API. Port 25 is blocked by Cloudflare.</p>
      <p v-if="form.type === 'push'" class="rounded-lg bg-zinc-50 p-3 text-sm text-zinc-600 dark:text-zinc-400 dark:bg-zinc-950">
        A push URL is generated after saving. On each scheduled run below, the monitor goes down if no push arrived since the previous run.
      </p>
    </section>

    <section class="card space-y-4 p-5">
      <h2 class="font-semibold">Schedule</h2>
      <CronField v-model:cron="form.cron" v-model:timezone="form.timezone" />
      <div v-if="form.type !== 'push'" class="grid gap-4 sm:grid-cols-2">
        <div>
          <label class="label" for="timeout">Timeout (ms)</label>
          <input id="timeout" v-model.number="form.timeout_ms" type="number" min="1000" max="30000" step="500" class="input">
        </div>
        <div>
          <label class="label" for="retries">Retries before down</label>
          <input id="retries" v-model.number="form.retries" type="number" min="0" max="3" class="input">
          <p class="hint">Retried within the same run, 2 s apart.</p>
        </div>
      </div>
    </section>

    <details v-if="isHttp" class="card p-5">
      <summary class="font-semibold">Advanced</summary>
      <div class="mt-4 space-y-4">
        <div>
          <label class="label" for="codes">Accepted status codes</label>
          <input id="codes" v-model="form.expected_status" class="input font-mono" placeholder="200-299,301">
        </div>
        <div>
          <label class="label" for="headers">Headers (JSON)</label>
          <textarea id="headers" v-model="form.headers" rows="3" class="input font-mono" placeholder="{&quot;Authorization&quot;: &quot;Bearer …&quot;}" />
        </div>
        <div v-if="!['GET', 'HEAD'].includes(form.method)">
          <label class="label" for="body">Body</label>
          <textarea id="body" v-model="form.body" rows="3" class="input font-mono" />
        </div>
        <label class="flex min-h-11 items-center gap-2 text-sm sm:min-h-8"><input v-model="form.follow_redirects" type="checkbox"> Follow redirects</label>
        <label class="flex min-h-11 items-center gap-2 text-sm sm:min-h-8"><input v-model="form.upside_down" type="checkbox"> Upside-down mode (up when the check fails)</label>
      </div>
    </details>

    <section class="card space-y-3 p-5">
      <h2 class="font-semibold">Notifications</h2>
      <p v-if="!notifications.length" class="text-sm text-muted">
        No channels yet. <NuxtLink to="/notifications" class="underline">Add one</NuxtLink>.
      </p>
      <label v-for="n in notifications" :key="n.id" class="flex min-h-11 items-center gap-2 text-sm sm:min-h-8">
        <input v-model="form.notification_ids" type="checkbox" :value="n.id">
        {{ n.name }} <span class="text-xs text-muted">{{ n.type }}</span>
      </label>
    </section>

    <div class="flex items-center justify-between">
      <label class="flex min-h-11 items-center gap-2 text-sm sm:min-h-8"><input v-model="form.active" type="checkbox"> Active</label>
      <button class="btn-primary" :disabled="saving">{{ saving ? 'Saving…' : m ? 'Save changes' : 'Create monitor' }}</button>
    </div>
  </form>
</template>
