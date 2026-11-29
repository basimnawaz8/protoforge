import type { BlockConfig } from '@/blocks/types'

export interface AppShell {
  /** app-sidebar block with variant "sidebar": rendered as a left column. */
  rail?: BlockConfig
  /** app-sidebar block with variant "bottom-tabs": pinned to the bottom. */
  tabs?: BlockConfig
  /** Everything else, in order. */
  content: BlockConfig[]
}

/**
 * Splits a page into app-shell regions so dashboards render as app screens
 * (sidebar + content, or content + bottom tab bar) instead of stacked
 * full-width sections. Only the first rail and first tab bar are lifted out.
 */
export function splitAppShell(blocks: BlockConfig[]): AppShell {
  let rail: BlockConfig | undefined
  let tabs: BlockConfig | undefined
  const content: BlockConfig[] = []
  for (const b of blocks) {
    if (b.type === 'app-sidebar' && b.variant === 'sidebar' && !rail) rail = b
    else if (b.type === 'app-sidebar' && b.variant === 'bottom-tabs' && !tabs) tabs = b
    else content.push(b)
  }
  return { rail, tabs, content }
}
