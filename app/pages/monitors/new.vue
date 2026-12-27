<script setup lang="ts">
useHead({ title: 'New monitor' })
</script>

<template>
  <div class="mx-auto max-w-3xl space-y-6">
    <div>
      <NuxtLink to="/" class="text-sm text-muted hover:underline">← Dashboard</NuxtLink>
      <h1 class="mt-1 text-2xl font-semibold">New monitor</h1>
    </div>
    <MonitorForm @saved="id => navigateTo(`/monitors/${id}`)" />
  </div>
</template>
