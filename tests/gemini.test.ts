import { afterEach, describe, expect, it, vi } from 'vitest'
import { callGeminiJson, DEFAULT_GEMINI_MODEL, GeminiError } from '../src/lib/gemini'

// Mocked network: these tests check request shape and error handling only.
// They are not live AI tests.

afterEach(() => vi.unstubAllGlobals())

function mockFetch(status: number, body: unknown) {
  const fn = vi.fn().mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    statusText: 'x',
    json: async () => body,
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

describe('callGeminiJson (mocked fetch)', () => {
  it('sends the key as a header, not in the URL, and uses the default model', async () => {
    const fn = mockFetch(200, { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] })
    const out = await callGeminiJson({ apiKey: 'secret', userText: 'hi' })
    expect(out).toEqual({ ok: true })
    const [url, init] = fn.mock.calls[0]
    expect(url).toContain(`/models/${DEFAULT_GEMINI_MODEL}:generateContent`)
    expect(url).not.toContain('secret')
    expect(init.headers['x-goog-api-key']).toBe('secret')
  })

  it('strips markdown code fences around JSON', async () => {
    mockFetch(200, { candidates: [{ content: { parts: [{ text: '```json\n{"a":1}\n```' }] } }] })
    expect(await callGeminiJson({ apiKey: 'k', userText: 'hi' })).toEqual({ a: 1 })
  })

  it('surfaces the API error message, e.g. a retired model', async () => {
    mockFetch(404, { error: { message: 'models/gemini-2.0-flash is not found' } })
    await expect(callGeminiJson({ apiKey: 'k', model: 'gemini-2.0-flash', userText: 'hi' })).rejects.toThrow(
      /404: models\/gemini-2.0-flash is not found/,
    )
  })

  it('reports empty and invalid responses as GeminiError', async () => {
    mockFetch(200, { candidates: [{ finishReason: 'SAFETY' }] })
    await expect(callGeminiJson({ apiKey: 'k', userText: 'hi' })).rejects.toBeInstanceOf(GeminiError)
    mockFetch(200, { candidates: [{ content: { parts: [{ text: 'not json' }] } }] })
    await expect(callGeminiJson({ apiKey: 'k', userText: 'hi' })).rejects.toThrow(/invalid JSON/)
  })
})
