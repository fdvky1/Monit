<script setup lang="ts">
const open = defineModel<boolean>({ required: true })
defineProps<{ title: string, wide?: boolean }>()
const el = ref<HTMLDialogElement>()
let trigger: HTMLElement | null = null

// Native <dialog> gives the focus trap and Escape handling; we add focus return.
watch(open, (v) => {
  if (!el.value) return
  if (v && !el.value.open) {
    trigger = document.activeElement as HTMLElement | null
    el.value.showModal()
  }
  else if (!v && el.value.open) {
    el.value.close()
  }
}, { flush: 'post' })
function onClose() {
  open.value = false
  trigger?.focus()
}
</script>

<template>
  <dialog
    ref="el"
    class="m-auto w-[calc(100%-2rem)] rounded-xl border border-zinc-200 bg-white p-0 text-zinc-900 shadow-xl backdrop:bg-black/40 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
    :class="wide ? 'max-w-3xl' : 'max-w-lg'"
    :aria-label="title"
    @close="onClose"
    @mousedown.self="open = false"
  >
    <div class="flex items-center justify-between border-b border-zinc-200 py-2 pr-2 pl-5 dark:border-zinc-800">
      <h2 class="font-semibold">{{ title }}</h2>
      <button type="button" class="btn px-3 text-muted hover:text-zinc-900 dark:hover:text-white" aria-label="Close dialog" @click="open = false">
        <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
    <div class="max-h-[80vh] overflow-y-auto p-5"><slot v-if="open" /></div>
  </dialog>
</template>
