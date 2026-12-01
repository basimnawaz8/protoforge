import type { SiteConfig, BlockConfig, PageConfig, ThemeConfig } from '@/blocks/types'
import { blockMetadata } from '@/lib/block-metadata'
import { sanitizeNodeTree } from '@/lib/composition/validate'

const VALID_BLOCK_TYPES = new Set<string>(blockMetadata.map((b) => b.type))
const VARIANT_MAP = Object.fromEntries(blockMetadata.map((b) => [b.type, new Set(b.variants)]))
const OPTIONAL_COPY_KEYS = ['label', 'subtitle', 'subheadline', 'badge', 'socialProof', 'secondaryCta', 'tag']
const DEFAULT_PROPS_MAP = Object.fromEntries(blockMetadata.map((b) => [b.type, b.defaultProps]))

export interface ValidationReport {
  isValid: boolean
  repairedCount: number
  warnings: string[]
  config: SiteConfig
}

/**
 * Validates and repairs a raw JSON configuration into a strictly compliant SiteConfig.
 * Ensures the editor and React renderer never crash due to malformed AI output.
 */
export function validateAndRepairSiteConfig(raw: unknown, defaultName = 'New Prototype'): ValidationReport {
  const warnings: string[] = []
  let repairedCount = 0

  if (!raw || typeof raw !== 'object') {
    warnings.push('Input was not an object. Initialized blank layout.')
    return {
      isValid: false,
      repairedCount: 1,
      warnings,
      config: createDefaultSiteConfig(defaultName),
    }
  }

  const obj = raw as Record<string, unknown>
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim() : defaultName

  // Validate or repair blocks
  const rawBlocks = Array.isArray(obj.blocks) ? obj.blocks : []
  const rawPages = Array.isArray(obj.pages) ? obj.pages : []

  const repairedPages: PageConfig[] = []
  let allRepairedBlocks: BlockConfig[] = []

  if (rawPages.length > 0) {
    for (let i = 0; i < rawPages.length; i++) {
      const p = rawPages[i] as Record<string, unknown>
      const pageId = typeof p.id === 'string' && p.id ? p.id : `page-${i + 1}`
      const pageName = typeof p.name === 'string' && p.name ? p.name : (i === 0 ? 'Home' : `Page ${i + 1}`)
      const pagePath = typeof p.path === 'string' && p.path ? p.path : (i === 0 ? '/' : `/${pageName.toLowerCase().replace(/\s+/g, '-')}`)
      
      const pageBlocks = liftEmbeddedWidgets(Array.isArray(p.blocks) ? p.blocks : [])
      const sanitizedBlocks: BlockConfig[] = []

      for (let j = 0; j < pageBlocks.length; j++) {
        const b = pageBlocks[j]
        const { block, repaired } = sanitizeBlock(b, j)
        sanitizedBlocks.push(block)
        if (repaired) repairedCount++
      }

      repairedPages.push({
        id: pageId,
        name: pageName,
        path: pagePath,
        blocks: sanitizedBlocks,
      })
    }
    allRepairedBlocks = repairedPages[0]?.blocks || []
  } else {
    // Top-level blocks
    const liftedBlocks = liftEmbeddedWidgets(rawBlocks)
    for (let j = 0; j < liftedBlocks.length; j++) {
      const b = liftedBlocks[j]
      const { block, repaired } = sanitizeBlock(b, j)
      allRepairedBlocks.push(block)
      if (repaired) repairedCount++
    }

    // Wrap in standard Home page
    repairedPages.push({
      id: 'page-home',
      name: 'Home',
      path: '/',
      blocks: allRepairedBlocks,
    })
  }

  // Fallback if completely empty
  if (allRepairedBlocks.length === 0) {
    warnings.push('No valid blocks found in configuration. Added starter layout.')
    repairedCount++
    allRepairedBlocks = [
      {
        id: 'block-navbar-1',
        type: 'navbar',
        variant: 'default',
        props: { ...DEFAULT_PROPS_MAP['navbar'] },
      },
      {
        id: 'block-hero-1',
        type: 'hero',
        variant: 'centered',
        props: { ...DEFAULT_PROPS_MAP['hero'] },
      },
      {
        id: 'block-features-1',
        type: 'features',
        variant: 'grid',
        props: { ...DEFAULT_PROPS_MAP['features'] },
      },
      {
        id: 'block-footer-1',
        type: 'footer',
        variant: 'simple',
        props: { ...DEFAULT_PROPS_MAP['footer'] },
      },
    ]
    repairedPages[0].blocks = allRepairedBlocks
  }

  const theme = obj.theme && typeof obj.theme === 'object' ? (obj.theme as Partial<ThemeConfig>) : undefined

  return {
    isValid: repairedCount === 0,
    repairedCount,
    warnings,
    config: {
      name,
      pages: repairedPages,
      blocks: allRepairedBlocks,
      theme,
    },
  }
}

