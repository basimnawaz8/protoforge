/**
 * Multi-provider LLM client with ranked, automatic fallback.
 *
 * Kept dependency-free (no `@/` imports, no browser globals) so the same code
 * runs in the browser (keys from Settings) and in Vercel functions (keys from env).
 *
 * Providers are tried in priority order. When one fails (rate limit / quota,
 * bad key, timeout, invalid JSON) the next one is tried. Rate-limited providers
 * are put on a short cooldown so later requests skip them instead of waiting.
 */

export type ProviderId = 'gemini' | 'groq' | 'cerebras' | 'openrouter' | 'mistral' | 'ollama'
type ProviderKind = 'openai' | 'gemini' | 'ollama'

export interface ProviderInfo {
  id: ProviderId
  label: string
  kind: ProviderKind
  baseUrl: string
  defaultModel: string
  /** Where to get a free key. Absent for keyless providers (Ollama). */
  keyUrl?: string
  keyPlaceholder?: string
  /** Env var holding the key for the server-side /api/generate route. */
  envKey: string
  /** Per-request timeout. Local CPU inference needs far longer than hosted APIs. */
  timeoutMs: number
  blurb: string
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  gemini: {
    id: 'gemini',
    label: 'Google Gemini',
    kind: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    defaultModel: 'gemini-3.6-flash',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyPlaceholder: 'AIza...',
    envKey: 'GEMINI_API_KEY',
    timeoutMs: 45_000,
    blurb: 'Best layout quality of the free tiers. Thinking is disabled on Flash for fast responses.',
  },
  groq: {
    id: 'groq',
    label: 'Groq',
    kind: 'openai',
    baseUrl: 'https://api.groq.com/openai/v1',
    defaultModel: 'llama-3.3-70b-versatile',
    keyUrl: 'https://console.groq.com/keys',
    keyPlaceholder: 'gsk_...',
    envKey: 'GROQ_API_KEY',
    timeoutMs: 30_000,
    blurb: 'Fastest responses (custom LPU hardware) with good quality. Generous free tier.',
  },
  cerebras: {
    id: 'cerebras',
    label: 'Cerebras',
    kind: 'openai',
    baseUrl: 'https://api.cerebras.ai/v1',
    defaultModel: 'gpt-oss-120b',
    keyUrl: 'https://cloud.cerebras.ai',
    keyPlaceholder: 'csk-...',
    envKey: 'CEREBRAS_API_KEY',
    timeoutMs: 30_000,
    blurb: 'Very fast inference on large open models. Free tier has daily token caps.',
  },
  openrouter: {
    id: 'openrouter',
    label: 'OpenRouter',
    kind: 'openai',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    keyUrl: 'https://openrouter.ai/keys',
    keyPlaceholder: 'sk-or-...',
    envKey: 'OPENROUTER_API_KEY',
    timeoutMs: 45_000,
    blurb: 'Free ":free" community models. Quality and speed vary; tighter rate limits.',
  },
  mistral: {
    id: 'mistral',
    label: 'Mistral',
    kind: 'openai',
    baseUrl: 'https://api.mistral.ai/v1',
    defaultModel: 'mistral-small-latest',
    keyUrl: 'https://console.mistral.ai/api-keys',
    keyPlaceholder: 'Mistral API key',
    envKey: 'MISTRAL_API_KEY',
    timeoutMs: 45_000,
    blurb: 'Free "Experiment" plan. Solid JSON output, low requests-per-second limit.',
  },
  ollama: {
    id: 'ollama',
    label: 'Ollama (local)',
    kind: 'ollama',
    baseUrl: 'http://localhost:11434',
    defaultModel: 'qwen2.5-coder:3b',
    envKey: 'OLLAMA_URL',
    timeoutMs: 360_000,
    blurb: 'Runs on your machine: unlimited and private, but slow on CPU (minutes per site). Local dev only.',
  },
}

/** Default priority: quality first, then speed, then availability. Ollama is the last resort. */
export const RECOMMENDED_ORDER: ProviderId[] = ['gemini', 'groq', 'cerebras', 'openrouter', 'mistral', 'ollama']

export interface ResolvedProvider {
  id: ProviderId
  model: string
  baseUrl: string
  apiKey?: string
  timeoutMs: number
}

export interface ChatRequest {
  system?: string
  user: string
  temperature?: number
  /** Ask for JSON output and verify the reply parses. Defaults to true. */
  json?: boolean
  signal?: AbortSignal
  /** Optional upper bound on generated output tokens. */
  maxOutputTokens?: number
  /** Overall budget across all providers (e.g. a serverless function limit). */
  deadlineMs?: number
  /**
   * Reference images (Image-to-UI). Only Gemini receives them; providers that
   * cannot read images are skipped with a clear error so the chain moves on
   * instead of generating without the image.
   */
  images?: { mimeType: string; data: string }[]
}

