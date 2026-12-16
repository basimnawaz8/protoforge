/**
 * Shared Gemini API access for ProtoForge.
 *
 * Model: `gemini-2.0-flash` was retired by Google on 2026-06-01, so every call
 * that used it failed and the app silently fell back to the offline
 * synthesizer. The model is now configurable and defaults to a current
 * stable Flash model.
 *
 * Order (checked live on the free tier, 2026-11-30): gemini-3.8-flash stalled
 * past 25 s on almost every call for two days, so it is no longer the default.
 * gemini-3.6-flash answers a full design in about 10-25 s. The Flash-Lite
 * models answer in about 5 s with simpler designs, and the full Flash models
 * appear to share one small daily quota, so the fallbacks are Lite models and
 * Gemma rather than more Flash models.
 */

export const DEFAULT_GEMINI_MODEL = 'gemini-3.6-flash'
/**
 * First model for the deployed server functions. Netlify ends a function
 * response at about 30 s; gemini-3.6-flash often needs longer for a full
 * page, so the server starts with a faster model. A browser key (Settings)
 * has no such limit and keeps DEFAULT_GEMINI_MODEL.
 */
export const SERVER_GEMINI_MODEL = 'gemini-3.5-flash-lite'
/** Tried in order after the chosen model when it is overloaded, rate-limited or too slow. */
export const FALLBACK_GEMINI_MODELS = ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemma-4-31b-it']
/** Per-model time limit inside the fallback chain, so one stuck model does not use up the whole budget. */
const PER_MODEL_TIMEOUT_MS = 30000
export const GEMINI_KEY_STORAGE = ['protoforge-gemini-key', 'openpage-gemini-key']
export const GEMINI_MODEL_STORAGE = 'protoforge-gemini-model'

type EnvRecord = Record<string, string | undefined>

function viteEnv(): EnvRecord {
  try {
    return ((import.meta as unknown as { env?: EnvRecord }).env) ?? {}
  } catch {
    return {}
  }
}

function nodeEnv(): EnvRecord {
  return (globalThis as unknown as { process?: { env?: EnvRecord } }).process?.env ?? {}
}

function fromStorage(key: string): string | null {
  try {
    return globalThis.localStorage?.getItem(key) ?? null
  } catch {
    return null
  }
}

/** API key from Settings (localStorage), then VITE_GEMINI_API_KEY, then GEMINI_API_KEY. */
export function getGeminiKey(): string | null {
  for (const k of GEMINI_KEY_STORAGE) {
    const v = fromStorage(k)
    if (v) return v
  }
  return viteEnv().VITE_GEMINI_API_KEY || nodeEnv().GEMINI_API_KEY || null
}

/** Model from Settings, then VITE_GEMINI_MODEL / GEMINI_MODEL, then the default. */
export function getGeminiModel(): string {
  return (
    fromStorage(GEMINI_MODEL_STORAGE) ||
    viteEnv().VITE_GEMINI_MODEL ||
    nodeEnv().GEMINI_MODEL ||
    DEFAULT_GEMINI_MODEL
  )
}

export class GeminiError extends Error {
  status?: number
  /** A different model may succeed (for example after invalid or cut-off JSON). */
  retryable?: boolean
  constructor(message: string, status?: number, retryable?: boolean) {
    super(message)
    this.name = 'GeminiError'
    this.status = status
    this.retryable = retryable
  }
}

/** Overloaded / rate-limited / unavailable: worth retrying or trying another model. */
function isTransient(status?: number): boolean {
  return status === 429 || status === 500 || status === 503 || status === 504 || status === 404
}

/**
 * Like callGeminiJson, but on transient errors (busy, rate limit, model not
 * found) tries the fallback models in turn. Returns the parsed JSON and the
 * model that answered. Throws the last error if every model fails.
 */
