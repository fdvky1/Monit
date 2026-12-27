interface Toast { id: number, kind: 'success' | 'error', text: string }

export function useToast() {
  const toasts = useState<Toast[]>('toasts', () => [])
  function push(kind: Toast['kind'], text: string) {
    const id = Date.now() + Math.random()
    toasts.value.push({ id, kind, text })
    setTimeout(() => (toasts.value = toasts.value.filter(t => t.id !== id)), 4500)
  }
  return {
    toasts,
    success: (t: string) => push('success', t),
    error: (e: unknown) => push('error', typeof e === 'string' ? e : apiError(e)),
  }
}
