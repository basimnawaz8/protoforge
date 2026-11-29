import type { VercelRequest, VercelResponse } from '@vercel/node'
import { GENERATION_PROMPT } from '../src/lib/generation-prompt'
import { callGeminiJsonWithFallback, DEFAULT_GEMINI_MODEL, GeminiError } from '../src/lib/gemini'

const GEMINI_API_KEY = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY
const GEMINI_MODEL = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' })
  }

  if (!GEMINI_API_KEY) {
    return res.status(500).json({ error: 'GEMINI_API_KEY not configured' })
  }

  const { prompt } = req.body
  if (!prompt || typeof prompt !== 'string') {
    return res.status(400).json({ error: 'prompt is required' })
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 58000)

  try {
    const { data: parsed, model: usedModel } = await callGeminiJsonWithFallback({
      apiKey: GEMINI_API_KEY,
      model: GEMINI_MODEL,
      userText: `Generate a bespoke ProtoForge UI prototype configuration for: ${prompt}`,
      systemText: GENERATION_PROMPT,
      temperature: 0.75,
      signal: controller.signal,
    })
    clearTimeout(timeout)
    res.setHeader('x-gemini-model', usedModel)
    return res.status(200).json(parsed)
  } catch (err: unknown) {
    clearTimeout(timeout)
    if (err instanceof Error && err.name === 'AbortError') {
      return res.status(504).json({ error: 'Generation timed out after 55 seconds' })
    }
    if (err instanceof GeminiError) {
      return res.status(502).json({ error: err.message })
    }
    return res.status(500).json({ error: 'Generation failed', details: String(err) })
  }
}
