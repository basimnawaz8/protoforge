import type { Config } from '@netlify/functions'
import { buildRefinePrompt, type RefineMode } from '../../src/lib/block-refine-prompt'
import { streamJson } from './_stream'
import { callGeminiJsonWithFallback, SERVER_GEMINI_MODEL, GeminiError } from '../../src/lib/gemini'

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

// Server-side AI edit of a section, a single element, or the theme (used when the browser has no key).
export default async (req: Request) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 })
  const apiKey = Netlify.env.get('GEMINI_API_KEY')
  if (!apiKey) return Response.json({ error: 'GEMINI_API_KEY is not configured on the server' }, { status: 500 })

  let body: { mode?: unknown; block?: { type?: unknown; variant?: unknown; props?: unknown }; node?: unknown; theme?: unknown; instruction?: unknown }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }
  const mode: RefineMode = body.mode === 'node' || body.mode === 'theme' ? body.mode : 'block'
  const { block, node, theme, instruction } = body
  if (typeof instruction !== 'string' || !instruction.trim() || instruction.length > 1000) {
    return Response.json({ error: 'instruction is required (max 1000 characters)' }, { status: 400 })
  }
  if (mode === 'block' && (!block || typeof block.type !== 'string' || !isObj(block.props))) {
    return Response.json({ error: 'block with type and props is required' }, { status: 400 })
  }
  if (mode === 'node' && !isObj(node)) return Response.json({ error: 'node is required' }, { status: 400 })
  if (mode === 'theme' && !isObj(theme)) return Response.json({ error: 'theme is required' }, { status: 400 })

  const userText = buildRefinePrompt({
    mode,
    block: mode === 'block' && block ? { type: block.type as string, variant: typeof block.variant === 'string' ? block.variant : undefined, props: block.props as Record<string, unknown> } : undefined,
    node: isObj(node) ? node : undefined,
    theme: isObj(theme) ? theme : undefined,
    instruction,
  })
  if (userText.length > 80000) return Response.json({ error: 'selection is too large to edit with AI; select a smaller element' }, { status: 400 })

  return streamJson(async () => {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 55000)
    try {
      const { data, model } = await callGeminiJsonWithFallback({
        apiKey,
        model: Netlify.env.get('GEMINI_SERVER_MODEL') || SERVER_GEMINI_MODEL,
        userText,
        temperature: 0.7,
        maxOutputTokens: 12000,
        signal: controller.signal,
        perModelTimeoutMs: 27500,
        // Netlify ends the response at about 30 s; leave time to send a readable error.
        totalTimeoutMs: 28000,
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