const NODE_KINDS = new Set(['stack', 'grid', 'layers', 'text', 'image', 'button', 'icon', 'shape', 'divider', 'input'])

/**
 * Models sometimes place a library widget (kanban-board, data-table, chart)
 * as a node inside a composition. The node sanitizer cannot render it and
 * would drop it, losing the main content of an app screen. Such nodes are
 * taken out of the tree and placed as their own blocks right after it.
 */
export function liftEmbeddedWidgets(rawBlocks: unknown[]): unknown[] {
  const out: unknown[] = []
  for (const rb of rawBlocks) {
    const b = rb as Record<string, unknown> | null
    const props = b && typeof b.props === 'object' && b.props ? (b.props as Record<string, unknown>) : null
    const root = props?.root ?? b?.root
    if (!b || b.type !== 'composition' || !root || typeof root !== 'object') {
      out.push(rb)
      continue
    }
    const lifted: unknown[] = []
    const strip = (n: unknown): unknown => {
      if (!n || typeof n !== 'object' || Array.isArray(n)) return n
      const o = n as Record<string, unknown>
      const kind = typeof o.kind === 'string' ? o.kind.trim().toLowerCase() : typeof o.type === 'string' ? o.type.trim().toLowerCase() : ''
      if (kind && !NODE_KINDS.has(kind) && kind !== 'composition' && VALID_BLOCK_TYPES.has(kind)) {
        const { kind: _k, type: _t, id: _id, variant, props: wprops, children: _c, style: _s, ...rest } = o
        void _k; void _t; void _id; void _c; void _s
        lifted.push({ type: kind, variant, props: wprops && typeof wprops === 'object' ? wprops : rest })
        return null
      }
      if (Array.isArray(o.children)) return { ...o, children: o.children.map(strip).filter((c) => c !== null) }
      return o
    }
    const newRoot = strip(root)
    if (lifted.length === 0) {
      out.push(rb)
      continue
    }
    out.push({ ...b, props: { ...(props ?? {}), root: newRoot } }, ...lifted)
  }
  return out
}

function sanitizeBlock(rawBlock: unknown, index: number): { block: BlockConfig; repaired: boolean } {
  let repaired = false
  if (!rawBlock || typeof rawBlock !== 'object') {
    return {
      block: {
        id: `block-features-${Date.now()}-${index}`,
        type: 'features',
        variant: 'grid',
        props: { ...DEFAULT_PROPS_MAP['features'] },
      },
      repaired: true,
    }
  }

  const b = rawBlock as Record<string, unknown>
  let type = typeof b.type === 'string' ? b.type.toLowerCase().trim() : 'content'

  if (!VALID_BLOCK_TYPES.has(type)) {
    type = 'content'
    repaired = true
  }

  const validVariants = VARIANT_MAP[type]
  let variant = typeof b.variant === 'string' ? b.variant.trim() : ''
  if (!validVariants || !validVariants.has(variant)) {
    variant = Array.from(validVariants || ['default'])[0]
    repaired = true
  }

  const id = typeof b.id === 'string' && b.id.trim() ? b.id.trim() : `block-${type}-${index + 1}`

  if (type === 'composition') {
    // Composition trees are validated node by node instead of being merged
    // with sample props (merging would leak the sample layout into AI output).
    const rawProps = b.props && typeof b.props === 'object' ? (b.props as Record<string, unknown>) : {}
    const log = { repaired: 0, notes: [] as string[] }
    const root = sanitizeNodeTree(rawProps.root ?? (b as Record<string, unknown>).root, log)
    if (!root) {
      return {
        block: { id, type: 'content', variant: 'prose', props: { body: '' } },
        repaired: true,
      }
    }
    const props: Record<string, unknown> = { root }
    if (typeof rawProps.intent === 'string') props.intent = rawProps.intent.slice(0, 300)
    return { block: { id, type: 'composition', variant: 'default', props }, repaired: repaired || log.repaired > 0 }
  }
  const defaultProps = DEFAULT_PROPS_MAP[type] || {}
  const rawProps = b.props && typeof b.props === 'object' ? (b.props as Record<string, unknown>) : {}

  // When the AI supplied its own content, do not fill optional decorative
  // copy (eyebrow labels, subtitles, badges) from the block's sample defaults;
  // that leaked generic filler like "Discover modular components..." into
  // unrelated designs.
  const aiProvided = Object.keys(rawProps).length > 0
  const mergedProps: Record<string, unknown> = { ...defaultProps }
  if (aiProvided) {
    for (const k of OPTIONAL_COPY_KEYS) {
      if (!(k in rawProps) && typeof mergedProps[k] === 'string') delete mergedProps[k]
    }
  }
  for (const [key, value] of Object.entries(rawProps)) {
    const coerced = key in defaultProps ? coerceToShape(defaultProps[key], value) : { value, changed: false }
    mergedProps[key] = coerced.value
    if (coerced.changed) repaired = true
  }

  return {
    block: {
      id,
      type: type as BlockConfig['type'],
      variant,
      props: mergedProps,
    },
    repaired,
  }
}

