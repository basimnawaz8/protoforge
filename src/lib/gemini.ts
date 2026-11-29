/**
 * Shared Gemini API access for ProtoForge.
 *
 * Model: `gemini-2.0-flash` was retired by Google on 2026-06-01, so every call
 * that used it failed and the app silently fell back to the offline
 * synthesizer. The model is now configurable and defaults to a current
 * stable Flash model.
 */

export const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash'
/** Tried in order after the chosen model when it is overloaded or unavailable. */
export const FALLBACK_GEMINI_MODELS = ['gemini-3.6-flash', 'gemini-3-flash-preview', 'gemini-3.1-flash-lite']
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
  constructor(message: string, status?: number) {
    super(message)
    this.name = 'GeminiError'
    this.status = status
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
  for (const model of models) {
    if (opts.signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const attempt = new AbortController()
    const onAbort = () => attempt.abort()
    opts.signal?.addEventListener('abort', onAbort)
    const timer = setTimeout(() => attempt.abort(), opts.perModelTimeoutMs ?? PER_MODEL_TIMEOUT_MS)
    try {
      const data = await callGeminiJson<T>({ ...opts, model, signal: attempt.signal })
      return { data, model }
    } catch (err) {
      if (opts.signal?.aborted) throw err
      if (err instanceof Error && err.name === 'AbortError') {
        errors.push(`Gemini (${model}) timed out`)
        continue
      }
      if (!(err instanceof GeminiError) || !isTransient(err.status)) throw err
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
  /** Fallback chain only: time limit per model (default 30s). */
  perModelTimeoutMs?: number
}

/**
 * Calls generateContent and returns the parsed JSON body of the first candidate.
 * Throws GeminiError with a human-readable reason on any failure.
 * The key is sent as a header, not in the URL, so it does not end up in logs.
 */
export async function callGeminiJson<T = unknown>(opts: GeminiJsonOptions): Promise<T> {
  const model = opts.model || getGeminiModel()
  const body: Record<string, unknown> = {
    contents: [{ role: 'user', parts: [{ text: opts.userText }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: opts.temperature ?? 0.75 },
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
    throw new GeminiError(`Gemini (${model}) returned an empty response (${reason})`)
  }

  try {
    return JSON.parse(stripFences(text)) as T
  } catch {
    throw new GeminiError(`Gemini (${model}) returned invalid JSON`)
  }
}

function stripFences(text: string): string {
  const t = text.trim()
  const m = t.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  return m ? m[1] : t
}
