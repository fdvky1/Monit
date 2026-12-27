<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: 'Sign in' })
const route = useRoute()
const { fetch: refreshSession } = useUserSession()
const form = reactive({ username: '', password: '' })
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    const res = await $fetch('/api/auth/login', { method: 'POST', body: form })
    await refreshSession()
    useState('initialized').value = res.initialized
    const next = String(route.query.next || '/')
    await navigateTo(res.initialized ? (next.startsWith('/') && !next.startsWith('//') ? next : '/') : '/setup')
  }
  catch (e) {
    error.value = apiError(e)
  }
  finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="flex min-h-screen items-center justify-center bg-zinc-50 px-4 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
    <form class="card w-full max-w-sm space-y-4 p-6" @submit.prevent="submit">
      <div>
        <h1 class="text-xl font-semibold">Sign in</h1>
        <p class="text-sm text-muted">Use the admin credentials set in your Worker secrets.</p>
      </div>
      <div>
        <label class="label" for="u">Username</label>
        <input id="u" v-model="form.username" class="input" autocomplete="username" required autofocus>
      </div>
      <div>
        <label class="label" for="p">Password</label>
        <input id="p" v-model="form.password" type="password" class="input" autocomplete="current-password" required>
      </div>
      <p v-if="error" class="text-sm text-down" role="alert">{{ error }}</p>
      <button class="btn-primary w-full" :disabled="loading">{{ loading ? 'Signing in…' : 'Sign in' }}</button>
    </form>
  </main>
</template>
