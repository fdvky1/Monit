import type { H3Event } from 'h3'
import type { D1Database, R2Bucket } from '@cloudflare/workers-types'

export interface AppEnv {
  DB: D1Database
  BUCKET?: R2Bucket
}

// Request handlers get bindings from the event; the cron handler sets globalThis.__env__.
export function useEnv(event?: H3Event): AppEnv {
  const env = (event?.context.cloudflare?.env ?? (globalThis as any).__env__) as AppEnv | undefined
  if (!env?.DB) throw createError({ statusCode: 500, message: 'D1 binding "DB" is not configured' })
  return env
}

export const useDB = (event?: H3Event) => useEnv(event).DB

export function useBucket(event?: H3Event) {
  const bucket = useEnv(event).BUCKET
  if (!bucket) throw createError({ statusCode: 501, message: 'R2 binding "BUCKET" is not configured' })
  return bucket
}
