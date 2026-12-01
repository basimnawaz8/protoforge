import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  clearCooldown,
  extractJson,
  getCooldownRemainingMs,
  resolveProvidersFromEnv,
  runProviderChain,
  type ResolvedProvider,
} from '../src/lib/ai-providers'

const groq: ResolvedProvider = { id: 'groq', model: 'm1', baseUrl: 'https://groq.test', apiKey: 'k', timeoutMs: 5000 }
const cerebras: ResolvedProvider = { id: 'cerebras', model: 'm2', baseUrl: 'https://cerebras.test', apiKey: 'k', timeoutMs: 5000 }
const gemini: ResolvedProvider = { id: 'gemini', model: 'gemini-2.5-flash', baseUrl: 'https://gemini.test', apiKey: 'k', timeoutMs: 5000 }

function openaiReply(content: string) {
  return new Response(JSON.stringify({ choices: [{ message: { content } }] }), { status: 200 })
}

afterEach(() => {
  vi.unstubAllGlobals()
  clearCooldown()
})

describe('runProviderChain', () => {
  it('returns the first provider that succeeds', async () => {
    const fetchMock = vi.fn().mockResolvedValue(openaiReply('{"ok":true}'))
    vi.stubGlobal('fetch', fetchMock)

    const result = await runProviderChain([groq, cerebras], { user: 'hi' })
    expect(result.provider).toBe('groq')
    expect(JSON.parse(result.text)).toEqual({ ok: true })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('falls back on 429 and puts the rate-limited provider on cooldown', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response('quota exceeded', { status: 429 }))
      .mockResolvedValueOnce(openaiReply('{"from":"cerebras"}'))
    vi.stubGlobal('fetch', fetchMock)

    const result = await runProviderChain([groq, cerebras], { user: 'hi' })
    expect(result.provider).toBe('cerebras')
    expect(getCooldownRemainingMs('groq')).toBeGreaterThan(0)

    // Next request skips groq entirely.
    fetchMock.mockResolvedValueOnce(openaiReply('{"again":1}'))
    const second = await runProviderChain([groq, cerebras], { user: 'hi' })
    expect(second.provider).toBe('cerebras')
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('falls back when a provider returns invalid JSON', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValueOnce(openaiReply('not json at all')).mockResolvedValueOnce(openaiReply('{"x":1}')),
    )
    const result = await runProviderChain([groq, cerebras], { user: 'hi' })
    expect(result.provider).toBe('cerebras')
  })

  it('times out a slow provider and moves on', async () => {
    const slow: ResolvedProvider = { ...groq, timeoutMs: 50 }
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string, init: RequestInit) => {
        if (url.startsWith('https://groq.test')) {
          return new Promise((_, reject) => {
            init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
          })
        }
        return Promise.resolve(openaiReply('{"fast":true}'))
      }),
    )
    const result = await runProviderChain([slow, cerebras], { user: 'hi' })
    expect(result.provider).toBe('cerebras')
  })

  it('rethrows AbortError when the caller cancels', async () => {
    const controller = new AbortController()
    controller.abort()
    vi.stubGlobal('fetch', vi.fn())
    await expect(runProviderChain([groq], { user: 'hi', signal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    })
  })

  it('throws a combined error when every provider fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('boom', { status: 500 })))
    await expect(runProviderChain([groq, cerebras], { user: 'hi' })).rejects.toThrow(/All AI providers failed/)
  })

  it('sends Gemini requests with the key in a header and thinking disabled on 2.5 Flash', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: '{"g":1}' }] } }] }), { status: 200 }),
    )
    vi.stubGlobal('fetch', fetchMock)

    await runProviderChain([gemini], { system: 'sys', user: 'hi' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).not.toContain('key=')
    expect(init.headers['x-goog-api-key']).toBe('k')
    expect(JSON.parse(init.body).generationConfig.thinkingConfig).toEqual({ thinkingBudget: 0 })
  })
})

describe('ollama streaming', () => {
  it('assembles content from NDJSON chunks split across reads', async () => {
    const lines =
      '{"message":{"content":"{\\"a\\""},"done":false}\n' +
      '{"message":{"content":":1}"},"done":false}\n' +
      '{"message":{"content":""},"done":true}\n'
    // Split mid-line to check buffering across chunk boundaries.
    const parts = [lines.slice(0, 25), lines.slice(25, 70), lines.slice(70)]
    const body = new ReadableStream({
      start(c) {
        const enc = new TextEncoder()
        parts.forEach((part) => c.enqueue(enc.encode(part)))
        c.close()
      },
    })
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body, { status: 200 })))

    const ollama: ResolvedProvider = { id: 'ollama', model: 'q', baseUrl: 'http://localhost:11434', timeoutMs: 5000 }
    const result = await runProviderChain([ollama], { user: 'hi' })
    expect(JSON.parse(result.text)).toEqual({ a: 1 })
  })
})

describe('extractJson', () => {
  it('strips markdown fences and surrounding prose', () => {
    expect(extractJson('Here you go:\n```json\n{"a":1}\n```')).toBe('{"a":1}')
    expect(extractJson('Sure! {"a":1} hope that helps')).toBe('{"a":1}')
  })
})

describe('resolveProvidersFromEnv', () => {
  it('includes only providers with keys, in recommended order', () => {
    const providers = resolveProvidersFromEnv({ GROQ_API_KEY: 'g', GEMINI_API_KEY: 'x' })
    expect(providers.map((p) => p.id)).toEqual(['gemini', 'groq'])
  })

  it('respects AI_PROVIDER_ORDER and model overrides', () => {
    const providers = resolveProvidersFromEnv({
      AI_PROVIDER_ORDER: 'groq,gemini',
      GROQ_API_KEY: 'g',
      GEMINI_API_KEY: 'x',
      GROQ_MODEL: 'custom-model',
    })
    expect(providers.map((p) => p.id)).toEqual(['groq', 'gemini'])
    expect(providers[0].model).toBe('custom-model')
  })

  it('only uses Ollama when OLLAMA_URL is set', () => {
    expect(resolveProvidersFromEnv({}).length).toBe(0)
    expect(resolveProvidersFromEnv({ OLLAMA_URL: 'http://localhost:11434' })[0].id).toBe('ollama')
  })
})
