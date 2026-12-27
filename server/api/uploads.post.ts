export default defineEventHandler(async (event) => {
  const bucket = useBucket(event)
  const form = await readMultipartFormData(event)
  const file = form?.find(f => f.name === 'file')
  if (!file?.data?.length) bad('No file uploaded')
  if (file.data.length > MAX_UPLOAD_BYTES) bad('File is larger than 2 MB')
  const ext = IMAGE_TYPES[file.type ?? '']
  if (!ext) bad('Only PNG, JPEG, WebP, GIF, SVG and ICO images are allowed')
  const key = `uploads/${crypto.randomUUID()}.${ext}`
  await bucket.put(key, file.data, { httpMetadata: { contentType: file.type! } })
  return { key, url: `/api/assets/${key}` }
})
