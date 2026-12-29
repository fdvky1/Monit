<script setup lang="ts">
useHead({ title: 'Announcements' })
const toast = useToast()
const { data: list, refresh, error } = await useFetch('/api/announcements', { default: () => [] as any[] })
const { data: pages } = await useFetch('/api/status-pages', { default: () => [] as any[] })
const { data: monitors } = await useFetch('/api/monitors?basic=1', { default: () => [] as any[] })

const SEVERITY: Record<string, { label: string, cls: string }> = {
  info: { label: 'Info', cls: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300' },
  minor: { label: 'Minor', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' },
  major: { label: 'Major', cls: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300' },
  maintenance: { label: 'Maintenance', cls: 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300' },
}
const now = ref(Date.now())
const groups = computed(() => ({
  active: list.value.filter(a => a.state !== 'resolved' && a.starts_at <= now.value),
  upcoming: list.value.filter(a => a.state !== 'resolved' && a.starts_at > now.value),
  resolved: list.value.filter(a => a.state === 'resolved'),
}))

const open = ref(false)
const editing = ref<number | null>(null)
const form = reactive({ title: '', body: '', severity: 'minor', state: 'investigating', status_page_id: '' as string | number, monitor_ids: [] as number[], starts: '', ends: '' })
function edit(a?: any) {
  editing.value = a?.id ?? null
  Object.assign(form, a
    ? { title: a.title, body: a.body ?? '', severity: a.severity, state: a.state, status_page_id: a.status_page_id ?? '', monitor_ids: [...a.monitor_ids], starts: toLocalInput(a.starts_at), ends: toLocalInput(a.ends_at) }
    : { title: '', body: '', severity: 'minor', state: 'investigating', status_page_id: '', monitor_ids: [], starts: toLocalInput(Date.now()), ends: '' })
  open.value = true
}
watch(() => form.severity, (s) => {
  if (!editing.value) form.state = s === 'maintenance' ? 'scheduled' : 'investigating'
})
async function save() {
  const body = { ...form, starts_at: fromLocalInput(form.starts), ends_at: fromLocalInput(form.ends) }
  try {
    if (editing.value) await $fetch(`/api/announcements/${editing.value}`, { method: 'PUT', body })
    else await $fetch('/api/announcements', { method: 'POST', body })
    toast.success('Saved')
    open.value = false
    await refresh()
  }
  catch (e) {
    toast.error(e)
  }
}

const updOpen = ref(false)
const upd = reactive({ id: 0, title: '', state: 'identified', message: '' })
function postUpdate(a: any) {
  Object.assign(upd, { id: a.id, title: a.title, state: a.state === 'resolved' ? 'resolved' : a.state, message: '' })
  updOpen.value = true
}
async function sendUpdate() {
  try {
    await $fetch(`/api/announcements/${upd.id}/updates`, { method: 'POST', body: upd })
    toast.success('Update posted')
    updOpen.value = false
    await refresh()
  }
  catch (e) {
    toast.error(e)
  }
}
async function remove(a: any) {
  if (!confirm(`Delete "${a.title}"?`)) return
  await $fetch(`/api/announcements/${a.id}`, { method: 'DELETE' }).catch(toast.error)
  await refresh()
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold">Announcements</h1>
        <p class="text-sm text-muted">Incidents and maintenance shown on your status pages. Monitors under active maintenance don't alert.</p>
      </div>
      <button type="button" class="btn-primary" @click="edit()">New announcement</button>
    </div>

    <template v-for="(items, key) in groups" :key="key">
      <section v-if="items.length" class="space-y-3">
        <h2 class="font-semibold capitalize">{{ key }}</h2>
        <article v-for="a in items" :key="a.id" class="card p-4">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-2">
                <span class="rounded-full px-2 py-0.5 text-xs font-medium" :class="SEVERITY[a.severity]?.cls">{{ SEVERITY[a.severity]?.label }}</span>
                <h3 class="font-semibold">{{ a.title }}</h3>
                <span class="text-xs text-muted capitalize">{{ a.state }}</span>
              </div>
              <p class="mt-1 text-xs text-muted">
                {{ fmtDate(a.starts_at) }}<template v-if="a.ends_at"> → {{ fmtDate(a.ends_at) }}</template>
                · {{ a.status_page_title ?? 'All status pages' }}
                <template v-if="a.monitor_ids.length"> · {{ a.monitor_ids.length }} monitor(s)</template>
              </p>
            </div>
            <div class="flex gap-2">
              <button type="button" v-if="a.state !== 'resolved'" class="btn-ghost" @click="postUpdate(a)">Post update</button>
              <button type="button" class="btn-ghost" @click="edit(a)">Edit</button>
              <button type="button" class="btn-ghost text-down" @click="remove(a)">Delete</button>
            </div>
          </div>
          <ol v-if="a.updates.length" class="mt-3 space-y-2 border-l border-zinc-200 pl-4 dark:border-zinc-800">
            <li v-for="u in a.updates" :key="u.id" class="text-sm">
              <span class="font-medium capitalize">{{ u.state }}</span>
              <span class="ml-2 text-xs text-muted">{{ fmtDate(u.created_at) }}</span>
              <p class="whitespace-pre-line text-zinc-600 dark:text-zinc-400">{{ u.message }}</p>
            </li>
          </ol>
        </article>
      </section>
    </template>
    <FetchError v-if="error" :error="error" what="announcements" @retry="refresh" />
    <p v-else-if="!list.length" class="card p-6 text-center text-sm text-muted">No announcements. Post one when something breaks or before planned maintenance.</p>

    <Modal v-model="open" :title="editing ? 'Edit announcement' : 'New announcement'" wide>
      <form class="space-y-4" @submit.prevent="save">
        <div>
          <label class="label" for="at">Title</label>
          <input id="at" v-model="form.title" class="input" required maxlength="200" placeholder="Elevated error rates on the API">
        </div>
        <div class="grid gap-4 sm:grid-cols-3">
          <div>
            <label class="label" for="asev">Severity</label>
            <select id="asev" v-model="form.severity" class="input">
              <option v-for="s in SEVERITIES" :key="s" :value="s">{{ SEVERITY[s]!.label }}</option>
            </select>
          </div>
          <div>
            <label class="label" for="ast">State</label>
            <select id="ast" v-model="form.state" class="input">
              <option v-for="s in ANNOUNCEMENT_STATES" :key="s" :value="s" class="capitalize">{{ s }}</option>
            </select>
          </div>
          <div>
            <label class="label" for="ap">Show on</label>
            <select id="ap" v-model="form.status_page_id" class="input">
              <option value="">All status pages</option>
              <option v-for="p in pages" :key="p.id" :value="p.id">{{ p.title }}</option>
            </select>
          </div>
        </div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="label" for="as">Starts</label>
            <input id="as" v-model="form.starts" type="datetime-local" class="input" required>
          </div>
          <div>
            <label class="label" for="ae">Ends <span class="font-normal text-muted">(optional)</span></label>
            <input id="ae" v-model="form.ends" type="datetime-local" class="input">
          </div>
        </div>
        <div v-if="!editing">
          <label class="label" for="ab">Message</label>
          <textarea id="ab" v-model="form.body" rows="4" class="input" placeholder="We're investigating reports of…" />
          <p class="hint">Becomes the first entry in the timeline.</p>
        </div>
        <div>
          <span class="label">Affected monitors</span>
          <div class="grid max-h-48 gap-1 overflow-y-auto rounded-lg border border-zinc-200 p-3 sm:grid-cols-2 dark:border-zinc-800">
            <label v-for="m in monitors" :key="m.id" class="flex items-center gap-2 text-sm"><input v-model="form.monitor_ids" type="checkbox" :value="m.id"> {{ m.name }}</label>
            <span v-if="!monitors.length" class="text-sm text-muted">No monitors</span>
          </div>
          <p v-if="form.severity === 'maintenance'" class="hint">During the window, these monitors are recorded as maintenance and send no alerts.</p>
        </div>
        <div class="flex justify-end"><button class="btn-primary">Save</button></div>
      </form>
    </Modal>

    <Modal v-model="updOpen" :title="`Update: ${upd.title}`">
      <form class="space-y-4" @submit.prevent="sendUpdate">
        <div>
          <label class="label" for="us">State</label>
          <select id="us" v-model="upd.state" class="input">
            <option v-for="s in ANNOUNCEMENT_STATES" :key="s" :value="s" class="capitalize">{{ s }}</option>
          </select>
        </div>
        <div>
          <label class="label" for="um">Message</label>
          <textarea id="um" v-model="upd.message" rows="4" class="input" required />
        </div>
        <div class="flex justify-end"><button class="btn-primary">Post update</button></div>
      </form>
    </Modal>
  </div>
</template>
