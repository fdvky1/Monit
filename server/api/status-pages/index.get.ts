export default defineEventHandler(async (event) => {
  const { results } = await useDB(event).prepare('SELECT * FROM status_pages ORDER BY title COLLATE NOCASE').all<any>()
  return results.map(p => ({ ...p, config: JSON.parse(p.config) }))
})
