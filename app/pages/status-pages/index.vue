<script setup lang="ts">
useHead({ title: 'Status pages' })
const toast = useToast()
const { data: pages, error, refresh } = await useFetch('/api/status-pages', { default: () => [] as any[] })
const open = ref(false)
const form = reactive({ title: '', slug: '' })
const slugTouched = ref(false)
watch(() => form.title, (t) => {
  if (!slugTouched.value) form.slug = t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64)
})
async function create() {
  try {
    const { id } = await $fetch('/api/status-pages', { method: 'POST', body: { ...form, config: { sections: [{ name: 'Services', monitors: [] }] } } })
    await navigateTo(`/status-pages/${id}`)
  }
  catch (e) {
    toast.error(e)
  }
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-semibold">Status pages</h1>
        <p class="text-sm text-muted">Public pages showing the health of selected monitors.</p>
      </div>
      <button type="button" class="btn-primary" @click="open = true">New status page</button>
    </div>
    <div class="grid gap-4 sm:grid-cols-2">
      <div v-for="p in pages" :key="p.id" class="card flex flex-col gap-3 p-4">
        <div class="flex items-center gap-3">
          <img v-if="p.logo_key" :src="`/api/assets/${p.logo_key}`" width="40" height="40" class="size-10 rounded object-contain" alt="">
          <div v-else class="flex size-10 items-center justify-center rounded bg-zinc-100 text-lg font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200" aria-hidden="true">{{ p.title[0] }}</div>
          <div class="min-w-0">
            <div class="truncate font-medium">{{ p.title }}</div>
            <div class="truncate text-xs text-muted">/status/{{ p.slug }} · {{ p.config.sections.reduce((n: number, s: any) => n + s.monitors.length, 0) }} monitor(s) · {{ p.published ? 'Published' : 'Draft' }}</div>
          </div>
        </div>
        <div class="flex gap-2">
          <NuxtLink :to="`/status-pages/${p.id}`" class="btn-ghost">Edit</NuxtLink>
          <!-- ↗ marks the new-tab link: the public page is opened beside the admin -->
          <a :href="`/status/${p.slug}`" target="_blank" class="btn-ghost">View public page <span aria-hidden="true">↗</span><span class="sr-only">(opens in new tab)</span></a>
        </div>
      </div>
    </div>
    <FetchError v-if="error" :error="error" what="status pages" @retry="refresh" />
    <p v-else-if="!pages.length" class="card p-6 text-center text-sm text-muted">No status pages yet. Create one, then add the monitors your users should see.</p>

    <Modal v-model="open" title="New status page">
      <form class="space-y-4" @submit.prevent="create">
        <div>
          <label class="label" for="pt">Title</label>
          <input id="pt" v-model="form.title" class="input" required placeholder="Example: Service status">
        </div>
        <div>
          <label class="label" for="ps">Slug</label>
          <div class="flex items-center gap-1 text-sm"><span class="text-muted">/status/</span><input id="ps" v-model="form.slug" class="input" required pattern="[a-z0-9](?:[a-z0-9\-]*[a-z0-9])?" @input="slugTouched = true"></div>
        </div>
        <div class="flex justify-end"><button class="btn-primary">Create</button></div>
      </form>
    </Modal>
  </div>
</template>
