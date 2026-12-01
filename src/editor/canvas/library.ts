import type { BlockConfig, BlockType } from '@/blocks/types'
import type { NodeKind } from '@/lib/composition/types'
import { blockMetadata } from '@/lib/block-metadata'

/**
 * Library blocks not offered for new work: they invite invented social proof
 * (testimonials, logo clouds, marketing stats) or are the generic bento
 * pattern the design policy rules out. Existing projects still render them.
 */
export const HIDDEN_LIBRARY_BLOCKS = new Set<BlockType>(['testimonials', 'logocloud', 'stats', 'bento-grid'])

export const ELEMENT_LIBRARY: { kind: NodeKind; label: string; hint: string }[] = [
  { kind: 'text', label: 'Text', hint: 'Heading, paragraph or label' },
  { kind: 'image', label: 'Image', hint: 'Photo or illustration' },
  { kind: 'button', label: 'Button', hint: 'Action or link' },
  { kind: 'input', label: 'Field', hint: 'Form input' },
  { kind: 'icon', label: 'Icon', hint: 'Phosphor icon' },
  { kind: 'stack', label: 'Stack', hint: 'Row or column of elements' },
  { kind: 'grid', label: 'Grid', hint: 'Columns' },
  { kind: 'layers', label: 'Layers', hint: 'Elements on top of each other' },
  { kind: 'divider', label: 'Divider', hint: 'Rule between content' },
  { kind: 'shape', label: 'Shape', hint: 'Block of colour' },
]

export function createBlock(type: BlockType): BlockConfig | null {
  const meta = blockMetadata.find((b) => b.type === type)
  if (!meta) return null
  const id = `block-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  if (type === 'composition') {
    // A blank section to build in, not the sample layout
    return { id, type, variant: 'default', props: { root: { id: 'section', kind: 'stack', name: 'Section', style: { paddingX: 48, paddingY: 64, gap: 16, minHeight: 160 }, children: [] } } }
  }
  return { id, type, variant: meta.variants[0], props: JSON.parse(JSON.stringify(meta.defaultProps)) }
}
