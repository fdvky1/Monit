<script setup lang="ts">
const props = withDefaults(defineProps<{ status: number | null, active?: number | boolean }>(), { active: 1 })
const paused = computed(() => props.active === 0 || props.active === false || props.status === null)
const label = computed(() => (paused.value ? 'Paused' : STATUS_LABEL[props.status!]))
const cls = computed(() => paused.value
  ? 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
  : ['bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300', 'bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300', 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300', 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'][props.status!])
</script>

<template>
  <span class="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium" :class="cls">
    <span class="size-1.5 rounded-full bg-current" aria-hidden="true" />
    {{ label }}
  </span>
</template>
