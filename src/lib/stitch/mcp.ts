/**
 * Backend-only transport for the official Google Stitch MCP server.
 *
 * Talks MCP "Streamable HTTP" (JSON-RPC 2.0 over POST) to
 * https://stitch.googleapis.com/mcp, the same endpoint the official
 * @google/stitch-sdk uses. Like the SDK's MCP client it performs the
 * `initialize` handshake and reuses the `Mcp-Session-Id` the server returns;
 * if the server does not issue a session it falls back to plain calls.
 *
 * The API key is read by the caller from the server environment
 * (STITCH_API_KEY) and is only ever placed in the X-Goog-Api-Key header.
 * It is never logged, echoed in errors, or returned to the browser.
 */
import type { StitchDesignTheme, StitchOutputExtras, StitchScreen, StitchScreenBundle } from './types'

export const STITCH_MCP_URL = 'https://stitch.googleapis.com/mcp'
const PROTOCOL_VERSION = '2025-06-18'

export class StitchError extends Error {
  readonly status?: number
  readonly retryable: boolean
  readonly code?: string

  constructor(message: string, status?: number, retryable = false, code?: string) {
    super(message)
    this.name = 'StitchError'
    this.status = status
    this.retryable = retryable
    this.code = code
  }
}

/** Removes anything that looks like a Google API key from text we pass on. */
export function redactSecrets(text: string, apiKey?: string): string {
  let out = text
  if (apiKey && apiKey.length > 6) out = out.split(apiKey).join('[redacted]')
  return out.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[redacted]')
}

export function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

export function extractId(resourceName: string | undefined, prefix: string): string {
  if (!resourceName) return ''
  return resourceName.startsWith(prefix) ? resourceName.slice(prefix.length) : resourceName.split('/').pop() || resourceName
}

export const cleanProjectId = (v: unknown) => String(v ?? '').trim().replace(/^projects\//, '')
export const cleanScreenId = (v: unknown) => String(v ?? '').trim().replace(/^projects\/[^/]+\/screens\//, '').replace(/^screens\//, '')
export const cleanAssetId = (v: unknown) => String(v ?? '').trim().replace(/^assets\//, '')

export async function computeContentHash(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  if (typeof globalThis.crypto?.subtle?.digest === 'function') {
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes)
    return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  let h = 2166136261
  for (let i = 0; i < bytes.length; i++) {
    h ^= bytes[i]
    h = Math.imul(h, 16777619)
  }
  return `fnv-${(h >>> 0).toString(16)}`
}

// ---------------------------------------------------------------------------
// JSON-RPC over Streamable HTTP
// ---------------------------------------------------------------------------

interface RpcResponse {
  id?: number | string
  result?: Record<string, unknown>
  error?: { code?: number; message?: string }
}

/** Parses a JSON or SSE body and returns the JSON-RPC message answering `id`. */
export function parseRpcBody(raw: string, contentType: string, id: number): RpcResponse {
  if (contentType.includes('text/event-stream') || /^(event|data|id):/m.test(raw.slice(0, 200))) {
    let match: RpcResponse | null = null
    let last: RpcResponse | null = null
    let dataLines: string[] = []
    const flush = () => {
      if (!dataLines.length) return
      const payload = dataLines.join('\n').trim()
      dataLines = []
      if (!payload || payload === '[DONE]') return
      try {
        const msg = JSON.parse(payload) as RpcResponse
        if (msg && (msg.result !== undefined || msg.error !== undefined)) {
          last = msg
          if (msg.id === id) match = msg
        }
      } catch {
        // keep-alive or partial frame
      }
    }
    for (const line of raw.split(/\r?\n/)) {
      if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''))
      else if (line.trim() === '') flush()
    }
    flush()
    const found = match ?? last
    if (found) return found
    throw new StitchError('Stitch returned an event stream without a result', 502, true)
  }
  const parsed = JSON.parse(raw) as RpcResponse | RpcResponse[]
  if (Array.isArray(parsed)) return parsed.find((m) => m.id === id) ?? parsed[parsed.length - 1]
  return parsed
}

interface Session {
  id?: string
  expires: number
}
const sessions = new Map<string, Session>()
let rpcCounter = 1

function sessionKey(apiKey: string, endpoint: string): string {
  // FNV hash so the key itself is not used as a map key in memory dumps/logs
  let h = 2166136261
  const s = `${endpoint}|${apiKey}`
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return (h >>> 0).toString(16)
}

export interface TransportOptions {
  endpoint?: string
  signal?: AbortSignal
  fetchImpl?: typeof fetch
}

async function postRpc(
  apiKey: string,
  body: Record<string, unknown>,
  opts: TransportOptions & { sessionId?: string },
): Promise<{ res: Response; raw: string }> {
  const f = opts.fetchImpl ?? fetch
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
    'X-Goog-Api-Key': apiKey.trim(),
    'MCP-Protocol-Version': PROTOCOL_VERSION,
  }
  if (opts.sessionId) headers['Mcp-Session-Id'] = opts.sessionId
  let res: Response
  try {
    res = await f(opts.endpoint ?? STITCH_MCP_URL, { method: 'POST', headers, body: JSON.stringify(body), signal: opts.signal })
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err
    throw new StitchError(`Could not reach Stitch: ${redactSecrets(err instanceof Error ? err.message : String(err), apiKey)}`, 503, true, 'NETWORK_ERROR')
  }
  const raw = await res.text()
  return { res, raw }
}

