<script setup lang="ts">
import cronstrue from 'cronstrue'

const cron = defineModel<string>('cron', { required: true })
const timezone = defineModel<string>('timezone', { required: true })

const PRESETS = [
  { label: 'Every minute', value: '* * * * *' },
  { label: 'Every 2 minutes', value: '*/2 * * * *' },
  { label: 'Every 5 minutes', value: '*/5 * * * *' },
  { label: 'Every 15 minutes', value: '*/15 * * * *' },
  { label: 'Every 30 minutes', value: '*/30 * * * *' },
  { label: 'Hourly', value: '0 * * * *' },
  { label: 'Every 6 hours', value: '0 */6 * * *' },
  { label: 'Daily at 09:00', value: '0 9 * * *' },
  { label: 'Business hours, every 5 min', value: '*/5 9-17 * * 1-5' },
]
const timezones = (() => {
  try {
    return ['UTC', ...Intl.supportedValuesOf('timeZone').filter(z => z !== 'UTC')]
  }
  catch {
    return ['UTC']
  }
})()

const description = computed(() => {
  try {
    return cronstrue.toString(cron.value, { use24HourTimeFormat: true, verbose: true })
  }
  catch {
    return ''
  }
})

const preview = ref<{ error: string | null, next: number[] }>({ error: null, next: [] as number[] })
let timer: ReturnType<typeof setTimeout> | undefined
watch([cron, timezone], () => {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    preview.value = await $fetch<{ error: string | null, next: number[] }>('/api/cron/preview', { method: 'POST', body: { cron: cron.value, timezone: timezone.value } })
      .catch(() => ({ error: 'Could not validate', next: [] }))
  }, 300)
}, { immediate: true })

const fmtNext = (t: number) => new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short', timeZone: timezone.value }).format(t)
</script>

<template>
  <div class="space-y-3">
    <div class="grid gap-3 sm:grid-cols-[1fr_auto]">
      <div>
        <label class="label" for="cron">Schedule (cron)</label>
        <input id="cron" v-model="cron" class="input font-mono" placeholder="*/5 * * * *" spellcheck="false">
      </div>
      <div>
        <label class="label" for="preset">Preset</label>
        <select id="preset" class="input" :value="PRESETS.find(p => p.value === cron)?.value ?? ''" @change="cron = ($event.target as HTMLSelectElement).value || cron">
          <option value="">Custom</option>
          <option v-for="p in PRESETS" :key="p.value" :value="p.value">{{ p.label }}</option>
        </select>
      </div>
    </div>
    <div>
      <label class="label" for="tz">Timezone</label>
      <select id="tz" v-model="timezone" class="input">
        <option v-for="z in timezones" :key="z" :value="z">{{ z }}</option>
      </select>
    </div>
    <div class="rounded-lg bg-zinc-50 p-3 text-sm dark:bg-zinc-950">
      <p v-if="preview.error" class="text-down">{{ preview.error }}</p>
      <template v-else>
        <p v-if="description" class="font-medium">{{ description }}</p>
        <p class="mt-1 text-xs text-muted">Next runs: {{ preview.next.map(fmtNext).join(' · ') || 'none scheduled' }}</p>
      </template>
      <p class="mt-2 text-xs text-muted">Format: minute hour day-of-month month day-of-week. Checks run at most once per minute.</p>
    </div>
  </div>
</template>
