import type { BlockConfig } from '@/blocks/types'
import { callGeminiJsonWithFallback, getGeminiKey } from '@/lib/gemini'
import { buildBlockRefinePrompt } from '@/lib/block-refine-prompt'

type RefineResult = { updatedProps?: Record<string, unknown>; explanation?: string }

/**
 * Regenerate or refine an individual block's properties using Gemini,
 * preserving all other canvas elements. Uses the browser's own key when one
 * is set in Settings, otherwise the deployed server endpoint.
 *
 * There is no offline fallback: an earlier version silently replaced text with
 * canned strings when Gemini was unavailable, which looked like an AI edit but
 * was not. Failures now surface to the user instead.
 */
export async function regenerateBlockWithAI(
  block: BlockConfig,
  instruction: string,
  signal?: AbortSignal,
): Promise<{ updatedProps: Record<string, unknown>; explanation: string }> {
  const apiKey = getGeminiKey()
  let parsed: RefineResult

  if (apiKey) {
    ;({ data: parsed } = await callGeminiJsonWithFallback<RefineResult>({
      apiKey,
      userText: buildBlockRefinePrompt(block, instruction),
      temperature: 0.7,
      signal,
    }))
  } else {
    let res: Response
    try {
      res = await fetch('/api/refine-block', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ block: { type: block.type, variant: block.variant, props: block.props }, instruction }),
        signal,
      })
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err
      throw new Error('AI editing needs a Gemini API key. Add one in Settings.')
    }
    const isJson = (res.headers.get('content-type') || '').includes('application/json')
    if (!isJson) throw new Error('AI editing needs a Gemini API key. Add one in Settings.')
    const body = await res.json()
    if (!res.ok || body?.error) throw new Error(body?.error || `AI edit failed (${res.status})`)
    parsed = body
  }

  if (!parsed.updatedProps || typeof parsed.updatedProps !== 'object') {
    throw new Error('Gemini response did not include updatedProps')
  }
  return {
    updatedProps: { ...block.props, ...parsed.updatedProps },
    explanation: parsed.explanation || `Refined ${block.type} properties with AI.`,
  }
}
