import { ANNOUNCEMENT_STATES } from '#shared/utils/status'

// Posts a timeline update and moves the announcement to that state.
export default defineEventHandler(async (event) => {
  const id = routeId(event)
  const { state, message } = await readBody<{ state: string, message: string }>(event)
  if (!(ANNOUNCEMENT_STATES as readonly string[]).includes(state)) bad('Invalid state')
  const text = typeof message === 'string' ? message.trim().slice(0, 10_000) : ''
  if (!text) bad('Message is required')
  const db = useDB(event)
  const now = Date.now()
  await db.batch([
    db.prepare('INSERT INTO announcement_updates (announcement_id, state, message, created_at) VALUES (?, ?, ?, ?)').bind(id, state, text, now),
    db.prepare(`UPDATE announcements SET state = ?1, updated_at = ?2, ends_at = CASE WHEN ?1 = 'resolved' AND (ends_at IS NULL OR ends_at > ?2) THEN ?2 ELSE ends_at END WHERE id = ?3`)
      .bind(state, now, id),
  ])
  return { ok: true }
})
