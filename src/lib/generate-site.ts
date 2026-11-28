import type { BlockConfig } from '@/blocks/types'
import { generateSiteConfig as generateFromEngine, type GenerationOutcome, analyzePromptDomain } from '@/lib/ai-design-engine'
export { analyzePromptDomain }

export interface GenerationResult {
  config: SiteConfig
  source: 'ai' | 'synthesizer'
}

/**
 * Main prompt-to-prototype generator for ProtoForge.
 * Replaces static template-matching with genuine AI design reasoning.
 */
export async function generateSiteConfig(prompt: string, signal?: AbortSignal): Promise<GenerationResult> {
  const outcome: GenerationOutcome = await generateFromEngine(prompt, signal)
  return {
    config: outcome.config,
    source: outcome.source === 'gemini' ? 'ai' : 'synthesizer',
  }
}
