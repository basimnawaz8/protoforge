import type { Config } from '@netlify/functions'
import { buildRefinePrompt, type RefineMode } from '../../src/lib/block-refine-prompt'
import { streamJson } from './_stream'
import { callGeminiJsonWithFallback, SERVER_GEMINI_MODEL, GeminiError } from '../../src/lib/gemini'
import { resolveProvidersFromEnv, runProviderChain } from '../../src/lib/ai-providers'

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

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

// Server-side AI edit of a section, a single element, or the theme (used when the browser has no key).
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
      const hasOnlyGemini = providers.length === 1 && providers[0].id === 'gemini'
      if (hasOnlyGemini && apiKey) {
        const { data, model } = await callGeminiJsonWithFallback({
          apiKey,
          model: env.GEMINI_SERVER_MODEL || SERVER_GEMINI_MODEL,
          userText,
          temperature: 0.7,
          maxOutputTokens: 12000,
          signal: controller.signal,
          perModelTimeoutMs: 27500,
          // Netlify ends the response at about 30 s; leave time to send a readable error.
          totalTimeoutMs: 28000,
        })
        return { ...(data as object), _provider: 'gemini', _model: model }
      }
      const result = await runProviderChain(providers, {
        user: userText,
        temperature: 0.7,
        maxOutputTokens: 12000,
        signal: controller.signal,
        deadlineMs: 28000,
      })
      return { ...(JSON.parse(result.text) as object), _provider: result.provider, _model: result.model }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw new Error('AI edit timed out')
      throw new Error(err instanceof GeminiError ? err.message : err instanceof Error ? err.message : 'AI edit failed')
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
