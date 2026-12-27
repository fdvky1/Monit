export default defineEventHandler(async (event) => {
  const key = getRouterParam(event, 'key') ?? ''
  if (!/^uploads\/[\w-]+\.\w+$/.test(key)) throw createError({ statusCode: 404 })
  const obj = await useBucket(event).get(key)
  if (!obj) throw createError({ statusCode: 404 })
  setHeaders(event, {
    'content-type': obj.httpMetadata?.contentType ?? 'application/octet-stream',
    'cache-control': 'public, max-age=31536000, immutable', // keys are random and never reused
    'etag': obj.httpEtag,
    // SVGs can carry scripts; this blocks them when the file is opened directly
    'content-security-policy': `default-src 'none'; style-src 'unsafe-inline'; img-src data:`,
    'x-content-type-options': 'nosniff',
  })
  return obj.body
})
