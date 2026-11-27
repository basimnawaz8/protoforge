import type { SiteConfig, BlockConfig, PageConfig, ThemeConfig } from '@/blocks/types'
import { blockMetadata } from '@/lib/block-metadata'

const VALID_BLOCK_TYPES = new Set<string>(blockMetadata.map((b) => b.type))
const VARIANT_MAP = Object.fromEntries(blockMetadata.map((b) => [b.type, new Set(b.variants)]))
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
      
      const pageBlocks = Array.isArray(p.blocks) ? p.blocks : []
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
    for (let j = 0; j < rawBlocks.length; j++) {
      const b = rawBlocks[j]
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
  const defaultProps = DEFAULT_PROPS_MAP[type] || {}
  const rawProps = b.props && typeof b.props === 'object' ? (b.props as Record<string, unknown>) : {}

  const mergedProps = { ...defaultProps, ...rawProps }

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
