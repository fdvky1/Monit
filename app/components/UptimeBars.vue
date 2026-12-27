<script setup lang="ts">
interface Day { day: string, up: number, down: number, maint: number, latency?: number | null }
const props = withDefaults(defineProps<{ days: Day[], count?: number }>(), { count: 90 })

const cells = computed(() => {
  const map = new Map(props.days.map(d => [d.day, d]))
  const now = Date.now()
  return Array.from({ length: props.count }, (_, i) => {
    const key = new Date(now - (props.count - 1 - i) * 86_400_000).toISOString().slice(0, 10)
    const d = map.get(key)
    const total = d ? d.up + d.down : 0
    const pct = total ? (d!.up / total) * 100 : null
    const cls = !d ? 'bg-zinc-200 dark:bg-zinc-800'
      : pct === null ? 'bg-maint'
        : pct >= 99.9 ? 'bg-up' : pct >= 95 ? 'bg-pending' : 'bg-down'
    const label = !d ? 'No data' : pct === null ? 'Maintenance' : `${pct.toFixed(2)}% uptime${d.down ? `, ${d.down} failed check(s)` : ''}`
    return { key, cls, title: `${fmtDate(new Date(`${key}T00:00:00Z`).getTime(), { dateStyle: 'medium', timeZone: 'UTC' })}\n${label}` }
  })
})
const summary = computed(() => {
  const up = props.days.reduce((a, d) => a + d.up, 0)
  const down = props.days.reduce((a, d) => a + d.down, 0)
  const badDays = props.days.filter(d => d.down > 0).length
  return up + down ? `Last ${props.count} days: ${((up / (up + down)) * 100).toFixed(2)}% uptime, ${badDays} day(s) with failures` : `No data for the last ${props.count} days`
})
</script>

<template>
  <div class="flex h-8 items-stretch gap-[2px]" role="img" :aria-label="summary">
    <span aria-hidden="true" v-for="c in cells" :key="c.key" class="flex-1 rounded-sm transition-opacity hover:opacity-70" :class="c.cls" :title="c.title" />
  </div>
</template>
