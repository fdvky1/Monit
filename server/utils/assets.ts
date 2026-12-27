import type { H3Event } from 'h3'

export const IMAGE_TYPES: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/svg+xml': 'svg',
  'image/x-icon': 'ico',
  'image/vnd.microsoft.icon': 'ico',
}
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024

export async function deleteAsset(event: H3Event, key: string) {
  const bucket = useEnv(event).BUCKET
  await bucket?.delete(key).catch(() => {})
}