function httpError(status: number, raw: string, what: string, apiKey: string): StitchError {
  let detail = ''
  try {
    const parsed = JSON.parse(raw) as { error?: { message?: string } | string; message?: string }
    detail = (typeof parsed.error === 'object' ? parsed.error?.message : parsed.error) || parsed.message || ''
  } catch {
    detail = raw.slice(0, 240)
  }
  const code = status === 401 ? 'AUTH_FAILED' : status === 403 ? 'PERMISSION_DENIED' : status === 404 ? 'NOT_FOUND' : status === 429 ? 'RATE_LIMITED' : undefined
  const retryable = status === 429 || status >= 500
  return new StitchError(`Stitch ${what} returned ${status}${detail ? `: ${redactSecrets(detail, apiKey)}` : ''}`, status, retryable, code)
}

async function ensureSession(apiKey: string, opts: TransportOptions): Promise<Session> {
  const key = sessionKey(apiKey, opts.endpoint ?? STITCH_MCP_URL)
  const cached = sessions.get(key)
  if (cached && cached.expires > Date.now()) return cached

  const id = rpcCounter++
  const { res, raw } = await postRpc(
    apiKey,
    { jsonrpc: '2.0', id, method: 'initialize', params: { protocolVersion: PROTOCOL_VERSION, capabilities: {}, clientInfo: { name: 'protoforge', version: '2.0.0' } } },
    opts,
  )
  if (res.status === 401 || res.status === 403) throw httpError(res.status, raw, 'initialize', apiKey)
  // Some servers are stateless and do not implement initialize; carry on without a session.
  const session: Session = { id: res.ok ? res.headers.get('mcp-session-id') ?? undefined : undefined, expires: Date.now() + 20 * 60_000 }
  if (res.ok && session.id) {
    await postRpc(apiKey, { jsonrpc: '2.0', method: 'notifications/initialized' }, { ...opts, sessionId: session.id }).catch(() => undefined)
  }
  sessions.set(key, session)
  return session
}

export function resetStitchSessions() {
  sessions.clear()
}

function unwrapToolResult(rpc: RpcResponse, toolName: string, apiKey: string): Record<string, unknown> {
  if (rpc.error) {
    const msg = redactSecrets(rpc.error.message || `Stitch RPC error on ${toolName}`, apiKey)
    const retryable = /rate|quota|busy|unavailable|timeout|deadline/i.test(msg)
    throw new StitchError(`Stitch ${toolName}: ${msg}`, undefined, retryable, /rate|quota/i.test(msg) ? 'RATE_LIMITED' : undefined)
  }
  const result = (rpc.result ?? {}) as Record<string, unknown>
  if (result.isError) {
    const content = Array.isArray(result.content) ? result.content : []
    const text = redactSecrets(content.map((c) => (c && typeof c === 'object' ? String((c as { text?: string }).text ?? '') : '')).join(' ').trim(), apiKey)
    const lower = text.toLowerCase()
    const code = /rate limit|429|quota|resource_exhausted/.test(lower)
      ? 'RATE_LIMITED'
      : /not found|404/.test(lower)
        ? 'NOT_FOUND'
        : /permission|403/.test(lower)
          ? 'PERMISSION_DENIED'
          : /unauthori[sz]ed|unauthenticated|401|invalid authentication|api key/.test(lower)
            ? 'AUTH_FAILED'
            : undefined
    throw new StitchError(`Stitch ${toolName} failed${text ? `: ${text}` : ''}`, undefined, code === 'RATE_LIMITED' || /timeout|deadline|busy|unavailable/.test(lower), code)
  }
  if (result.structuredContent && typeof result.structuredContent === 'object') return result.structuredContent as Record<string, unknown>
  const content = Array.isArray(result.content) ? result.content : []
  for (const item of content) {
    const text = item && typeof item === 'object' ? (item as { text?: unknown }).text : undefined
    if (typeof text !== 'string') continue
    const t = text.trim()
    if (t.startsWith('{') || t.startsWith('[')) {
      try {
        const parsed = JSON.parse(t)
        return Array.isArray(parsed) ? { items: parsed } : (parsed as Record<string, unknown>)
      } catch {
        return { text: t }
      }
    }
    return { text: t }
  }
  return result
}

