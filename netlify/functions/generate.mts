import type { Config } from '@netlify/functions'
import { GENERATION_PROMPT, buildGenerationUserText, parseReferenceImage } from '../../src/lib/generation-prompt'
import { streamJson } from './_stream'
import { callGeminiJsonWithFallback, SERVER_GEMINI_MODEL, GeminiError } from '../../src/lib/gemini'
import { resolveProvidersFromEnv, runProviderChain } from '../../src/lib/ai-providers'

function readNetlifyProviderEnv(): Record<string, string | undefined> {
  const keys = [
    'AI_PROVIDER_ORDER',
    'GEMINI_API_KEY', 'GEMINI_MODEL', 'GEMINI_SERVER_MODEL',
    'GROQ_API_KEY', 'GROQ_MODEL',
    'CEREBRAS_API_KEY', 'CEREBRAS_MODEL',
    'OPENROUTER_API_KEY', 'OPENROUTER_MODEL',
    'MISTRAL_API_KEY', 'MISTRAL_MODEL',
  ]
  const env: Record<string, string | undefined> = {}
  for (const k of keys) {
    const v = Netlify.env.get(k)
    if (v) env[k] = v
  }
  if (!env.GEMINI_MODEL && env.GEMINI_SERVER_MODEL) env.GEMINI_MODEL = env.GEMINI_SERVER_MODEL
  return env
}

// Server-side generation for the deployed demo: keys stay in Netlify env
// and never reach the browser.
export default async (req: Request) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 })

  const env = readNetlifyProviderEnv()
  const providers = resolveProvidersFromEnv(env)
  const apiKey = env.GEMINI_API_KEY
  if (providers.length === 0 && !apiKey) {
    return Response.json(
      { error: 'No AI provider configured on the server (set GEMINI_API_KEY, GROQ_API_KEY, CEREBRAS_API_KEY, OPENROUTER_API_KEY or MISTRAL_API_KEY).' },
      { status: 500 },
    )
  }

  let prompt: unknown
  let direction: unknown
  let seed: unknown
  let image: { mimeType: string; data: string } | undefined
  try {
    const body = await req.json()
    prompt = body?.prompt
    direction = body?.direction
    seed = body?.seed
    image = parseReferenceImage(body?.image)
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }
  if (typeof prompt !== 'string' || !prompt.trim()) return Response.json({ error: 'prompt is required' }, { status: 400 })
  if (prompt.length > 2000) return Response.json({ error: 'prompt is too long (max 2000 characters)' }, { status: 400 })

  const { text: userText, pick } = buildGenerationUserText({
    prompt,
    direction: typeof direction === 'string' ? direction.slice(0, 40) : undefined,
    seed: typeof seed === 'number' && Number.isFinite(seed) ? seed : undefined,
    withImage: !!image,
  })

  return streamJson(async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 55000)
    try {
      const hasOnlyGemini = providers.length === 1 && providers[0].id === 'gemini'
      if (hasOnlyGemini && apiKey) {
        const { data, model } = await callGeminiJsonWithFallback({
          apiKey,
          model: env.GEMINI_SERVER_MODEL || SERVER_GEMINI_MODEL,
          userText,
          systemText: GENERATION_PROMPT,
          images: image ? [image] : undefined,
          temperature: image ? 0.4 : 0.9,
          maxOutputTokens: 20000,
          signal: controller.signal,
          perModelTimeoutMs: 27500,
          // Netlify ends the response at about 30 s; leave time to send a readable error.
          totalTimeoutMs: 28000,
        })
        return { ...(data as object), _provider: 'gemini', _model: model, _direction: { id: pick.direction.id, name: pick.direction.name, source: pick.source, moves: pick.moves } }
      }
      const result = await runProviderChain(providers, {
        system: GENERATION_PROMPT,
        user: userText,
        images: image ? [image] : undefined,
        temperature: image ? 0.4 : 0.9,
        maxOutputTokens: 20000,
        signal: controller.signal,
        deadlineMs: 28000,
      })
      return { ...(JSON.parse(result.text) as object), _provider: result.provider, _model: result.model, _direction: { id: pick.direction.id, name: pick.direction.name, source: pick.source, moves: pick.moves } }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw new Error('Generation timed out')
      throw new Error(err instanceof GeminiError ? err.message : err instanceof Error ? err.message : 'Generation failed')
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
