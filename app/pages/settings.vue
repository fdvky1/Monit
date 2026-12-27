<script setup lang="ts">
useHead({ title: 'Settings' })
const toast = useToast()
const { data } = await useFetch('/api/settings')
const form = reactive({ site_name: data.value?.site_name ?? 'Monit*', retention_days: data.value?.retention_days ?? 30 })
const { data: setup } = await useFetch('/api/setup')
const saving = ref(false)
const running = ref(false)

async function save() {
  saving.value = true
  try {
    await $fetch('/api/settings', { method: 'PUT', body: form })
    toast.success('Settings saved')
  }
  catch (e) {
    toast.error(e)
  }
  finally {
    saving.value = false
  }
}
async function runTick() {
  running.value = true
  try {
    const r = await $fetch('/api/cron/run', { method: 'POST' })
    toast.success(`Checked ${r.checked} due monitor(s)`)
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
  <div class="mx-auto max-w-2xl space-y-6">
    <h1 class="text-2xl font-semibold">Settings</h1>
    <form class="card space-y-4 p-5" @submit.prevent="save">
      <div>
        <label class="label" for="sn">Site name</label>
        <input id="sn" v-model="form.site_name" class="input" required maxlength="100">
      </div>
      <div>
        <label class="label" for="ret">Keep check history for (days)</label>
        <input id="ret" v-model.number="form.retention_days" type="number" min="1" max="365" class="input">
        <p class="hint">Individual checks older than this are deleted daily. Daily uptime totals are kept for 400 days, so 90-day bars stay accurate.</p>
      </div>
      <button class="btn-primary" :disabled="saving">Save</button>
    </form>

    <section class="card space-y-3 p-5 text-sm">
      <h2 class="font-semibold">System</h2>
      <div class="flex justify-between"><span class="text-muted">Database</span><span>{{ setup?.initialized ? 'Up to date' : `${setup?.pending.length} pending migration(s)` }}</span></div>
      <div class="flex justify-between"><span class="text-muted">R2 storage</span><span>{{ setup?.r2 ? 'Connected' : 'Not bound' }}</span></div>
      <div class="flex justify-between"><span class="text-muted">Scheduler</span><span>Cron trigger every minute</span></div>
      <div class="flex flex-wrap gap-2 pt-2">
        <NuxtLink v-if="!setup?.initialized" to="/setup" class="btn-primary">Run setup</NuxtLink>
        <button type="button" class="btn-ghost" :disabled="running" @click="runTick">{{ running ? 'Running…' : 'Run due checks now' }}</button>
      </div>
      <p class="hint">"Run due checks now" runs one scheduler tick by hand. Useful in local dev, where no cron trigger fires.</p>
    </section>
  </div>
</template>