/**
 * Calls one official Stitch MCP tool. Retries once with a fresh session if
 * the server rejected the session id; never retries generation itself
 * (the Stitch tool instructions say not to).
 */
export async function callStitchTool<T = Record<string, unknown>>(
  apiKey: string,
  toolName: string,
  args: Record<string, unknown> = {},
  opts: TransportOptions = {},
): Promise<T> {
  if (!apiKey || !apiKey.trim()) throw new StitchError('STITCH_API_KEY is not configured on the server.', 503, false, 'MISSING_KEY')
  for (let attempt = 0; attempt < 2; attempt++) {
    const session = await ensureSession(apiKey, opts)
    const id = rpcCounter++
    const { res, raw } = await postRpc(apiKey, { jsonrpc: '2.0', id, method: 'tools/call', params: { name: toolName, arguments: args } }, { ...opts, sessionId: session.id })
    if ((res.status === 404 || res.status === 400) && session.id && attempt === 0 && /session/i.test(raw)) {
      sessions.delete(sessionKey(apiKey, opts.endpoint ?? STITCH_MCP_URL))
      continue
    }
    if (!res.ok) throw httpError(res.status, raw, toolName, apiKey)
    let rpc: RpcResponse
    try {
      rpc = parseRpcBody(raw, res.headers.get('content-type') || '', id)
    } catch (err) {
      if (err instanceof StitchError) throw err
      throw new StitchError(`Stitch ${toolName} returned an unreadable response`, 502, true)
    }
    return unwrapToolResult(rpc, toolName, apiKey) as T
  }
  throw new StitchError(`Stitch ${toolName}: session could not be established`, 502, true)
}

/**
 * Direct REST POST to the Stitch API, for endpoints the official SDK uses
 * that have no MCP tool (screens:batchCreate, used to upload an image or
 * HTML file as a new screen). Same auth header as the MCP calls.
 */
