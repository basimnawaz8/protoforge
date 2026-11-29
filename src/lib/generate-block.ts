import type { BlockConfig } from '@/blocks/types'
import { callGeminiJsonWithFallback, getGeminiKey } from '@/lib/gemini'

/**
 * Regenerate or refine an individual block's properties using Gemini,
 * preserving all other canvas elements.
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
  if (!apiKey) {
    throw new Error('AI editing needs a Gemini API key. Add one in Settings.')
  }

  const prompt = `You are a UI component designer for ProtoForge.
You are given a "${block.type}" component (variant: "${block.variant}") with current properties:
${JSON.stringify(block.props, null, 2)}

User Instruction: "${instruction}"

Update the component's properties according to the user instruction while preserving the existing property names and value types.
Output a JSON object with this exact shape:
{
  "updatedProps": { ... },
  "explanation": "Brief explanation of changes"
}
Return ONLY valid JSON.`

  const { data: parsed } = await callGeminiJsonWithFallback<{ updatedProps?: Record<string, unknown>; explanation?: string }>({
    apiKey,
    userText: prompt,
    temperature: 0.7,
    signal,
  })
  if (!parsed.updatedProps || typeof parsed.updatedProps !== 'object') {
    throw new Error('Gemini response did not include updatedProps')
  }
  return {
    updatedProps: { ...block.props, ...parsed.updatedProps },
    explanation: parsed.explanation || `Refined ${block.type} properties with AI.`,
  }
}
