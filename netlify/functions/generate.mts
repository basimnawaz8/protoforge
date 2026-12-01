import type { Config } from '@netlify/functions'
import { GENERATION_PROMPT, buildGenerationUserText } from '../../src/lib/generation-prompt'
import { streamJson } from './_stream'
import { callGeminiJsonWithFallback, SERVER_GEMINI_MODEL, GeminiError } from '../../src/lib/gemini'

// Server-side generation for the deployed demo: the Gemini key stays in the
// Netlify environment (GEMINI_API_KEY) and never reaches the browser.
export default async (req: Request) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 })

  const apiKey = Netlify.env.get('GEMINI_API_KEY')
  if (!apiKey) return Response.json({ error: 'GEMINI_API_KEY is not configured on the server' }, { status: 500 })

  let prompt: unknown
  let direction: unknown
  let seed: unknown
  try {
    const body = await req.json()
    prompt = body?.prompt
    direction = body?.direction
    seed = body?.seed
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }
  if (typeof prompt !== 'string' || !prompt.trim()) return Response.json({ error: 'prompt is required' }, { status: 400 })
  if (prompt.length > 2000) return Response.json({ error: 'prompt is too long (max 2000 characters)' }, { status: 400 })

  const { text: userText, pick } = buildGenerationUserText({
    prompt,
    direction: typeof direction === 'string' ? direction.slice(0, 40) : undefined,
    seed: typeof seed === 'number' && Number.isFinite(seed) ? seed : undefined,
  })

  return streamJson(async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 55000)
    try {
      const { data, model } = await callGeminiJsonWithFallback({
        apiKey,
        model: Netlify.env.get('GEMINI_SERVER_MODEL') || SERVER_GEMINI_MODEL,
        userText,
        systemText: GENERATION_PROMPT,
        temperature: 0.9,
        maxOutputTokens: 20000,
        signal: controller.signal,
        perModelTimeoutMs: 27500,
        // Netlify ends the response at about 30 s; leave time to send a readable error.
        totalTimeoutMs: 28000,
      })
      return { ...(data as object), _model: model, _direction: { id: pick.direction.id, name: pick.direction.name, source: pick.source, moves: pick.moves } }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw new Error('Generation timed out')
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
