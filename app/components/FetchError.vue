<script setup lang="ts">
defineProps<{ error: unknown, what: string }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <div role="alert" class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-900 dark:border-red-900 dark:bg-red-950 dark:text-red-100">
    <span>Couldn't load {{ what }}: {{ apiError(error) }}</span>
    <button type="button" class="btn-ghost border-red-300 dark:border-red-800" @click="$emit('retry')">Try again</button>
  </div>
</template>
