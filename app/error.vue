<script setup lang="ts">
import type { NuxtError } from '#app'
const props = defineProps<{ error: NuxtError }>()
useHead({ title: `${props.error.statusCode}` })
</script>

<template>
  <main class="flex min-h-screen flex-col items-center justify-center gap-3 bg-zinc-50 px-4 text-center text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
    <h1 class="text-5xl font-semibold tabular-nums">{{ error.statusCode }}</h1>
    <p class="text-muted">{{ error.statusCode === 404 ? "This page doesn't exist." : error.statusMessage || 'Something went wrong.' }}</p>
    <button type="button" class="btn-ghost" @click="clearError({ redirect: '/' })">Back to dashboard</button>
  </main>
</template>