function textOf(v: unknown): string | undefined {
  if (typeof v === 'string') return v
  if (typeof v === 'number' || typeof v === 'boolean') return String(v)
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>
    for (const k of ['label', 'text', 'title', 'name', 'value']) {
      if (typeof o[k] === 'string' || typeof o[k] === 'number') return String(o[k])
    }
  }
  return undefined
}

/**
 * Coerces an AI-provided prop value into the shape of the block's default
 * value, e.g. Gemini often returns navbar links as [{label, href}] where the
 * block expects string[]. Values that cannot be coerced fall back to the default.
 */
export function coerceToShape(def: unknown, value: unknown): { value: unknown; changed: boolean } {
  if (value === undefined || value === null) return { value: def, changed: value === null }
  if (def === undefined || def === null) return { value, changed: false }

  if (typeof def === 'string') {
    if (typeof value === 'string') return { value, changed: false }
    const t = textOf(value)
    return t !== undefined ? { value: t, changed: true } : { value: def, changed: true }
  }
  if (typeof def === 'number') {
    if (typeof value === 'number' && Number.isFinite(value)) return { value, changed: false }
    const n = parseFloat(String(textOf(value) ?? '').replace(/[^0-9.-]/g, ''))
    return Number.isFinite(n) ? { value: n, changed: true } : { value: def, changed: true }
  }
  if (typeof def === 'boolean') {
    return typeof value === 'boolean' ? { value, changed: false } : { value: Boolean(value), changed: true }
  }
  if (Array.isArray(def)) {
    if (!Array.isArray(value)) return { value: def, changed: true }
    if (def.length === 0) return { value, changed: false }
    let changed = false
    const sample = def[0]
    const out = value
      .map((item) => {
        const r = coerceToShape(sample, item)
        if (r.changed) changed = true
        return r.value
      })
      .filter((v) => v !== undefined)
    return { value: out, changed }
  }
  if (typeof def === 'object') {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return { value: def, changed: true }
    let changed = false
    const out: Record<string, unknown> = { ...(value as Record<string, unknown>) }
    for (const [k, dv] of Object.entries(def as Record<string, unknown>)) {
      if (!(k in out)) continue
      const r = coerceToShape(dv, out[k])
      out[k] = r.value
      if (r.changed) changed = true
    }
    return { value: out, changed }
  }
  return { value, changed: false }
}

function createDefaultSiteConfig(name: string): SiteConfig {
  const blocks: BlockConfig[] = [
    {
      id: 'block-navbar-1',
      type: 'navbar',
      variant: 'default',
      props: { ...DEFAULT_PROPS_MAP['navbar'] },
    },
    {
      id: 'block-hero-1',
      type: 'hero',
      variant: 'centered',
      props: { ...DEFAULT_PROPS_MAP['hero'] },
    },
    {
      id: 'block-features-1',
      type: 'features',
      variant: 'grid',
      props: { ...DEFAULT_PROPS_MAP['features'] },
    },
    {
      id: 'block-footer-1',
      type: 'footer',
      variant: 'simple',
      props: { ...DEFAULT_PROPS_MAP['footer'] },
    },
  ]

  return {
    name,
    pages: [
      {
        id: 'page-home',
        name: 'Home',
        path: '/',
        blocks,
      },
    ],
    blocks,
  }
}
