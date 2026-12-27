<script setup lang="ts">
const props = withDefaults(defineProps<{ beats: { ts: number, status: number, latency: number | null, message?: string | null }[], slots?: number }>(), { slots: 40 })
const cells = computed(() => {
  const last = props.beats.slice(-props.slots)
  return [...Array.from({ length: props.slots - last.length }, () => null), ...last]
})
// the bar is color-coded, so screen readers get the same information as text
const summary = computed(() => {
  const last = props.beats.slice(-props.slots)
  if (!last.length) return 'No checks yet'
  const down = last.filter(b => b.status === 0).length
  return `Last ${last.length} checks: ${last.length - down} without failure, ${down} failed`
})
</script>

<template>
  <div class="flex h-6 items-stretch gap-[2px]" role="img" :aria-label="summary">
    <span
      aria-hidden="true"
      v-for="(b, i) in cells"
      :key="i"
      class="w-1.5 flex-1 rounded-sm"
      :class="b ? STATUS_COLOR[b.status] : 'bg-zinc-200 dark:bg-zinc-800'"
      :title="b ? `${fmtDate(b.ts)} · ${STATUS_LABEL[b.status]} · ${fmtMs(b.latency)}${b.message ? `\n${b.message}` : ''}` : 'No data'"
    />
  </div>
</template>
