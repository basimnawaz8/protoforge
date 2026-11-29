import type { SiteConfig } from '@/blocks/types'
import { generateSiteConfig as generateFromEngine, type GenerationOutcome, analyzePromptDomain } from '@/lib/ai-design-engine'
export { analyzePromptDomain }

export interface GenerationResult {
  config: SiteConfig
  source: 'ai' | 'synthesizer'
  model?: string
  fallbackReason?: string
}

/**
 * Main prompt-to-prototype generator for ProtoForge.
 * Uses Gemini when available; otherwise the offline rule-based synthesizer,
 * and reports which one ran so the UI can say so.
 */
export async function generateSiteConfig(prompt: string, signal?: AbortSignal): Promise<GenerationResult> {
  const outcome: GenerationOutcome = await generateFromEngine(prompt, signal)
  return {
    config: outcome.config,
    source: outcome.source === 'gemini' ? 'ai' : 'synthesizer',
    model: outcome.model,
    fallbackReason: outcome.fallbackReason,
  }
}
