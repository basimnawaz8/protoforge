/**
 * Composition nodes: the primitive design vocabulary the AI (and the user)
 * compose sections from. A `composition` block holds one root node; every
 * node is individually selectable and editable in the inspector.
 */

export type NodeKind =
  | 'stack' // flex container
  | 'grid' // CSS grid container
  | 'layers' // children overlap in one cell (text over image, etc.)
  | 'text'
  | 'image'
  | 'button'
  | 'icon'
  | 'shape' // decorative or structural block of colour
  | 'divider'
  | 'input'

export const CONTAINER_KINDS: NodeKind[] = ['stack', 'grid', 'layers']

/** Theme colour token names, or any #hex / rgba() value. */
export type ColorValue = string

export type TextLevel = 'display' | 'h1' | 'h2' | 'h3' | 'h4' | 'lead' | 'body' | 'small' | 'caption' | 'eyebrow' | 'quote'

export interface NodeStyle {
  // Layout (containers)
  direction?: 'row' | 'column'
  wrap?: boolean
  gap?: number
  columns?: number | string // 3 or "2fr 1fr"
  rows?: string
  align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline'
  justify?: 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'
  /** Row stacks become columns on phones unless this is false. */
  stackOnMobile?: boolean
  // Placement inside the parent
  colSpan?: number
  rowSpan?: number
  order?: number
  alignSelf?: 'start' | 'center' | 'end' | 'stretch'
  justifySelf?: 'start' | 'center' | 'end' | 'stretch'
  /** Not rendered at this breakpoint (e.g. a desktop-only navigation row). */
  hidden?: boolean
  // Size
  width?: string // 'auto' | 'full' | 'fit' | '320px' | '60%'
  maxWidth?: number | string
  height?: number | string
  minHeight?: number | string
  minWidth?: number | string
  maxHeight?: number | string
  /** Content that does not fit: shown, clipped or scrollable. */
  overflow?: 'visible' | 'hidden' | 'auto'
  // Positioning. "absolute" places the node relative to its parent container.
  position?: 'static' | 'relative' | 'absolute'
  top?: number | string
  left?: number | string
  right?: number | string
  bottom?: number | string
  zIndex?: number
  aspectRatio?: string // "4/5"
  // Spacing (px, multiplied by the theme density)
  paddingX?: number
  paddingY?: number
  /** Per-side padding; overrides paddingX/paddingY for that side (imports keep asymmetric padding). */
  paddingTop?: number
  paddingBottom?: number
  paddingLeft?: number
  paddingRight?: number
  marginTop?: number
  marginBottom?: number
  /** Horizontal margins; 'auto' centres or pushes the node. */
  marginLeft?: number | 'auto'
  marginRight?: number | 'auto'
  // Colour and borders
  background?: ColorValue
  color?: ColorValue
  borderWidth?: number
  borderSides?: 'all' | 'top' | 'bottom' | 'x' | 'y' | 'left' | 'right'
  borderColor?: ColorValue
  radius?: number | 'theme' | 'full'
  // Typography
  font?: 'display' | 'sans' | 'mono' | string
  size?: number
  weight?: number
  lineHeight?: number
  letterSpacing?: number // em
  textAlign?: 'left' | 'center' | 'right' | 'justify'
  transform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize'
  italic?: boolean
  decoration?: 'none' | 'underline' | 'line-through'
  measure?: number // max line length in ch
  /** Keep text on one line (white-space: nowrap). */
  noWrap?: boolean
  // Image
  fit?: 'cover' | 'contain' | 'fill'
  focalX?: number // 0-100
  focalY?: number // 0-100
  overlay?: ColorValue
  overlayOpacity?: number // 0-1
  grayscale?: boolean
  // Effects
  opacity?: number // 0-1
  shadow?: 'none' | 'soft'
  // Icon
  iconSize?: number
}

export interface StateStyle {
  background?: ColorValue
  color?: ColorValue
  borderColor?: ColorValue
  opacity?: number
}

export interface DesignNode {
  id: string
  kind: NodeKind
  /** Human name shown in the layers tree. */
  name?: string
  // Content
  text?: string
  level?: TextLevel
  tag?: 'h1' | 'h2' | 'h3' | 'h4' | 'p' | 'span' | 'blockquote' | 'small' | 'li'
  src?: string
  alt?: string
  icon?: string
  iconWeight?: 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone'
  variant?: 'solid' | 'outline' | 'ghost' | 'link' // buttons
  href?: string
  placeholder?: string
  inputType?: 'text' | 'email' | 'date' | 'number' | 'search' | 'textarea' | 'select'
  options?: string[]
  label?: string
  disabled?: boolean
  // Style
  style?: NodeStyle
  responsive?: { tablet?: NodeStyle; mobile?: NodeStyle }
  states?: { hover?: StateStyle; focus?: StateStyle; active?: StateStyle }
  children?: DesignNode[]
}

export type Breakpoint = 'desktop' | 'tablet' | 'mobile'

export const COLOR_TOKENS = [
  'bg0', 'bg1', 'bg2', 'bg3', 'bg4', 'bg5',
  'text0', 'text1', 'text2', 'text3',
  'accent', 'accentDim', 'onAccent',
  'borderDefault', 'borderSubtle', 'transparent',
] as const
