<script setup lang="ts">
import type { StatusPageSection } from '#shared/utils/status'

const route = useRoute()
const toast = useToast()
const { data: page, error } = await useFetch<any>(`/api/status-pages/${route.params.id}`)
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Status page not found', fatal: true })
const { data: monitors } = await useFetch('/api/monitors?basic=1', { default: () => [] as any[] })
const { data: settings } = await useFetch('/api/settings')
useHead({ title: () => `Edit ${page.value?.title}` })

const form = reactive(structuredClone(toRaw(page.value)))
form.published = !!form.published
const saving = ref(false)
const uploading = ref(false)
const monitorName = (id: number) => monitors.value.find(m => m.id === id)?.name ?? `#${id} (deleted)`
const used = computed(() => new Set(form.config.sections.flatMap((s: any) => s.monitors)))

function move<T>(arr: T[], i: number, d: number) {
  const j = i + d
  if (j < 0 || j >= arr.length) return
  ;[arr[i], arr[j]] = [arr[j]!, arr[i]!]
}
function addMonitor(section: any, e: Event) {
  const el = e.target as HTMLSelectElement
  const id = Number(el.value)
  if (id) section.monitors.push(id)
  el.value = ''
}

async function upload(e: Event) {
  const file = (e.target as HTMLInputElement).files?.[0]
  if (!file) return
  if (file.size > 2 * 1024 * 1024) return toast.error('Logo must be 2 MB or smaller')
  uploading.value = true
  try {
    const body = new FormData()
    body.append('file', file)
    const res = await $fetch('/api/uploads', { method: 'POST', body })
    form.logo_key = res.key
  }
  catch (err) {
    toast.error(err)
  }
  finally {
    uploading.value = false
  }
}

async function save() {
  saving.value = true
  try {
    await $fetch(`/api/status-pages/${form.id}`, { method: 'PUT', body: form })
    toast.success('Status page saved')
  }
  catch (e) {
    toast.error(e)
  }
  finally {
    saving.value = false
  }
}
async function remove() {
  if (!confirm(`Delete "${form.title}"? The public URL will stop working.`)) return
  await $fetch(`/api/status-pages/${form.id}`, { method: 'DELETE' })
  await navigateTo('/status-pages')
}
</script>

