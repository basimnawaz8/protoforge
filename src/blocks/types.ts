export type BlockType =
  | 'navbar'
  | 'hero'
  | 'features'
  | 'pricing'
  | 'cta'
  | 'footer'
  | 'testimonials'
  | 'stats'
  | 'faq'
  | 'team'
  | 'contact'
  | 'newsletter'
  | 'logocloud'
  | 'divider'
  | 'banner'
  | 'content'
  | 'image'
  | 'video'
  | 'gallery'
  | 'dashboard-stats'
  | 'dashboard-chart'
  | 'data-table'
  | 'kanban-board'
  | 'app-sidebar'
  | 'bento-grid'
  | 'product-grid'
  | 'composition'

export type BlockVariant = string

export interface BlockConfig {
  id: string
  type: BlockType
  variant: BlockVariant
  props: Record<string, unknown>
}

export interface ThemeConfig {
  // Backgrounds
  bg0: string
  bg1: string
  bg2: string
  bg3: string
  bg4: string
  bg5: string
  // Text
  text0: string
  text1: string
  text2: string
  text3: string
  // Accent
  accent: string
  accentDim: string
  // Borders
  borderDefault: string
  borderSubtle: string
  borderHover: string
  // Fonts
  fontSans: string
  fontDisplay: string
  fontMono: string
  // Radius
  radius: number
  radiusLg: number
  // Type and shape tokens (optional; see src/lib/composition/tokens.ts)
  /** Modular type scale ratio, e.g. 1.2 (quiet) to 1.6 (dramatic). */
  typeScale?: number
  /** Body text size in px. */
  baseSize?: number
  headingWeight?: number
  headingCase?: 'none' | 'uppercase'
  /** Heading letter spacing in em (negative = tighter). */
  headingTracking?: number
  headingLineHeight?: number
  bodyLineHeight?: number
  /** Spacing multiplier for composition padding and gaps (0.7 compact to 1.4 airy). */
  density?: number
  buttonShape?: 'square' | 'theme' | 'pill'
  buttonStyle?: 'solid' | 'outline' | 'underline'
  /** Name of the design direction the layout was generated with. */
  direction?: string
}

/** An element the Stitch importer could not turn into editable nodes. */
export interface StitchUnsupportedElement {
  tag: string
  summary: string
  /** Original markup (capped), kept so nothing is silently lost. */
  rawHtml: string
  /** How it is shown on the canvas instead. */
  representation: 'svg-image' | 'placeholder' | 'skipped'
}

export interface StitchImportReport {
  editableNodes: number
  /** Nodes that preserve original content in a non-editable form (e.g. an SVG as an image). */
  fallbackNodes: number
  unsupported: StitchUnsupportedElement[]
  /** Tailwind classes with no ProtoForge equivalent, with counts (top 25). */
  unmappedClasses: { cls: string; count: number }[]
  unmappedClassTotal: number
  /** Nodes cut because a section exceeded the 400-node limit. */
  droppedNodes: number
  placeholderIcons: string[]
  /** Inline formatting (bold, links, colours inside a sentence) merged into plain text. */
  flattenedInline: number
  notes: string[]
}

/** Link between a ProtoForge page and the Stitch screen it was imported from. */
export interface StitchScreenMeta {
  projectId: string
  screenId: string
  screenName?: string
  title?: string
  deviceType?: string
  htmlFileName?: string
  screenshotFileName?: string
  /** Original Stitch HTML at import time (omitted when too large to store locally). */
  sourceHtml?: string
  sourceTruncated?: boolean
  /** SHA-256 of the remote HTML at import or last sync; used for conflict detection. */
  sourceHtmlHash: string
  importedAt: string
  prompt?: string
  report: StitchImportReport
  lastSync?: { at: string; hash: string }
  /** HTML that was on Stitch before our last overwrite, so it can be restored. */
  previousRemoteHtml?: string
}

/** Who actually produced a page. Shown in the UI; never guessed. */
export interface PageProvenance {
  engine: 'stitch' | 'gemini' | 'ai' | 'synthesizer' | 'manual'
  provider?: string
  model?: string
  prompt?: string
  at: string
  /** Set when this page came from the backup engine after the primary failed. */
  fallbackFrom?: 'stitch'
  fallbackReason?: string
}

export interface PageConfig {
  id: string
  name: string
  path: string
  blocks: BlockConfig[]
  stitchMeta?: StitchScreenMeta
  provenance?: PageProvenance
}

export interface SiteConfig {
  name: string
  pages?: PageConfig[]
  blocks: BlockConfig[]
  theme?: Partial<ThemeConfig>
  /** Stitch project this prototype is linked to (UI UX Enhancer). */
  stitch?: { projectId: string; designSystemAsset?: string }
}