export async function stitchRestPost<T = Record<string, unknown>>(apiKey: string, path: string, body: unknown, opts: TransportOptions = {}): Promise<T> {
  const base = (opts.endpoint ?? STITCH_MCP_URL).replace(/\/mcp$/, '').replace(/\/$/, '')
  const f = opts.fetchImpl ?? fetch
  let res: Response
  try {
    res = await f(`${base}/v1/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Goog-Api-Key': apiKey.trim() },
      body: JSON.stringify(body),
      signal: opts.signal,
    })
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err
    throw new StitchError(`Could not reach Stitch: ${redactSecrets(err instanceof Error ? err.message : String(err), apiKey)}`, 503, true, 'NETWORK_ERROR')
  }
  const raw = await res.text()
  if (!res.ok) throw httpError(res.status, raw, path.split('/').pop() || 'request', apiKey)
  return (raw ? JSON.parse(raw) : {}) as T
}

// ---------------------------------------------------------------------------
// Response helpers
// ---------------------------------------------------------------------------

function components(payload: Record<string, unknown>): Record<string, unknown>[] {
  const list = payload.outputComponents ?? payload.output_components
  return Array.isArray(list) ? (list.filter((c) => c && typeof c === 'object') as Record<string, unknown>[]) : []
}

/** Screens from a generate/edit/variants response (outputComponents[].design.screens). */
export function extractScreensFromResponse(payload: Record<string, unknown>): StitchScreen[] {
  const found: StitchScreen[] = []
  const seen = new Set<string>()
  const push = (s: unknown) => {
    if (!s || typeof s !== 'object') return
    const obj = s as Record<string, unknown>
    const name = typeof obj.name === 'string' ? obj.name : ''
    if (!name.includes('/screens/') || seen.has(name)) return
    seen.add(name)
    found.push(obj as unknown as StitchScreen)
  }
  if (Array.isArray(payload.screens)) payload.screens.forEach(push)
  if (payload.screen) push(payload.screen)
  for (const c of components(payload)) {
    const design = c.design as { screens?: unknown[] } | undefined
    if (design && Array.isArray(design.screens)) design.screens.forEach(push)
    if (Array.isArray(c.screens)) c.screens.forEach(push)
  }
  push(payload)
  return found
}

/** Text, suggestions and design-system asset that came back with a generation. */
export function extractOutputExtras(payload: Record<string, unknown>): StitchOutputExtras {
  const extras: StitchOutputExtras = { text: [], suggestions: [] }
  for (const c of components(payload)) {
    if (typeof c.text === 'string' && c.text.trim()) extras.text.push(c.text.trim())
    if (typeof c.suggestion === 'string' && c.suggestion.trim()) extras.suggestions.push(c.suggestion.trim())
    const ds = c.designSystem as { name?: string } | undefined
    if (ds?.name && /^assets\//.test(ds.name)) extras.designSystemAsset = ds.name
    const design = c.design as { screens?: { screenMetadata?: { suggestions?: { prompt?: string; label?: string }[] } }[] } | undefined
    for (const s of design?.screens ?? []) {
      for (const sug of s.screenMetadata?.suggestions ?? []) {
        const p = (sug.prompt || sug.label || '').trim()
        if (p && !extras.suggestions.includes(p)) extras.suggestions.push(p)
      }
    }
  }
  extras.suggestions = extras.suggestions.slice(0, 6)
  return extras
}

export function screenHtmlRef(screen: StitchScreen): string | undefined {
  const s = screen as StitchScreen & { html_code?: { name?: string } }
  return s.htmlCode?.name || s.html_code?.name
}

export function screenIsReady(screen: StitchScreen): boolean {
  const status = screen.screenMetadata?.status
  if (status === 'IN_PROGRESS') return false
  return !!screenHtmlRef(screen)
}

export async function downloadStitchScreenBundle(
  apiKey: string,
  projectId: string,
  screen: StitchScreen,
  designTheme: StitchDesignTheme | undefined,
  opts: TransportOptions & { includeScreenshot?: boolean } = {},
): Promise<StitchScreenBundle> {
  const htmlFileName = screenHtmlRef(screen)
  const screenshotFileName = screen.screenshot?.name
  if (!htmlFileName) throw new StitchError('This Stitch screen has no HTML file yet (it may still be generating, or it is an image screen).', 409, true, 'NO_HTML')

  const [htmlRes, imgRes] = await Promise.all([
    callStitchTool<{ html?: string }>(apiKey, 'download_file', { name: htmlFileName }, opts),
    screenshotFileName && opts.includeScreenshot !== false
      ? callStitchTool<{ image?: string; image_metadata?: { mime_type?: string }; imageMetadata?: { mimeType?: string } }>(apiKey, 'download_file', { name: screenshotFileName }, opts).catch(() => null)
      : Promise.resolve(null),
  ])
  const html = typeof htmlRes.html === 'string' ? htmlRes.html : ''
  if (!html.trim()) throw new StitchError('Stitch returned empty HTML for this screen.', 502, true)

  let screenshotDataUrl: string | undefined
  if (imgRes && typeof imgRes.image === 'string' && imgRes.image.length > 0) {
    const mime = imgRes.image_metadata?.mime_type || imgRes.imageMetadata?.mimeType || 'image/png'
    screenshotDataUrl = imgRes.image.startsWith('data:') ? imgRes.image : `data:${mime};base64,${imgRes.image}`
  }
  return {
    projectId,
    screenId: extractId(screen.name, `projects/${projectId}/screens/`),
    screenName: screen.name,
    title: screen.title,
    deviceType: screen.deviceType,
    html,
    htmlHash: await computeContentHash(html),
    screenshotDataUrl,
    htmlFileName,
    screenshotFileName,
    designTheme,
  }
}
