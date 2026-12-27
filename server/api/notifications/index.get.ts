export default defineEventHandler(async (event) => {
  const { results } = await useDB(event).prepare('SELECT * FROM notifications ORDER BY name COLLATE NOCASE').all<any>()
  return results.map(n => ({ ...n, config: JSON.parse(n.config || '{}') }))
})
