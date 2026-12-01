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

export interface PageConfig {
  id: string
  name: string
  path: string
  blocks: BlockConfig[]
}

export interface SiteConfig {
  name: string
  pages?: PageConfig[]
  blocks: BlockConfig[]
  theme?: Partial<ThemeConfig>
}