export async function callGeminiJsonWithFallback<T = unknown>(
  opts: GeminiJsonOptions,
): Promise<{ data: T; model: string }> {
  const first = opts.model || getGeminiModel()
  const models = [first, ...FALLBACK_GEMINI_MODELS.filter((m) => m !== first)]
  const errors: string[] = []
  const deadline = opts.totalTimeoutMs ? Date.now() + opts.totalTimeoutMs : Infinity
  for (const model of models) {
    if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const remaining = deadline - Date.now()
    if (remaining < 4000) {
      errors.push(`no time left to try ${model}`)
      break
    }
    const attempt = new AbortController()
    const onAbort = () => attempt.abort()
    opts.signal?.addEventListener('abort', onAbort)
    const timer = setTimeout(() => attempt.abort(), Math.min(opts.perModelTimeoutMs ?? PER_MODEL_TIMEOUT_MS, remaining))
    try {
      const data = await callGeminiJson<T>({ ...opts, model, signal: attempt.signal })
      return { data, model }
    } catch (err) {
      if (opts.signal?.aborted) throw err
      if (err instanceof Error && err.name === 'AbortError') {
        errors.push(`Gemini (${model}) timed out`)
        continue
      }
      if (!(err instanceof GeminiError) || !(isTransient(err.status) || err.retryable)) throw err
      errors.push(err.message)
    } finally {
      clearTimeout(timer)
      opts.signal?.removeEventListener('abort', onAbort)
    }
  }
  throw new GeminiError(errors.join(' | '))
}

interface GeminiJsonOptions {
  apiKey: string
  model?: string
  userText: string
  systemText?: string
  temperature?: number
  signal?: AbortSignal
  /** Upper bound on response length. */
  maxOutputTokens?: number
  /** Fallback chain only: time limit per model (default 30s). */
  perModelTimeoutMs?: number
  /** Fallback chain only: time limit for all models together, so a server function can answer before the host cuts it off. */
  totalTimeoutMs?: number
  /** Reference images sent as inlineData parts (Image-to-UI). */
  images?: { mimeType: string; data: string }[]
}

/**
 * Calls generateContent and returns the parsed JSON body of the first candidate.
 * Throws GeminiError with a human-readable reason on any failure.
 * The key is sent as a header, not in the URL, so it does not end up in logs.
 */
export async function callGeminiJson<T = unknown>(opts: GeminiJsonOptions): Promise<T> {
  const model = opts.model || getGeminiModel()
  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [...(opts.images ?? []).map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } })), { text: opts.userText }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      temperature: opts.temperature ?? 0.75,
      ...(opts.maxOutputTokens ? { maxOutputTokens: opts.maxOutputTokens } : {}),
    },
  }
  if (opts.systemText) body.systemInstruction = { parts: [{ text: opts.systemText }] }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': opts.apiKey },
      signal: opts.signal,
      body: JSON.stringify(body),
    },
  )

  if (!res.ok) {
    let detail = res.statusText
    try {
      const err = await res.json()
      detail = err?.error?.message || detail
    } catch {
      // body was not JSON
    }
    throw new GeminiError(`Gemini (${model}) returned ${res.status}: ${detail}`, res.status)
  }

  const data = await res.json()
  const text: string | undefined = data?.candidates?.[0]?.content?.parts
    ?.map((p: { text?: string }) => p.text ?? '')
    .join('')
  if (!text) {
    const reason = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || 'no content'
    throw new GeminiError(`Gemini (${model}) returned an empty response (${reason})`, undefined, true)
  }

  const finish = data?.candidates?.[0]?.finishReason
  try {
    return JSON.parse(stripFences(text)) as T
  } catch {
    // Models sometimes wrap the object in prose or leave a trailing comma.
    const t = stripFences(text)
    const start = t.indexOf('{')
    const end = t.lastIndexOf('}')
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(t.slice(start, end + 1).replace(/,\s*([}\]])/g, '$1')) as T
      } catch {
        // fall through
      }
    }
    throw new GeminiError(
      `Gemini (${model}) returned invalid JSON${finish === 'MAX_TOKENS' ? ' (response was cut off at the length limit)' : ''}`,
      undefined,
      true,
    )
  }
}

function stripFences(text: string): string {
  const t = text.trim()
  const m = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  return m ? m[1] : t
}
