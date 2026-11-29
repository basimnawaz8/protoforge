import type { Config } from '@netlify/functions'
import { GENERATION_PROMPT } from '../../src/lib/generation-prompt'
import { streamJson } from './_stream'
import { callGeminiJsonWithFallback, DEFAULT_GEMINI_MODEL, GeminiError } from '../../src/lib/gemini'

// Server-side generation for the deployed demo: the Gemini key stays in the
// Netlify environment (GEMINI_API_KEY) and never reaches the browser.
export default async (req: Request) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 })

  const apiKey = Netlify.env.get('GEMINI_API_KEY')
  if (!apiKey) return Response.json({ error: 'GEMINI_API_KEY is not configured on the server' }, { status: 500 })

  let prompt: unknown
  try {
    prompt = (await req.json())?.prompt
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }
  if (typeof prompt !== 'string' || !prompt.trim()) return Response.json({ error: 'prompt is required' }, { status: 400 })
  if (prompt.length > 2000) return Response.json({ error: 'prompt is too long (max 2000 characters)' }, { status: 400 })

  return streamJson(async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 55000)
    try {
      const { data, model } = await callGeminiJsonWithFallback({
        apiKey,
        model: Netlify.env.get('GEMINI_MODEL') || DEFAULT_GEMINI_MODEL,
        userText: `Design a UI prototype for this request:\n\n"${prompt}"\n\nFollow the design reasoning steps. Return ONLY the JSON object.`,
        systemText: GENERATION_PROMPT,
        temperature: 0.75,
        signal: controller.signal,
        perModelTimeoutMs: 25000,
      })
      return { ...(data as object), _model: model }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw new Error('Generation timed out after 55 seconds')
      throw new Error(err instanceof GeminiError ? err.message : 'Generation failed')
    } finally {
      clearTimeout(timer)
    }
  })
}

export const config: Config = {
  path: '/api/generate',
  method: 'POST',
  // The demo is public and uses a free-tier key: limit each visitor.
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 6 },
}