export interface ChatResult {
  text: string
  provider: ProviderId
  model: string
  ms: number
}

export interface ProviderAttempt {
  provider: ProviderId
  ok: boolean
  ms: number
  error?: string
}

export class ProviderError extends Error {
  readonly provider: ProviderId
  readonly status?: number
  readonly retryAfterMs?: number

  constructor(provider: ProviderId, message: string, status?: number, retryAfterMs?: number) {
    super(message)
    this.name = 'ProviderError'
    this.provider = provider
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

// ---------------------------------------------------------------------------
// Cooldowns: skip providers that just told us they're rate-limited or misconfigured.
// ---------------------------------------------------------------------------

const RATE_LIMIT_COOLDOWN_MS = 60_000
const AUTH_COOLDOWN_MS = 10 * 60_000
const cooldownUntil = new Map<ProviderId, number>()

export function getCooldownRemainingMs(id: ProviderId): number {
  return Math.max(0, (cooldownUntil.get(id) ?? 0) - Date.now())
}

export function clearCooldown(id?: ProviderId) {
  if (id) cooldownUntil.delete(id)
  else cooldownUntil.clear()
}

function applyCooldown(err: unknown) {
  if (!(err instanceof ProviderError) || err.status === undefined) return
  if (err.status === 429) {
    cooldownUntil.set(err.provider, Date.now() + (err.retryAfterMs ?? RATE_LIMIT_COOLDOWN_MS))
  } else if (err.status === 401 || err.status === 403) {
    cooldownUntil.set(err.provider, Date.now() + AUTH_COOLDOWN_MS)
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Pull a JSON object out of a reply that may be wrapped in prose or ``` fences. */
export function extractJson(text: string): string {
  const trimmed = text.trim()
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenced ? fenced[1].trim() : trimmed
  const start = candidate.indexOf('{')
  const end = candidate.lastIndexOf('}')
  return start !== -1 && end > start ? candidate.slice(start, end + 1) : candidate
}

function parseRetryAfter(res: Response): number | undefined {
  const raw = res.headers.get('retry-after')
  if (!raw) return undefined
  const secs = Number(raw)
  if (Number.isFinite(secs)) return Math.min(secs * 1000, AUTH_COOLDOWN_MS)
  const date = Date.parse(raw)
  return Number.isFinite(date) ? Math.max(0, Math.min(date - Date.now(), AUTH_COOLDOWN_MS)) : undefined
}

async function failFromResponse(p: ResolvedProvider, res: Response): Promise<never> {
  let detail = ''
  try {
    detail = (await res.text()).slice(0, 300)
  } catch {
    // body unreadable; status alone is enough
  }
  throw new ProviderError(
    p.id,
    `${PROVIDERS[p.id].label} returned ${res.status}${detail ? `: ${detail}` : ''}`,
    res.status,
    res.status === 429 ? parseRetryAfter(res) : undefined,
  )
}

function abortError(): Error {
  const err = new Error('The operation was aborted.')
  err.name = 'AbortError'
  return err
}

// ---------------------------------------------------------------------------
// Per-kind request implementations
// ---------------------------------------------------------------------------

async function callOpenAICompatible(p: ResolvedProvider, req: ChatRequest, signal: AbortSignal): Promise<string> {
  const messages = [
    ...(req.system ? [{ role: 'system', content: req.system }] : []),
    { role: 'user', content: req.user },
  ]
  const body: Record<string, unknown> = {
    model: p.model,
    temperature: req.temperature ?? 0.7,
    messages,
  }
  if (req.json !== false) body.response_format = { type: 'json_object' }
  if (req.maxOutputTokens) body.max_tokens = req.maxOutputTokens

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${p.apiKey ?? ''}`,
  }
  if (p.id === 'openrouter') headers['X-Title'] = 'ProtoForge'

  const res = await fetch(`${p.baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal,
  })
  if (!res.ok) await failFromResponse(p, res)
  const data = await res.json()
  return data.choices?.[0]?.message?.content ?? ''
}

async function callGemini(p: ResolvedProvider, req: ChatRequest, signal: AbortSignal): Promise<string> {
  const generationConfig: Record<string, unknown> = { temperature: req.temperature ?? 0.7 }
  if (req.json !== false) generationConfig.responseMimeType = 'application/json'
  if (req.maxOutputTokens) generationConfig.maxOutputTokens = req.maxOutputTokens
  // 2.5 Flash "thinks" by default, which adds a lot of latency. Layout JSON doesn't need it.
  if (/2\.5-flash/.test(p.model)) generationConfig.thinkingConfig = { thinkingBudget: 0 }

  const res = await fetch(`${p.baseUrl}/models/${encodeURIComponent(p.model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': p.apiKey ?? '' },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [...(req.images ?? []).map((img) => ({ inlineData: { mimeType: img.mimeType, data: img.data } })), { text: req.user }] }],
      ...(req.system ? { systemInstruction: { parts: [{ text: req.system }] } } : {}),
      generationConfig,
    }),
    signal,
  })
  if (!res.ok) await failFromResponse(p, res)
  const data = await res.json()
  return data.candidates?.[0]?.content?.parts?.map((part: { text?: string }) => part.text ?? '').join('') ?? ''
}

async function callOllama(p: ResolvedProvider, req: ChatRequest, signal: AbortSignal): Promise<string> {
  const messages = [
    ...(req.system ? [{ role: 'system', content: req.system }] : []),
    { role: 'user', content: req.user },
  ]
  const res = await fetch(`${p.baseUrl.replace(/\/$/, '')}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: p.model,
      // Stream so bytes arrive immediately. A non-streamed CPU generation can take 5+ minutes
      // before the first byte, and Node's fetch (undici) drops responses with no headers after 300s.
      stream: true,
      ...(req.json !== false ? { format: 'json' } : {}),
      // The generation system prompt alone is ~4k tokens; Ollama's default context would truncate it.
      options: { temperature: req.temperature ?? 0.7, num_ctx: 8192 },
      messages,
    }),
    signal,
  })
  if (!res.ok) await failFromResponse(p, res)
  if (!res.body) {
    const data = await res.json()
    return data.message?.content ?? ''
  }

  // Ollama streams newline-delimited JSON chunks: {"message":{"content":"..."},"done":false}
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let content = ''
  const consume = (line: string) => {
    if (!line.trim()) return
    const chunk = JSON.parse(line)
    if (chunk.error) throw new ProviderError(p.id, `Ollama error: ${chunk.error}`)
    content += chunk.message?.content ?? ''
  }
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''
    lines.forEach(consume)
  }
  consume(buffer + decoder.decode())
  return content
}

async function callProvider(p: ResolvedProvider, req: ChatRequest, signal: AbortSignal): Promise<string> {
  if (req.images?.length && PROVIDERS[p.id].kind !== 'gemini') {
    throw new ProviderError(p.id, `${PROVIDERS[p.id].label} cannot read reference images in ProtoForge; Image-to-UI needs Gemini`)
  }
  switch (PROVIDERS[p.id].kind) {
    case 'gemini':
      return callGemini(p, req, signal)
    case 'ollama':
      return callOllama(p, req, signal)
    default:
      return callOpenAICompatible(p, req, signal)
  }
}

// ---------------------------------------------------------------------------
// Chain
// ---------------------------------------------------------------------------

/**
 * Try each provider in order until one returns a usable reply.
 * Throws AbortError if the caller's signal aborts, or an Error listing every
 * failure if no provider succeeds.
 */
export async function runProviderChain(
  providers: ResolvedProvider[],
  req: ChatRequest,
  onAttempt?: (attempt: ProviderAttempt) => void,
): Promise<ChatResult> {
  const startedAt = Date.now()
  const failures: string[] = []

  for (const p of providers) {
    if (req.signal?.aborted) throw abortError()

    const cooldown = getCooldownRemainingMs(p.id)
    if (cooldown > 0) {
      failures.push(`${PROVIDERS[p.id].label}: skipped (cooling down ${Math.ceil(cooldown / 1000)}s)`)
      continue
    }

    const remaining = req.deadlineMs !== undefined ? req.deadlineMs - (Date.now() - startedAt) : Infinity
    if (remaining <= 1000) {
      failures.push(`${PROVIDERS[p.id].label}: skipped (out of time)`)
      break
    }

    const controller = new AbortController()
    const onParentAbort = () => controller.abort()
    req.signal?.addEventListener('abort', onParentAbort, { once: true })
    const timer = setTimeout(() => controller.abort(), Math.min(p.timeoutMs, remaining))
    const t0 = Date.now()

    try {
      const raw = await callProvider(p, req, controller.signal)
      let text = raw.trim()
      if (!text) throw new ProviderError(p.id, `${PROVIDERS[p.id].label} returned an empty reply`)
      if (req.json !== false) {
        text = extractJson(text)
        JSON.parse(text) // throws on invalid JSON -> fall through to next provider
      }
      const ms = Date.now() - t0
      onAttempt?.({ provider: p.id, ok: true, ms })
      return { text, provider: p.id, model: p.model, ms }
    } catch (err) {
      if (req.signal?.aborted) throw abortError()
      applyCooldown(err)
      const ms = Date.now() - t0
      const message =
        controller.signal.aborted
          ? `timed out after ${Math.round(ms / 1000)}s`
          : err instanceof SyntaxError
            ? 'returned invalid JSON'
            : err instanceof Error
              ? err.message
              : String(err)
      failures.push(`${PROVIDERS[p.id].label}: ${message}`)
      onAttempt?.({ provider: p.id, ok: false, ms, error: message })
    } finally {
      clearTimeout(timer)
      req.signal?.removeEventListener('abort', onParentAbort)
    }
  }

  throw new Error(
    providers.length === 0
      ? 'No AI provider is configured.'
      : `All AI providers failed:\n${failures.join('\n')}`,
  )
}

/** Worst-case time the chain can take, used to size outer safety timeouts. */
export function chainBudgetMs(providers: ResolvedProvider[]): number {
  return providers.reduce((sum, p) => sum + p.timeoutMs, 0)
}

// ---------------------------------------------------------------------------
// Connection test (used by Settings)
// ---------------------------------------------------------------------------

export interface ProviderTestResult {
  ok: boolean
  message: string
  models?: string[]
}

export async function testProvider(p: ResolvedProvider, signal?: AbortSignal): Promise<ProviderTestResult> {
  const info = PROVIDERS[p.id]
  try {
    let models: string[] = []
    if (info.kind === 'ollama') {
      const res = await fetch(`${p.baseUrl.replace(/\/$/, '')}/api/tags`, { signal })
      if (!res.ok) return { ok: false, message: `Ollama returned ${res.status}` }
      const data = await res.json()
      models = (data.models ?? []).map((m: { name: string }) => m.name)
    } else if (info.kind === 'gemini') {
      const res = await fetch(`${p.baseUrl}/models?pageSize=200`, {
        headers: { 'x-goog-api-key': p.apiKey ?? '' },
        signal,
      })
      if (!res.ok) return { ok: false, message: `Key rejected (${res.status})` }
      const data = await res.json()
      models = (data.models ?? []).map((m: { name: string }) => m.name.replace(/^models\//, ''))
    } else {
      const res = await fetch(`${p.baseUrl}/models`, {
        headers: { Authorization: `Bearer ${p.apiKey ?? ''}` },
        signal,
      })
      if (!res.ok) return { ok: false, message: `Key rejected (${res.status})` }
      const data = await res.json()
      models = (data.data ?? []).map((m: { id: string }) => m.id)
    }

    clearCooldown(p.id)
    if (models.length > 0 && !models.includes(p.model)) {
      return { ok: false, message: `Connected, but model "${p.model}" isn't available.`, models }
    }
    return { ok: true, message: `Connected. Using ${p.model}.`, models }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err
    return {
      ok: false,
      message:
        info.kind === 'ollama'
          ? 'Could not reach Ollama. Is it running? (ollama serve)'
          : 'Connection failed (network or CORS).',
    }
  }
}

