import type { BlockConfig, ThemeConfig } from '@/blocks/types'
import type { DesignNode } from '@/lib/composition/types'
import { callGeminiJsonWithFallback, getGeminiKey } from '@/lib/gemini'
import { resolveClientProviders } from '@/lib/ai-settings'
import { runProviderChain, type ProviderId } from '@/lib/ai-providers'
import { buildRefinePrompt, type RefineRequest } from '@/lib/block-refine-prompt'
import { sanitizeNodeTree } from '@/lib/composition/validate'
import { findNode, updateNode } from '@/lib/composition/tree'
import { validateAndRepairSiteConfig } from '@/lib/schema-validator'
import { lintDesign } from '@/lib/design-lint'

type Raw = Record<string, unknown>

/**
 * Sends one AI edit request:
 * 1. User-configured client providers (in priority order)
 * 2. Gemini key from .env.local (when not entered in Settings)
 * 3. Deployed server endpoint (/api/refine-block)
 * There is no offline fallback: failures surface to the user instead of canned edits.
 */
async function callRefine(req: RefineRequest, signal?: AbortSignal): Promise<{ data: Raw; model?: string; provider?: ProviderId }> {
  const providers = resolveClientProviders()
  if (providers.length > 0) {
    const result = await runProviderChain(providers, {
      user: buildRefinePrompt(req),
      temperature: 0.7,
      maxOutputTokens: 12000,
      signal,
    })
    return { data: JSON.parse(result.text) as Raw, model: result.model, provider: result.provider }
  }

  const apiKey = getGeminiKey()
  if (apiKey) {
    const { data, model } = await callGeminiJsonWithFallback<Raw>({ apiKey, userText: buildRefinePrompt(req), temperature: 0.7, maxOutputTokens: 12000, signal })
    return { data, model, provider: 'gemini' }
  }
  let res: Response
  try {
    res = await fetch('/api/refine-block', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req),
      signal,
    })
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err
    throw new Error('AI editing needs an API key. Add a provider key in Settings.')
  }
  const isJson = (res.headers.get('content-type') || '').includes('application/json')
  if (!isJson) throw new Error('AI editing needs an API key. Add a provider key in Settings.')
  const body = await res.json()
  if (!res.ok || body?.error) throw new Error(body?.error || `AI edit failed (${res.status})`)
  return {
    data: body,
    model: typeof body._model === 'string' ? body._model : undefined,
    provider: typeof body._provider === 'string' ? (body._provider as ProviderId) : undefined,
  }
}

export interface BlockEditResult {
  /** New props for the same block, or a whole replacement block. */
  updatedProps?: Record<string, unknown>
  replacementBlock?: BlockConfig
  explanation: string
  model?: string
}

/** AI edit of a whole section. Library blocks may come back rebuilt as a composition. */
export async function regenerateBlockWithAI(block: BlockConfig, instruction: string, signal?: AbortSignal, theme?: Partial<ThemeConfig>): Promise<BlockEditResult> {
  const { data, model } = await callRefine({ mode: 'block', block: { type: block.type, variant: block.variant, props: block.props }, theme: theme as Raw, instruction }, signal)
  const explanation = typeof data.explanation === 'string' ? data.explanation : `Edited the ${block.type} section.`

  const rb = data.replacementBlock as Raw | undefined
  if (rb && typeof rb === 'object') {
    const { config } = validateAndRepairSiteConfig({ blocks: [{ ...rb, id: block.id, type: 'composition' }] })
    const replacement = lintDesign(config, instruction).config.blocks[0]
    if (replacement?.type === 'composition') return { replacementBlock: replacement, explanation, model }
  }
  const up = data.updatedProps as Raw | undefined
  if (!up || typeof up !== 'object') throw new Error('The AI response did not contain an edit')
  if (block.type === 'composition') {
    const log = { repaired: 0, notes: [] as string[] }
    const root = sanitizeNodeTree(up.root, log)
    if (!root) throw new Error('The AI returned an invalid section')
    const fixed = lintDesign({ name: '', blocks: [{ ...block, props: { ...block.props, root } }] }, instruction).config.blocks[0]
    return { updatedProps: { ...block.props, root: fixed.props.root }, explanation, model }
  }
  return { updatedProps: { ...block.props, ...up }, explanation, model }
}