<template>
  <form class="mx-auto max-w-3xl space-y-6" @submit.prevent="save">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <NuxtLink to="/status-pages" class="text-sm text-muted hover:underline">← Status pages</NuxtLink>
        <h1 class="mt-1 text-2xl font-semibold">{{ form.title }}</h1>
      </div>
      <div class="flex gap-2">
        <a :href="`/status/${page.slug}`" target="_blank" class="btn-ghost">Preview <span aria-hidden="true">↗</span><span class="sr-only">(opens in new tab)</span></a>
        <button class="btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
      </div>
    </div>

    <section class="card space-y-4 p-5">
      <h2 class="font-semibold">Page</h2>
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label class="label" for="t">Title</label>
          <input id="t" v-model="form.title" class="input" required>
        </div>
        <div>
          <label class="label" for="s">Slug</label>
          <input id="s" v-model="form.slug" class="input" required>
        </div>
      </div>
      <div>
        <label class="label" for="d">Description</label>
        <textarea id="d" v-model="form.description" rows="2" class="input" placeholder="Shown under the title" />
      </div>
      <div>
        <label class="label" for="f">Footer text</label>
        <input id="f" v-model="form.footer_text" class="input" placeholder="Example: copyright line or support email">
      </div>
      <label class="flex min-h-11 items-center gap-2 text-sm sm:min-h-8"><input v-model="form.published" type="checkbox"> Published (visible to everyone)</label>
    </section>

    <section class="card space-y-4 p-5">
      <h2 class="font-semibold">Branding</h2>
      <div class="flex items-center gap-4">
        <img v-if="form.logo_key" :src="`/api/assets/${form.logo_key}`" width="64" height="64" class="size-16 rounded border border-zinc-200 object-contain dark:border-zinc-800" alt="Logo">
        <div v-else class="flex size-16 items-center justify-center rounded border border-dashed border-zinc-300 text-xs text-muted dark:border-zinc-700">No logo</div>
        <div class="space-y-2">
          <template v-if="settings?.r2">
            <label class="btn-ghost has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-current">
              {{ uploading ? 'Uploading…' : 'Upload logo' }}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml" class="sr-only" :disabled="uploading" @change="upload">
            </label>
            <button v-if="form.logo_key" type="button" class="btn ml-2 text-down hover:bg-zinc-100 dark:hover:bg-zinc-800" @click="form.logo_key = null">Remove logo</button>
            <p class="hint">PNG, JPEG, WebP, GIF or SVG, up to 2 MB. Stored in R2.</p>
          </template>
          <p v-else class="text-sm text-muted">Bind an R2 bucket as <code>BUCKET</code> to upload a logo.</p>
        </div>
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label class="label" for="ac">Accent color</label>
          <div class="flex items-center gap-3"><input id="ac" v-model="form.accent_color" type="color" class="h-11 w-14 rounded border border-zinc-300 dark:border-zinc-700"><span class="font-mono text-sm">{{ form.accent_color }}</span></div>
          <p class="hint">Used for the thin bar at the top of the public page.</p>
        </div>
        <div>
          <label class="label" for="th">Theme</label>
          <select id="th" v-model="form.theme" class="input">
            <option value="auto">Follow visitor's system</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </div>
      </div>
      <label class="flex min-h-11 items-center gap-2 text-sm sm:min-h-8"><input v-model="form.config.showUptime" type="checkbox"> Show uptime percentages</label>
      <label class="flex min-h-11 items-center gap-2 text-sm sm:min-h-8"><input v-model="form.config.showLatency" type="checkbox"> Show response times</label>
    </section>

    <section class="card space-y-4 p-5">
      <div class="flex items-center justify-between">
        <h2 class="font-semibold">Sections</h2>
        <button type="button" class="btn-ghost" @click="form.config.sections.push({ name: '', monitors: [] })">Add section</button>
      </div>
      <div v-for="(sec, si) in (form.config.sections as StatusPageSection[])" :key="si" class="space-y-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
        <label :for="`sec-${si}`" class="label">Section name</label>
        <div class="flex gap-2">
          <input :id="`sec-${si}`" v-model="sec.name" class="input" placeholder="Example: API">
          <button type="button" class="btn-ghost w-11 px-0" :aria-label="`Move section ${sec.name} up`" :disabled="si === 0" @click="move(form.config.sections, si, -1)"><span aria-hidden="true">↑</span></button>
          <button type="button" class="btn-ghost w-11 px-0" :aria-label="`Move section ${sec.name} down`" :disabled="si === form.config.sections.length - 1" @click="move(form.config.sections, si, 1)"><span aria-hidden="true">↓</span></button>
          <button type="button" class="btn-ghost px-3 text-down" @click="form.config.sections.splice(si, 1)">Remove</button>
        </div>
        <ul class="space-y-1">
          <li v-for="(mid, mi) in (sec.monitors as number[])" :key="mid" class="flex items-center justify-between gap-2 rounded-md bg-zinc-50 py-1 pr-1 pl-3 text-sm dark:bg-zinc-950">
            <span class="truncate">{{ monitorName(mid) }}</span>
            <span class="flex shrink-0 gap-1">
              <button type="button" class="btn w-11 px-0 hover:bg-zinc-200 dark:hover:bg-zinc-800" :aria-label="`Move ${monitorName(mid)} up`" :disabled="mi === 0" @click="move(sec.monitors, mi, -1)"><span aria-hidden="true">↑</span></button>
              <button type="button" class="btn w-11 px-0 hover:bg-zinc-200 dark:hover:bg-zinc-800" :aria-label="`Move ${monitorName(mid)} down`" :disabled="mi === sec.monitors.length - 1" @click="move(sec.monitors, mi, 1)"><span aria-hidden="true">↓</span></button>
              <button type="button" class="btn px-2 text-down hover:bg-zinc-200 dark:hover:bg-zinc-800" :aria-label="`Remove ${monitorName(mid)}`" @click="sec.monitors.splice(mi, 1)">Remove</button>
            </span>
          </li>
          <li v-if="!sec.monitors.length" class="text-sm text-muted">No monitors in this section yet.</li>
        </ul>
        <label :for="`add-${si}`" class="label">Add a monitor</label>
        <select :id="`add-${si}`" class="input" @change="addMonitor(sec, $event)">
          <option value="">Choose a monitor…</option>
          <option v-for="m in monitors.filter(m => !used.has(m.id))" :key="m.id" :value="m.id">{{ m.name }}</option>
        </select>
      </div>
    </section>

    <div class="flex justify-between">
      <button type="button" class="btn-danger" @click="remove">Delete page</button>
      <button class="btn-primary" :disabled="saving">{{ saving ? 'Saving…' : 'Save' }}</button>
    </div>
  </form>
</template>
