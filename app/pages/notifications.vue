<script setup lang="ts">
useHead({ title: 'Notifications' })
const toast = useToast()
const { data: list, refresh, error } = await useFetch('/api/notifications', { default: () => [] as any[] })

const FIELDS: Record<string, { key: string, label: string, type?: string, placeholder?: string, optional?: boolean }[]> = {
  webhook: [{ key: 'url', label: 'URL', placeholder: 'https://example.com/hooks/monit' }, { key: 'secret', label: 'Bearer token', type: 'password', optional: true }],
  discord: [{ key: 'webhookUrl', label: 'Webhook URL', placeholder: 'https://discord.com/api/webhooks/…' }, { key: 'username', label: 'Bot name', optional: true }],
  slack: [{ key: 'webhookUrl', label: 'Incoming webhook URL', placeholder: 'https://hooks.slack.com/services/…' }],
  telegram: [{ key: 'botToken', label: 'Bot token', type: 'password' }, { key: 'chatId', label: 'Chat ID' }],
  ntfy: [{ key: 'server', label: 'Server', placeholder: 'https://ntfy.sh', optional: true }, { key: 'topic', label: 'Topic' }, { key: 'token', label: 'Access token', type: 'password', optional: true }],
}

const open = ref(false)
const editing = ref<number | null>(null)
const form = reactive({ name: '', type: 'discord', config: {} as Record<string, string>, is_default: false, active: true })
const busy = ref('')

function edit(n?: any) {
  editing.value = n?.id ?? null
  Object.assign(form, n ? { name: n.name, type: n.type, config: { ...n.config }, is_default: !!n.is_default, active: !!n.active } : { name: '', type: 'discord', config: {}, is_default: false, active: true })
  open.value = true
}
async function save() {
  busy.value = 'save'
  try {
    if (editing.value) await $fetch(`/api/notifications/${editing.value}`, { method: 'PUT', body: form })
    else await $fetch('/api/notifications', { method: 'POST', body: form })
    toast.success('Saved')
    open.value = false
    await refresh()
  }
  catch (e) {
    toast.error(e)
  }
  finally {
    busy.value = ''
  }
}
async function test() {
  busy.value = 'test'
  try {
    await $fetch('/api/notifications/test', { method: 'POST', body: form })
    toast.success('Test message sent')
  }
  catch (e) {
    toast.error(e)
  }
  finally {
    busy.value = ''
  }
}
async function remove(n: any) {
  if (!confirm(`Delete "${n.name}"? Monitors using it will stop sending there.`)) return
  await $fetch(`/api/notifications/${n.id}`, { method: 'DELETE' }).catch(toast.error)
  await refresh()
}
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <div>
        <h1 class="text-2xl font-semibold">Notifications</h1>
        <p class="text-sm text-muted">Alerts fire when a monitor goes down and when it recovers.</p>
      </div>
      <button type="button" class="btn-primary" @click="edit()">Add channel</button>
    </div>

    <FetchError v-if="error" :error="error" what="notification channels" @retry="refresh" />
    <div v-else class="card divide-y divide-zinc-200 dark:divide-zinc-800">
      <p v-if="!list.length" class="p-6 text-center text-sm text-muted">No channels yet. Discord, Slack, Telegram, ntfy and generic webhooks are supported.</p>
      <div v-for="n in list" :key="n.id" class="flex items-center justify-between gap-3 px-4 py-3">
        <div>
          <div class="font-medium">{{ n.name }} <span v-if="n.is_default" class="ml-1 rounded bg-zinc-100 px-1.5 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">default for new monitors</span><span v-if="!n.active" class="ml-1 text-xs text-muted">(disabled)</span></div>
          <div class="text-xs text-muted capitalize">{{ n.type }}</div>
        </div>
        <div class="flex gap-2">
          <button type="button" class="btn-ghost" @click="edit(n)">Edit</button>
          <button type="button" class="btn-ghost text-down" @click="remove(n)">Delete</button>
        </div>
      </div>
    </div>

    <Modal v-model="open" :title="editing ? 'Edit channel' : 'New channel'">
      <form class="space-y-4" @submit.prevent="save">
        <div class="grid gap-4 sm:grid-cols-2">
          <div>
            <label class="label" for="nname">Name</label>
            <input id="nname" v-model="form.name" class="input" required>
          </div>
          <div>
            <label class="label" for="ntype">Type</label>
            <select id="ntype" v-model="form.type" class="input">
              <option v-for="t in NOTIFICATION_TYPES" :key="t" :value="t" class="capitalize">{{ t }}</option>
            </select>
          </div>
        </div>
        <div v-for="f in FIELDS[form.type]" :key="f.key">
          <label class="label" :for="`f-${f.key}`">{{ f.label }} <span v-if="f.optional" class="font-normal text-muted">(optional)</span></label>
          <input :id="`f-${f.key}`" v-model="form.config[f.key]" :type="f.type ?? 'text'" class="input" :placeholder="f.placeholder" :required="!f.optional" autocomplete="off">
        </div>
        <p v-if="form.type === 'webhook'" class="hint">Receives a JSON POST: <code>{ monitor, status, message, latency, time, text }</code>.</p>
        <label class="flex min-h-11 items-center gap-2 text-sm sm:min-h-8"><input v-model="form.is_default" type="checkbox"> Enable for new monitors by default</label>
        <label class="flex min-h-11 items-center gap-2 text-sm sm:min-h-8"><input v-model="form.active" type="checkbox"> Active</label>
        <div class="flex justify-between">
          <button type="button" class="btn-ghost" :disabled="!!busy" @click="test">{{ busy === 'test' ? 'Sending…' : 'Send test' }}</button>
          <button class="btn-primary" :disabled="!!busy">Save</button>
        </div>
      </form>
    </Modal>
  </div>
</template>
