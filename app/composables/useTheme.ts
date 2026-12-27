export function useTheme() {
  const dark = useState('dark', () => false)
  onMounted(() => (dark.value = document.documentElement.classList.contains('dark')))
  function toggle() {
    dark.value = !dark.value
    document.documentElement.classList.toggle('dark', dark.value)
    localStorage.setItem('theme', dark.value ? 'dark' : 'light')
  }
  return { dark, toggle }
}
