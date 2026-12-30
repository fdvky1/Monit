import type { Monitor } from '#shared/utils/status'

export interface CheckResult {
  ok: boolean
  latency: number | null
  message: string
}

const MAX_BODY_BYTES = 1_000_000

/** "200-299,301,404" -> matcher */
export function statusMatches(spec: string, code: number) {
  return spec.split(',').map(s => s.trim()).filter(Boolean).some((part) => {
    const [a, b] = part.split('-').map(n => Number.parseInt(n, 10))
    if (Number.isNaN(a)) return false
    return b === undefined || Number.isNaN(b) ? code === a : code >= a! && code <= b
  })
}

function parseHeaders(raw: string | null): Record<string, string> {
  if (!raw?.trim()) return {}
  try {
    const parsed = JSON.parse(raw)
    return typeof parsed === 'object' && parsed ? Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, String(v)])) : {}
  }
  catch {
    return {}
  }
}

async function readText(res: Response) {
  const reader = res.body?.getReader()
  if (!reader) return ''
  const chunks: Uint8Array[] = []
  let size = 0
  while (size < MAX_BODY_BYTES) {
    const { done, value } = await reader.read()
    if (done) break
    chunks.push(value)
    size += value.byteLength
  }
  await reader.cancel().catch(() => {})
  return new TextDecoder().decode(concat(chunks))
}

function concat(chunks: Uint8Array[]) {
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.byteLength, 0))
  let offset = 0
  for (const c of chunks) {
    out.set(c, offset)
    offset += c.byteLength
  }
  return out
}

function errorMessage(e: any, timeout: number) {
  if (e?.name === 'TimeoutError' || e?.name === 'AbortError') return `Timeout after ${timeout} ms`
  return e?.message || String(e)
}

async function checkHttp(m: Monitor): Promise<CheckResult> {
  const start = Date.now()
  try {
    const method = m.method || 'GET'
    const res = await fetch(m.url!, {
      method,
      headers: { 'user-agent': 'Monit-Uptime/1.0', ...parseHeaders(m.headers) },
      body: ['GET', 'HEAD'].includes(method) ? undefined : (m.body || undefined),
      redirect: m.follow_redirects ? 'follow' : 'manual',
      signal: AbortSignal.timeout(m.timeout_ms),
      cache: 'no-store',
    })
    const latency = Date.now() - start
    if (!statusMatches(m.expected_status, res.status)) {
      await res.body?.cancel()
      return { ok: false, latency, message: `HTTP ${res.status} ${res.statusText}`.trim() }
    }
    if (m.type === 'keyword' && m.keyword) {
      const text = await readText(res)
      const found = text.includes(m.keyword)
      const ok = m.keyword_invert ? !found : found
      return { ok, latency, message: ok ? `HTTP ${res.status}, keyword check passed` : `Keyword "${m.keyword}" ${found ? 'found' : 'not found'}` }
    }
    await res.body?.cancel()
    return { ok: true, latency, message: `HTTP ${res.status}` }
  }
  catch (e) {
    return { ok: false, latency: null, message: errorMessage(e, m.timeout_ms) }
  }
}

async function checkTcp(m: Monitor): Promise<CheckResult> {
  const start = Date.now()
  let connect: (addr: { hostname: string, port: number }) => { opened: Promise<unknown>, close: () => Promise<void> }
  try {
    // @ts-ignore built-in Workers module, absent from Node typings
    ({ connect } = await import('cloudflare:sockets'))
  }
  catch {
    return { ok: false, latency: null, message: 'TCP checks only run on Cloudflare Workers' }
  }
  const socket = connect({ hostname: m.hostname!, port: m.port! })
  try {
    await Promise.race([
      socket.opened,
      new Promise((_, reject) => setTimeout(() => reject(Object.assign(new Error(), { name: 'TimeoutError' })), m.timeout_ms)),
    ])
    return { ok: true, latency: Date.now() - start, message: `Connected to ${m.hostname}:${m.port}` }
  }
  catch (e) {
    return { ok: false, latency: null, message: errorMessage(e, m.timeout_ms) }
  }
  finally {
    socket.close().catch(() => {})
  }
}

const DNS_RCODES: Record<number, string> = { 1: 'FORMERR', 2: 'SERVFAIL', 3: 'NXDOMAIN', 4: 'NOTIMP', 5: 'REFUSED' }

async function checkDns(m: Monitor): Promise<CheckResult> {
  const start = Date.now()
  try {
    const url = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(m.hostname!)}&type=${encodeURIComponent(m.dns_record_type)}`
    const res = await fetch(url, { headers: { accept: 'application/dns-json' }, signal: AbortSignal.timeout(m.timeout_ms) })
    const latency = Date.now() - start
    const data = (await res.json()) as { Status: number, Answer?: { data: string }[] }
    if (data.Status !== 0) return { ok: false, latency, message: `DNS ${DNS_RCODES[data.Status] ?? `error ${data.Status}`}` }
    const answers = (data.Answer ?? []).map(a => a.data)
    if (!answers.length) return { ok: false, latency, message: `No ${m.dns_record_type} records` }
    if (m.keyword && !answers.some(a => a.includes(m.keyword!))) return { ok: false, latency, message: `Expected "${m.keyword}", got ${answers.join(', ')}` }
    return { ok: true, latency, message: answers.join(', ').slice(0, 500) }
  }
  catch (e) {
    return { ok: false, latency: null, message: errorMessage(e, m.timeout_ms) }
  }
}

async function checkOnce(m: Monitor): Promise<CheckResult> {
  const result = await checkType(m)
  return m.upside_down ? { ...result, ok: !result.ok, message: `[inverted] ${result.message}` } : result
}

async function checkType(m: Monitor): Promise<CheckResult> {
  switch (m.type) {
    case 'http':
    case 'keyword': return checkHttp(m)
    case 'tcp': return checkTcp(m)
    case 'dns': return checkDns(m)
    default: return { ok: false, latency: null, message: `Unsupported type ${m.type}` }
  }
}

/** Runs the check; a failure is retried once, immediately, if `canRetry` allows it. */
export async function runCheck(m: Monitor, canRetry = () => true): Promise<CheckResult> {
  const result = await checkOnce(m)
  return result.ok || !canRetry() ? result : checkOnce(m)
}
