export default defineEventHandler(async (event) => {
  const data = parseStatusPage(await readBody(event))
  const now = Date.now()
  const { sql, values } = sqlInsert('status_pages', { ...data, created_at: now, updated_at: now })
  try {
    const res = await useDB(event).prepare(`${sql} RETURNING id`).bind(...values).first<{ id: number }>()
    return { id: res!.id }
  }
  catch (e: any) {
    if (String(e?.message).includes('UNIQUE')) bad(`Slug "${data.slug}" is already taken`)
    throw e
  }
})
