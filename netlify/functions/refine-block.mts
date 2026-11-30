import type { Config } from '@netlify/functions'
import { buildBlockRefinePrompt } from '../../src/lib/block-refine-prompt'
import { streamJson } from './_stream'
import { callGeminiJsonWithFallback, DEFAULT_GEMINI_MODEL, GeminiError } from '../../src/lib/gemini'

// Server-side targeted AI edit of one block (used when the browser has no key).
export default async (req: Request) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 })
  const apiKey = Netlify.env.get('GEMINI_API_KEY')
  if (!apiKey) return Response.json({ error: 'GEMINI_API_KEY is not configured on the server' }, { status: 500 })

  let body: { block?: { type?: unknown; variant?: unknown; props?: unknown }; instruction?: unknown }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }
  const { block, instruction } = body
  if (!block || typeof block.type !== 'string' || !block.props || typeof block.props !== 'object') {
    return Response.json({ error: 'block with type and props is required' }, { status: 400 })
  }
  if (typeof instruction !== 'string' || !instruction.trim() || instruction.length > 1000) {
    return Response.json({ error: 'instruction is required (max 1000 characters)' }, { status: 400 })
  }
  const userText = buildBlockRefinePrompt(
    { type: block.type, variant: typeof block.variant === 'string' ? block.variant : undefined, props: block.props as Record<string, unknown> },
    instruction,
  )
  if (userText.length > 30000) return Response.json({ error: 'block is too large' }, { status: 400 })

  return streamJson(async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 55000)
    try {
      const { data, model } = await callGeminiJsonWithFallback({
        apiKey,
        model: Netlify.env.get('GEMINI_MODEL') || DEFAULT_GEMINI_MODEL,
        userText,
        temperature: 0.7,
        signal: controller.signal,
        perModelTimeoutMs: 20000,
      })
      return { ...(data as object), _model: model }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw new Error('AI edit timed out')
      throw new Error(err instanceof GeminiError ? err.message : 'AI edit failed')
    } finally {
      clearTimeout(timer)
    }
  })
}

export const config: Config = {
  path: '/api/refine-block',
  method: 'POST',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 12 },
}
