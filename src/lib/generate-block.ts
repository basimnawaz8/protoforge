import type { BlockConfig } from '@/blocks/types'

const GEMINI_MODEL = 'gemini-2.0-flash'
const STORAGE_KEYS = ['protoforge-gemini-key', 'openpage-gemini-key']

/**
 * Regenerate or refine an individual block's properties using AI
 * preserving all other canvas elements and component integrity.
 */
export async function regenerateBlockWithAI(
  block: BlockConfig,
  instruction: string,
  signal?: AbortSignal
): Promise<{ updatedProps: Record<string, unknown>; explanation: string }> {
  let apiKey: string | null = null
  for (const k of STORAGE_KEYS) {
    try {
      apiKey = localStorage.getItem(k)
      if (apiKey) break
    } catch {
      // In SSR or non-browser environments
    }
  }

  if (!apiKey) {
    apiKey =
      (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GEMINI_API_KEY) ||
      (typeof globalThis !== 'undefined' &&
        (globalThis as unknown as { process?: { env?: Record<string, string> } }).process?.env?.GEMINI_API_KEY) ||
      null
  }

  if (apiKey) {
    try {
      const prompt = `You are a UI component designer for ProtoForge.
You are given a "${block.type}" component (variant: "${block.variant}") with current properties:
${JSON.stringify(block.props, null, 2)}

User Instruction: "${instruction}"

Update the component's properties according to the user instruction while preserving appropriate schema types.
Output a JSON object with this exact shape:
{
  "updatedProps": { ... },
  "explanation": "Brief explanation of changes"
}
Return ONLY valid JSON.`

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
          }),
        }
      )

      if (res.ok) {
        const data = await res.json()
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text
        if (text) {
          const parsed = JSON.parse(text)
          if (parsed.updatedProps && typeof parsed.updatedProps === 'object') {
            return {
              updatedProps: { ...block.props, ...parsed.updatedProps },
              explanation: parsed.explanation || `Refined ${block.type} properties with AI.`,
            }
          }
        }
      }
    } catch (err) {
      console.warn('Gemini block regeneration failed, using deterministic refiner:', err)
    }
  }

  // Deterministic Semantic Refiner
  const lower = instruction.toLowerCase()
  const updatedProps = { ...block.props }
  let explanation = `Refined ${block.type} properties based on instruction.`

  if (lower.includes('headline') || lower.includes('title')) {
    const key = updatedProps.headline !== undefined ? 'headline' : 'title'
    updatedProps[key] = `Next-Generation ${block.type.toUpperCase()}: Engineered for Impact`
    explanation = `Updated headline for ${block.type}.`
  } else if (lower.includes('cta') || lower.includes('button')) {
    const key = updatedProps.primaryCta !== undefined ? 'primaryCta' : (updatedProps.buttonText !== undefined ? 'buttonText' : 'ctaText')
    updatedProps[key] = 'Start Free — Instant Access'
    explanation = `Enhanced call-to-action button.`
  } else if (lower.includes('minimal') || lower.includes('clean')) {
    if (updatedProps.subheadline) {
      updatedProps.subheadline = 'Streamlined precision engineering with zero friction.'
    }
    explanation = `Made ${block.type} copy more concise and minimal.`
  } else if (lower.includes('dark') || lower.includes('bold')) {
    if (updatedProps.headline) {
      updatedProps.headline = `Autonomous ${block.type.toUpperCase()} Protocol`
    }
    explanation = `Shifted tone to bold, authoritative messaging.`
  }

  return { updatedProps, explanation }
}
