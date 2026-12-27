<script setup lang="ts">
import type { Monitor } from '#shared/utils/status'
const route = useRoute()
const { data, error } = await useFetch<{ monitor: Monitor }>(`/api/monitors/${route.params.id}`)
if (error.value) throw createError({ statusCode: 404, statusMessage: 'Monitor not found', fatal: true })
useHead({ title: `Edit ${data.value?.monitor.name}` })
</script>

<template>
  <div v-if="data" class="mx-auto max-w-3xl space-y-6">
    <div>
      <NuxtLink :to="`/monitors/${data.monitor.id}`" class="text-sm text-muted hover:underline">← {{ data.monitor.name }}</NuxtLink>
      <h1 class="mt-1 text-2xl font-semibold">Edit monitor</h1>
    </div>
    <MonitorForm :monitor="data.monitor" @saved="id => navigateTo(`/monitors/${id}`)" />
  </div>
</template>
