<script setup lang="ts">
useHead({ title: 'Setup' })
const toast = useToast()
const { data, refresh } = await useFetch('/api/setup')
const siteName = ref('Monit*')
const running = ref(false)
const ready = useState<boolean | null>('initialized')

async function run() {
  running.value = true
  try {
    const res = await $fetch('/api/setup', { method: 'POST', body: { siteName: siteName.value } })
    ready.value = res.initialized
    toast.success(res.applied.length ? `Applied ${res.applied.length} migration(s)` : 'Database already up to date')
    await refresh()
    if (res.initialized) await navigateTo('/', { external: true })
  }
  catch (e) {
    toast.error(e)
  }
  finally {
    running.value = false
  }
}
</script>

<template>
  <div class="mx-auto max-w-xl space-y-6">
    <div>
      <h1 class="text-2xl font-semibold">Setup</h1>
      <p class="text-sm text-muted">Creates the D1 schema. Safe to run again: only pending migrations are applied.</p>
    </div>
    <div class="card divide-y divide-zinc-200 dark:divide-zinc-800">
      <div class="flex items-center justify-between p-4 text-sm">
        <span>Database (D1)</span>
        <span :class="data?.initialized ? 'text-up' : 'text-pending'">{{ data?.initialized ? 'Up to date' : `${data?.pending.length} pending migration(s)` }}</span>
      </div>
      <div class="flex items-center justify-between p-4 text-sm">
        <span>Image storage (R2)</span>
        <span :class="data?.r2 ? 'text-up' : 'text-muted'">{{ data?.r2 ? 'Connected' : 'Not bound: logo uploads are disabled' }}</span>
      </div>
      <ul v-if="data?.pending.length" class="p-4 font-mono text-xs text-muted">
        <li v-for="m in data.pending" :key="m">{{ m }}</li>
      </ul>
    </div>
    <div v-if="!data?.initialized" class="card space-y-4 p-4">
      <div>
        <label class="label" for="site">Site name</label>
        <input id="site" v-model="siteName" class="input">
      </div>
      <button type="button" class="btn-primary" :disabled="running" @click="run">{{ running ? 'Running…' : 'Run setup' }}</button>
    </div>
    <NuxtLink v-else to="/" class="btn-primary">Go to dashboard</NuxtLink>
  </div>
</template>
