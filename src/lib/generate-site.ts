import type { SiteConfig } from '@/blocks/types'
import { generateSiteConfig as generateFromEngine, type GenerationOutcome, type GenerateOptions, analyzePromptDomain } from '@/lib/ai-design-engine'
import type { ProviderId } from '@/lib/ai-providers'
export { analyzePromptDomain }

export interface GenerationResult {
  config: SiteConfig
  source: 'ai' | 'synthesizer'
  provider?: ProviderId
  model?: string
  fallbackReason?: string
  direction?: GenerationOutcome['direction']
  brief?: GenerationOutcome['brief']
  lint?: GenerationOutcome['lint']
  requirements?: GenerationOutcome['requirements']
}

/**
 * Main prompt-to-prototype generator for ProtoForge.
 * Uses the configured AI provider chain when available; otherwise the offline
 * rule-based synthesizer, and reports which one ran so the UI can say so.
 */
export async function generateSiteConfig(prompt: string, signal?: AbortSignal, options?: GenerateOptions): Promise<GenerationResult> {
  const outcome: GenerationOutcome = await generateFromEngine(prompt, signal, options)
  return {
    config: outcome.config,
    source: outcome.source === 'synthesizer' ? 'synthesizer' : 'ai',
    provider: outcome.provider,
    model: outcome.model,
    fallbackReason: outcome.fallbackReason,
    direction: outcome.direction,
    brief: outcome.brief,
    lint: outcome.lint,
    requirements: outcome.requirements,
  }
}
