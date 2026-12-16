import type { VercelRequest, VercelResponse } from '@vercel/node'
import { GENERATION_PROMPT, buildGenerationUserText, parseReferenceImage } from '../src/lib/generation-prompt'
import { resolveProvidersFromEnv, runProviderChain } from '../src/lib/ai-providers'

// vercel.json gives this function 60s; leave headroom to send the response.
const DEADLINE_MS = 55_000

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const providers = resolveProvidersFromEnv(process.env)
  if (providers.length === 0) {
    return res.status(500).json({
      error: 'No AI provider configured. Set GEMINI_API_KEY, GROQ_API_KEY, CEREBRAS_API_KEY, OPENROUTER_API_KEY or MISTRAL_API_KEY.',
    })
  }

  const { prompt, direction, seed } = req.body ?? {}
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'prompt is required' })
  }

  const image = parseReferenceImage(req.body?.image)
  const { text: userText, pick } = buildGenerationUserText({
    prompt,
    direction: typeof direction === 'string' ? direction.slice(0, 40) : undefined,
    seed: typeof seed === 'number' && Number.isFinite(seed) ? seed : undefined,
    withImage: !!image,
  })

  try {
    const result = await runProviderChain(providers, {
      system: GENERATION_PROMPT,
      user: userText,
      temperature: image ? 0.4 : 0.9,
      maxOutputTokens: 20000,
      deadlineMs: DEADLINE_MS,
      images: image ? [image] : undefined,
    })
    res.setHeader('x-gemini-model', result.model)
    res.setHeader('x-ai-provider', result.provider)
    return res.status(200).json({
      ...(JSON.parse(result.text) as object),
      _provider: result.provider,
      _model: result.model,
      _ms: result.ms,
      _direction: {
        id: pick.direction.id,
        name: pick.direction.name,
        source: pick.source,
        moves: pick.moves,
      },
    })
  } catch (err: unknown) {
    return res.status(502).json({
      error: 'Generation failed',
      details: err instanceof Error ? err.message : String(err),
    })
  }
}