// ---------------------------------------------------------------------------
// Server-side resolution (Vercel functions)
// ---------------------------------------------------------------------------

/**
 * Build the provider chain from environment variables.
 * AI_PROVIDER_ORDER (comma-separated ids) overrides the default order.
 * <ID>_MODEL (e.g. GROQ_MODEL) overrides a provider's model.
 * Ollama is only used when OLLAMA_URL is set.
 */
export function resolveProvidersFromEnv(env: Record<string, string | undefined>): ResolvedProvider[] {
  const order = (env.AI_PROVIDER_ORDER ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ProviderId => s in PROVIDERS)

  const ids = order.length > 0 ? order : RECOMMENDED_ORDER
  const resolved: ResolvedProvider[] = []

  for (const id of ids) {
    const info = PROVIDERS[id]
    const model = env[`${id.toUpperCase()}_MODEL`] || info.defaultModel
    if (info.kind === 'ollama') {
      if (env.OLLAMA_URL) resolved.push({ id, model, baseUrl: env.OLLAMA_URL, timeoutMs: info.timeoutMs })
      continue
    }
    const apiKey = env[info.envKey] || (id === 'gemini' ? env.VITE_GEMINI_API_KEY : undefined)
    if (apiKey) resolved.push({ id, model, baseUrl: info.baseUrl, apiKey, timeoutMs: info.timeoutMs })
  }
  return resolved
}
