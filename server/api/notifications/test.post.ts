// Sends a test message using the submitted (possibly unsaved) settings.
export default defineEventHandler(async (event) => {
  const data = parseNotification(await readBody(event))
  try {
    await sendNotification(data as any, { monitor: { id: 0, name: data.name, url: null }, status: 'test', message: 'It works.', latency: null, time: Date.now() })
    return { ok: true }
  }
  catch (e: any) {
    throw createError({ statusCode: 502, message: `Delivery failed: ${e?.message ?? e}` })
  }
})