/** AI edit of one element inside a composition; the rest of the tree is untouched. */
export async function refineNodeWithAI(block: BlockConfig, nodeId: string, instruction: string, signal?: AbortSignal, theme?: Partial<ThemeConfig>): Promise<{ root: DesignNode; explanation: string; model?: string }> {
  const root = block.props.root as DesignNode
  const node = findNode(root, nodeId)
  if (!node) throw new Error('Selected element no longer exists')
  const { data, model } = await callRefine({ mode: 'node', node: node as unknown as Raw, theme: theme as Raw, instruction }, signal)
  const log = { repaired: 0, notes: [] as string[] }
  const updated = sanitizeNodeTree(data.updatedNode, log)
  if (!updated) throw new Error('The AI response did not contain a valid element')
  // Keep the selected element's id so selection, history and references stay stable.
  const { id: _ignored, ...rest } = updated
  void _ignored
  const nextRoot = nodeId === root.id ? { ...updated, id: root.id } : updateNode(root, nodeId, { ...rest, id: nodeId, children: updated.children, style: updated.style, responsive: updated.responsive })
  const linted = lintDesign({ name: '', blocks: [{ ...block, props: { ...block.props, root: nextRoot } }] }, instruction).config.blocks[0]
  return { root: linted.props.root as DesignNode, explanation: typeof data.explanation === 'string' ? data.explanation : 'Edited the selected element.', model }
}

const THEME_HEX = ['bg0', 'bg1', 'bg2', 'bg3', 'bg4', 'bg5', 'text0', 'text1', 'text2', 'text3', 'accent', 'accentDim', 'borderDefault', 'borderSubtle', 'borderHover']

/** AI restyle of the theme only; structure and content are untouched. */
export async function refineThemeWithAI(theme: Partial<ThemeConfig>, instruction: string, signal?: AbortSignal): Promise<{ theme: Partial<ThemeConfig>; explanation: string; model?: string }> {
  const { data, model } = await callRefine({ mode: 'theme', theme: theme as Raw, instruction }, signal)
  const t = data.theme as Raw | undefined
  if (!t || typeof t !== 'object') throw new Error('The AI response did not contain a theme')
  const next: Raw = { ...theme }
  for (const [k, v] of Object.entries(t)) {
    if (THEME_HEX.includes(k)) {
      if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) next[k] = v
    } else if (['fontDisplay', 'fontSans', 'fontMono'].includes(k)) {
      if (typeof v === 'string' && v.trim()) next[k] = v.split(',')[0].replace(/["']/g, '').trim()
    } else if (['radius', 'radiusLg', 'typeScale', 'baseSize', 'headingWeight', 'headingTracking', 'headingLineHeight', 'bodyLineHeight', 'density'].includes(k)) {
      if (typeof v === 'number' && Number.isFinite(v)) next[k] = v
    } else if (k === 'headingCase' && (v === 'none' || v === 'uppercase')) next[k] = v
    else if (k === 'buttonShape' && (v === 'square' || v === 'theme' || v === 'pill')) next[k] = v
    else if (k === 'buttonStyle' && (v === 'solid' || v === 'outline' || v === 'underline')) next[k] = v
  }
  const linted = lintDesign({ name: '', blocks: [], theme: next as Partial<ThemeConfig> }, instruction).config.theme ?? next
  return { theme: linted as Partial<ThemeConfig>, explanation: typeof data.explanation === 'string' ? data.explanation : 'Updated the theme.', model }
}
