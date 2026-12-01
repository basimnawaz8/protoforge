// No path aliases here: this file is also bundled into the Netlify function.
import { COMPOSITION_SCHEMA } from './generation-prompt'
import { PROMPT_ICON_NAMES } from './composition/icon-names'

export interface RefinableBlock {
  type: string
  variant?: string
  props: Record<string, unknown>
}

export type RefineMode = 'block' | 'node' | 'theme'

export interface RefineRequest {
  mode?: RefineMode
  block?: RefinableBlock
  /** For mode "node": the selected element's subtree. */
  node?: Record<string, unknown>
  /** Current theme, so edits stay consistent with the palette and fonts. */
  theme?: Record<string, unknown>
  instruction: string
}

const RULES = `Design rules: no gradients, glow, glass, neon, rainbow palettes, emoji, decorative dot grids, sparkle icons, heavy shadows, very large radii, fake testimonials or invented statistics, or generic marketing filler. Fonts: never Inter, Geist or Space Grotesk. Keep text specific and plain.`

const themeLine = (theme?: Record<string, unknown>) =>
  theme ? `Current theme tokens (use token names such as bg2, text1, accent in styles):\n${JSON.stringify(theme)}\n` : ''

export function buildRefinePrompt(req: RefineRequest): string {
  const mode = req.mode ?? 'block'
  if (mode === 'theme') {
    return `You are refining the visual theme of a ProtoForge design. The structure stays the same; only theme tokens change.
${themeLine(req.theme)}
User instruction: "${req.instruction}"

Return JSON: { "theme": { ...only the tokens you change... }, "explanation": "one sentence" }.
Valid tokens: bg0..bg5, text0..text3, accent, accentDim, borderDefault, borderSubtle, borderHover (all #rrggbb), fontDisplay, fontSans, fontMono (Google Fonts family names), radius, radiusLg (px), typeScale (1.1-1.75), baseSize (13-20), headingWeight (200-900), headingCase ("none"|"uppercase"), headingTracking (em), headingLineHeight, bodyLineHeight, density (0.6-1.6), buttonShape ("square"|"theme"|"pill"), buttonStyle ("solid"|"outline"|"underline").
Keep text0 at 7:1 contrast with bg0. ${RULES}
Return ONLY valid JSON.`
  }

  if (mode === 'node') {
    return `You are editing ONE element of a ProtoForge design, as structured data. Change only what the instruction asks; keep everything else (ids, text, structure) as it is unless the instruction requires otherwise.
${themeLine(req.theme)}
Node schema:
${COMPOSITION_SCHEMA}
Allowed icon names: ${PROMPT_ICON_NAMES.join(', ')}.

Selected element (with its children):
${JSON.stringify(req.node)}

User instruction: "${req.instruction}"

Return JSON: { "updatedNode": { ...the full replacement for the selected element, same "id"... }, "explanation": "one sentence on what changed" }.
Keep existing child ids for children you keep; give new children new unique ids. ${RULES}
Return ONLY valid JSON.`
  }

  const block = req.block!
  if (block.type === 'composition') {
    return `You are editing ONE section of a ProtoForge design, as structured data. Change what the instruction asks and keep the rest.
${themeLine(req.theme)}
Node schema:
${COMPOSITION_SCHEMA}
Allowed icon names: ${PROMPT_ICON_NAMES.join(', ')}.

Current section root:
${JSON.stringify(block.props.root)}

User instruction: "${req.instruction}"

Return JSON: { "updatedProps": { "root": { ...full updated root node... } }, "explanation": "one sentence" }.
${RULES}
Return ONLY valid JSON.`
  }

  return `You are editing ONE section of a ProtoForge design. It is currently a fixed library component "${block.type}" (variant "${block.variant ?? 'default'}") with properties:
${JSON.stringify(block.props)}
${themeLine(req.theme)}
User instruction: "${req.instruction}"

If the instruction only changes content (text, items, data), return { "updatedProps": { ...same property names and value types... }, "explanation": "..." }.
If it asks for a different layout, composition, typography, spacing or style that the fixed component cannot express, rebuild the section as a composition block instead and return { "replacementBlock": { "type": "composition", "variant": "default", "props": { "root": Node } }, "explanation": "..." }, keeping the same content.
Node schema:
${COMPOSITION_SCHEMA}
Allowed icon names: ${PROMPT_ICON_NAMES.join(', ')}.
${RULES}
Return ONLY valid JSON.`
}

/** Backwards-compatible helper used by older callers. */
export function buildBlockRefinePrompt(block: RefinableBlock, instruction: string): string {
  return buildRefinePrompt({ mode: 'block', block, instruction })
}
