/**
 * Resolves the Tailwind utility classes Stitch emits into ProtoForge node
 * styles, per breakpoint.
 *
 * Stitch HTML is mobile-first Tailwind (base = phone, sm/md/lg = larger).
 * ProtoForge stores desktop styles plus tablet and mobile overrides, so the
 * importer asks this module for the effective style at each of the three
 * widths and stores the differences.
 *
 * Only utilities with a clear equivalent are mapped. Everything else is
 * counted in `unmapped` so the import report can say what was not carried
 * over instead of pretending it was.
 */
import { TAILWIND_PALETTE } from './tailwind-palette'

export type Display = 'flex' | 'inline-flex' | 'grid' | 'block' | 'inline' | 'inline-block' | 'none'

/** Raw resolved values before they become a NodeStyle. Numbers are px. */
export interface TwStyle {
  display?: Display
  direction?: 'row' | 'column'
  wrap?: boolean
  gap?: number
  gapX?: number
  gapY?: number
  spaceX?: number
  spaceY?: number
  columns?: number | string
  colSpan?: number
  rowSpan?: number
  order?: number
  align?: 'start' | 'center' | 'end' | 'stretch' | 'baseline'
  justify?: 'start' | 'center' | 'end' | 'between' | 'around' | 'evenly'
  alignSelf?: 'start' | 'center' | 'end' | 'stretch'
  grow?: boolean
  width?: string
  height?: string | number
  minHeight?: string | number
  maxWidth?: string | number
  minWidth?: string | number
  maxHeight?: string | number
  aspectRatio?: string
  pt?: number
  pb?: number
  pl?: number
  pr?: number
  mt?: number
  mb?: number
  ml?: number | 'auto'
  mr?: number | 'auto'
  background?: string
  color?: string
  borderWidth?: number
  borderSides?: Set<'top' | 'bottom' | 'left' | 'right'>
  borderColor?: string
  radius?: number | 'full'
  font?: string
  size?: number
  lineHeight?: number
  /** line height in px (leading-6) to convert once the font size is known */
  lineHeightPx?: number
  weight?: number
  letterSpacing?: number
  textAlign?: 'left' | 'center' | 'right' | 'justify'
  transform?: 'none' | 'uppercase' | 'lowercase' | 'capitalize'
  italic?: boolean
  decoration?: 'none' | 'underline' | 'line-through'
  opacity?: number
  shadow?: 'none' | 'soft'
  overflow?: 'visible' | 'hidden' | 'auto'
  position?: 'static' | 'relative' | 'absolute'
  top?: number | string
  left?: number | string
  right?: number | string
  bottom?: number | string
  zIndex?: number
  fit?: 'cover' | 'contain' | 'fill'
  grayscale?: boolean
  noWrap?: boolean
}

export interface HoverStyle {
  background?: string
  color?: string
  borderColor?: string
  opacity?: number
}

/** A named type size from tailwind.config fontSize, e.g. text-label-lg. */
export interface FontSizeToken {
  size: number
  lineHeightPx?: number
  lineHeight?: number
  letterSpacing?: number
  weight?: number
}

export interface TailwindConfig {
  colors: Record<string, string>
  fontSizes?: Record<string, FontSizeToken>
  spacing?: Record<string, number>
  fonts: Record<string, string>
  radius: Record<string, number>
  dark: boolean
}

export interface ResolvedClasses {
  base: TwStyle
  sm: TwStyle
  md: TwStyle
  lg: TwStyle
  xl: TwStyle
  hover: HoverStyle
  unmapped: string[]
  /** Utilities that matter for classification (sr-only, material icon...). */
  flags: Set<string>
}

/** Custom spacing names from the page's tailwind.config (e.g. p-space-md); set per resolveClasses call. */
let customSpacing: Record<string, number> = {}

const SPACING = (n: string): number | undefined => {
  if (n === 'px') return 1
  if (n in customSpacing) return customSpacing[n]
  if (/^\d+(\.\d+)?$/.test(n)) return parseFloat(n) * 4
  return undefined
}

const REM = 16
function cssLength(v: string): number | string | undefined {
  const s = v.trim().replace(/_/g, ' ')
  let m = /^(-?\d+(?:\.\d+)?)(px)?$/.exec(s)
  if (m) return parseFloat(m[1])
  m = /^(-?\d+(?:\.\d+)?)rem$/.exec(s)
  if (m) return parseFloat(m[1]) * REM
  m = /^(-?\d+(?:\.\d+)?)em$/.exec(s)
  if (m) return parseFloat(m[1]) * REM
  if (/^-?\d+(\.\d+)?(%|vh|vw|svh|dvh|ch)$/.test(s)) return s
  return undefined
}

const FONT_SIZE: Record<string, [number, number]> = {
  xs: [12, 16], sm: [14, 20], base: [16, 24], lg: [18, 28], xl: [20, 28], '2xl': [24, 32], '3xl': [30, 36], '4xl': [36, 40],
  '5xl': [48, 48], '6xl': [60, 60], '7xl': [72, 72], '8xl': [96, 96], '9xl': [128, 128],
}
const WEIGHT: Record<string, number> = { thin: 100, extralight: 200, light: 300, normal: 400, medium: 500, semibold: 600, bold: 700, extrabold: 800, black: 900 }
const LEADING: Record<string, number> = { none: 1, tight: 1.25, snug: 1.375, normal: 1.5, relaxed: 1.625, loose: 2 }
const TRACKING: Record<string, number> = { tighter: -0.05, tight: -0.025, normal: 0, wide: 0.025, wider: 0.05, widest: 0.1 }
const RADIUS: Record<string, number> = { none: 0, sm: 2, '': 4, md: 6, lg: 8, xl: 12, '2xl': 16, '3xl': 24 }
const MAX_W: Record<string, number | string> = {
  xs: 320, sm: 384, md: 448, lg: 512, xl: 576, '2xl': 672, '3xl': 768, '4xl': 896, '5xl': 1024, '6xl': 1152, '7xl': 1280,
  full: '100%', prose: '65ch', none: 'none', 'screen-sm': 640, 'screen-md': 768, 'screen-lg': 1024, 'screen-xl': 1280, 'screen-2xl': 1536,
}
const FRACTION = /^(\d+)\/(\d+)$/

function hexToRgba(hex: string, alpha: number): string {
  let h = hex.replace('#', '')
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${Math.round(alpha * 1000) / 1000})`
}

/** Resolves a colour name (palette, config or arbitrary) with optional /opacity. */
export function resolveTwColor(name: string, cfg: TailwindConfig): string | undefined {
  let alpha: number | undefined
  let base = name
  const slash = name.lastIndexOf('/')
  if (slash > 0 && !name.startsWith('[')) {
    const a = name.slice(slash + 1)
    base = name.slice(0, slash)
    const n = a.startsWith('[') ? parseFloat(a.slice(1, -1)) : parseFloat(a) / 100
    if (Number.isFinite(n)) alpha = n > 1 ? n / 100 : n
  }
  let value: string | undefined
  if (base.startsWith('[') && base.endsWith(']')) {
    const raw = base.slice(1, -1).replace(/_/g, ' ')
    if (/^#[0-9a-f]{3,8}$/i.test(raw) || /^rgba?\([\d\s.,%]+\)$/i.test(raw) || /^hsla?\([\d\s.,%deg]+\)$/i.test(raw)) value = raw
  } else if (base === 'transparent') value = 'transparent'
  else if (base === 'current' || base === 'inherit') value = undefined
  else value = cfg.colors[base] ?? TAILWIND_PALETTE[base]
  if (!value) return undefined
  if (alpha !== undefined && alpha < 1 && /^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(value)) return hexToRgba(value, alpha)
  return value
}

const isColorName = (v: string, cfg: TailwindConfig) => resolveTwColor(v, cfg) !== undefined

function setSize(prop: 'width' | 'height' | 'minHeight' | 'maxWidth' | 'minWidth' | 'maxHeight', v: string, s: TwStyle): boolean {
  if (v === 'full') {
    s[prop] = prop === 'width' ? 'full' : '100%'
    return true
  }
  if (v === 'auto') {
    if (prop === 'width') s.width = 'auto'
    else if (prop === 'height') s.height = 'auto'
    return true
  }
  if (v === 'fit' || v === 'max' || v === 'min') {
    if (prop === 'width') s.width = 'fit'
    return true
  }
  if (v === 'screen') {
    if (prop === 'width' || prop === 'maxWidth' || prop === 'minWidth') s[prop] = prop === 'width' ? 'full' : '100vw'
    else s[prop] = '100vh'
    return true
  }
  if (v === 'svh' || v === 'dvh' || v === 'lvh') {
    s[prop] = `100${v}` as string
    return true
  }
  const frac = FRACTION.exec(v)
  if (frac) {
    const pct = `${Math.round((parseInt(frac[1], 10) / parseInt(frac[2], 10)) * 10000) / 100}%`
    s[prop] = pct
    return true
  }
  if (v.startsWith('[') && v.endsWith(']')) {
    const l = cssLength(v.slice(1, -1))
    if (l === undefined) return false
    ;(s as Record<string, unknown>)[prop] = typeof l === 'number' ? (prop === 'width' ? `${l}px` : l) : l
    return true
  }
  const n = SPACING(v)
  if (n !== undefined) {
    ;(s as Record<string, unknown>)[prop] = prop === 'width' ? `${n}px` : n
    return true
  }
  return false
}

function arbitraryNum(v: string): number | undefined {
  if (v.startsWith('[') && v.endsWith(']')) {
    const l = cssLength(v.slice(1, -1))
    return typeof l === 'number' ? l : undefined
  }
  return SPACING(v)
}

/**
 * Applies one utility (without variant prefix) to a style object.
 * Returns false when the utility is not understood.
 */
function applyUtility(u: string, s: TwStyle, cfg: TailwindConfig, flags: Set<string>): boolean {
  const neg = u.startsWith('-')
  const util = neg ? u.slice(1) : u
  const sign = neg ? -1 : 1
  let m: RegExpExecArray | null

  // ----- display & flex/grid
  switch (util) {
    case 'flex': s.display = 'flex'; return true
    case 'inline-flex': s.display = 'inline-flex'; return true
    case 'grid': case 'inline-grid': s.display = 'grid'; return true
    case 'block': s.display = 'block'; return true
    case 'inline-block': s.display = 'inline-block'; return true
    case 'inline': s.display = 'inline'; return true
    case 'hidden': s.display = 'none'; return true
    case 'contents': return true
    case 'flex-row': case 'flex-row-reverse': s.direction = 'row'; return true
    case 'flex-col': case 'flex-col-reverse': s.direction = 'column'; return true
    case 'flex-wrap': case 'flex-wrap-reverse': s.wrap = true; return true
    case 'flex-nowrap': s.wrap = false; return true
    case 'flex-1': case 'grow': case 'flex-grow': case 'flex-auto': s.grow = true; return true
    case 'shrink-0': case 'flex-shrink-0': case 'flex-none': case 'shrink': case 'grow-0': case 'flex-initial': return true
    case 'items-start': s.align = 'start'; return true
    case 'items-center': s.align = 'center'; return true
    case 'items-end': s.align = 'end'; return true
    case 'items-stretch': s.align = 'stretch'; return true
    case 'items-baseline': s.align = 'baseline'; return true
    case 'justify-start': s.justify = 'start'; return true
    case 'justify-center': s.justify = 'center'; return true
    case 'justify-end': s.justify = 'end'; return true
    case 'justify-between': s.justify = 'between'; return true
    case 'justify-around': s.justify = 'around'; return true
    case 'justify-evenly': s.justify = 'evenly'; return true
    case 'self-start': s.alignSelf = 'start'; return true
    case 'self-center': s.alignSelf = 'center'; return true
    case 'self-end': s.alignSelf = 'end'; return true
    case 'self-stretch': s.alignSelf = 'stretch'; return true
    case 'place-items-center': s.align = 'center'; s.justify = 'center'; return true
    case 'container': s.maxWidth = 1280; s.width = 'full'; s.ml = 'auto'; s.mr = 'auto'; return true
    // position
    case 'relative': s.position = 'relative'; return true
    case 'absolute': s.position = 'absolute'; return true
    case 'static': s.position = 'static'; return true
    case 'fixed': case 'sticky': flags.add(util); s.position = 'relative'; return true
    case 'inset-0': s.top = 0; s.left = 0; s.right = 0; s.bottom = 0; return true
    // overflow
    case 'overflow-hidden': case 'overflow-clip': s.overflow = 'hidden'; return true
    case 'overflow-auto': case 'overflow-scroll': case 'overflow-x-auto': case 'overflow-y-auto': s.overflow = 'auto'; return true
    case 'overflow-visible': s.overflow = 'visible'; return true
    // typography
    case 'uppercase': s.transform = 'uppercase'; return true
    case 'lowercase': s.transform = 'lowercase'; return true
    case 'capitalize': s.transform = 'capitalize'; return true
    case 'normal-case': s.transform = 'none'; return true
    case 'italic': s.italic = true; return true
    case 'not-italic': s.italic = false; return true
    case 'underline': s.decoration = 'underline'; return true
    case 'line-through': s.decoration = 'line-through'; return true
    case 'no-underline': s.decoration = 'none'; return true
    case 'text-left': case 'text-start': s.textAlign = 'left'; return true
    case 'text-center': s.textAlign = 'center'; return true
    case 'text-right': case 'text-end': s.textAlign = 'right'; return true
    case 'text-justify': s.textAlign = 'justify'; return true
    case 'truncate': case 'whitespace-nowrap': s.noWrap = true; return true
    case 'whitespace-normal': s.noWrap = false; return true
    case 'antialiased': case 'subpixel-antialiased': case 'break-words': case 'text-balance': case 'text-pretty':
    case 'select-none': case 'cursor-pointer': case 'pointer-events-none': case 'transition': case 'transition-all': case 'transition-colors':
    case 'transition-transform': case 'transition-opacity': case 'transform': case 'outline-none': case 'focus:outline-none': case 'group': case 'peer':
    case 'break-all': case 'resize-none': case 'appearance-none': case 'scroll-smooth':
      return true
    // borders
    case 'border': s.borderWidth = 1; return true
    case 'border-0': s.borderWidth = 0; return true
    case 'border-2': s.borderWidth = 2; return true
    case 'border-4': s.borderWidth = 4; return true
    case 'border-8': s.borderWidth = 8; return true
    case 'border-solid': return true
    case 'border-dashed': case 'border-dotted': flags.add('border-dashed'); return false
    case 'rounded-full': s.radius = 'full'; return true
    // effects
    // Any Stitch shadow utility becomes ProtoForge's single soft shadow (large shadows are not reproduced)
    case 'shadow': case 'shadow-sm': case 'shadow-md': s.shadow = 'soft'; return true
    case 'shadow-none': s.shadow = 'none'; return true
    case 'grayscale': s.grayscale = true; return true
    case 'grayscale-0': s.grayscale = false; return true
    case 'object-cover': s.fit = 'cover'; return true
    case 'object-contain': s.fit = 'contain'; return true
    case 'object-fill': s.fit = 'fill'; return true
    case 'object-center': case 'object-top': case 'object-bottom': case 'bg-cover': case 'bg-center': case 'bg-no-repeat': case 'bg-contain': return true
    case 'aspect-square': s.aspectRatio = '1/1'; return true
    case 'aspect-video': s.aspectRatio = '16/9'; return true
    case 'sr-only': flags.add('sr-only'); return true
    case 'mx-auto': s.ml = 'auto'; s.mr = 'auto'; return true
    case 'ml-auto': s.ml = 'auto'; return true
    case 'mr-auto': s.mr = 'auto'; return true
    case 'w-full': s.width = 'full'; return true
  }

  // transition timing only affects animation, which ProtoForge does not reproduce
  if (/^(duration|ease|delay)-/.test(util)) return true
  if (/^shadow-(?:l|x|2x)/.test(util)) {
    s.shadow = 'soft'
    return true
  }
  if ((m = /^grid-cols-(\d+|none|\[.+\])$/.exec(util))) {
    const v = m[1]
    if (/^\d+$/.test(v)) s.columns = parseInt(v, 10)
    else if (v.startsWith('[')) s.columns = v.slice(1, -1).replace(/_/g, ' ')
    return true
  }
  if ((m = /^col-span-(\d+|full)$/.exec(util))) {
    s.colSpan = m[1] === 'full' ? 12 : parseInt(m[1], 10)
    return true
  }
  if ((m = /^row-span-(\d+|full)$/.exec(util))) {
    s.rowSpan = m[1] === 'full' ? 6 : parseInt(m[1], 10)
    return true
  }
  if ((m = /^order-(\d+|first|last|none)$/.exec(util))) {
    s.order = m[1] === 'first' ? -1 : m[1] === 'last' ? 99 : m[1] === 'none' ? 0 : parseInt(m[1], 10)
    return true
  }
  if ((m = /^gap-(x-|y-)?(.+)$/.exec(util))) {
    const n = arbitraryNum(m[2])
    if (n === undefined) return false
    if (m[1] === 'x-') s.gapX = n
    else if (m[1] === 'y-') s.gapY = n
    else s.gap = n
    return true
  }
  if ((m = /^space-(x|y)-(.+)$/.exec(util))) {
    if (m[2] === 'reverse') return true
    const n = arbitraryNum(m[2])
    if (n === undefined) return false
    if (m[1] === 'x') s.spaceX = n
    else s.spaceY = n
    return true
  }
  // padding / margin
  if ((m = /^(p|px|py|pt|pb|pl|pr|ps|pe)-(.+)$/.exec(util))) {
    const n = arbitraryNum(m[2])
    if (n === undefined) return false
    const k = m[1]
    if (k === 'p' || k === 'py' || k === 'pt') s.pt = n
    if (k === 'p' || k === 'py' || k === 'pb') s.pb = n
    if (k === 'p' || k === 'px' || k === 'pl' || k === 'ps') s.pl = n
    if (k === 'p' || k === 'px' || k === 'pr' || k === 'pe') s.pr = n
    return true
  }
  if ((m = /^(m|mx|my|mt|mb|ml|mr|ms|me)-(.+)$/.exec(util))) {
    const k = m[1]
    if (m[2] === 'auto') {
      if (k === 'm' || k === 'mx' || k === 'ml' || k === 'ms') s.ml = 'auto'
      if (k === 'm' || k === 'mx' || k === 'mr' || k === 'me') s.mr = 'auto'
      return true
    }
    const raw = arbitraryNum(m[2])
    if (raw === undefined) return false
    const n = raw * sign
    if (k === 'm' || k === 'my' || k === 'mt') s.mt = n
    if (k === 'm' || k === 'my' || k === 'mb') s.mb = n
    if (k === 'm' || k === 'mx' || k === 'ml' || k === 'ms') s.ml = n
    if (k === 'm' || k === 'mx' || k === 'mr' || k === 'me') s.mr = n
    return true
  }
  // sizing
  if ((m = /^size-(.+)$/.exec(util))) return setSize('width', m[1], s) && setSize('height', m[1], s)
  if ((m = /^w-(.+)$/.exec(util))) return setSize('width', m[1], s)
  if ((m = /^h-(.+)$/.exec(util))) return setSize('height', m[1], s)
  if ((m = /^min-h-(.+)$/.exec(util))) return setSize('minHeight', m[1], s)
  if ((m = /^max-h-(.+)$/.exec(util))) return setSize('maxHeight', m[1], s)
  if ((m = /^min-w-(.+)$/.exec(util))) return m[1] === '0' ? true : setSize('minWidth', m[1], s)
  if ((m = /^max-w-(.+)$/.exec(util))) {
    if (m[1] in MAX_W) {
      const v = MAX_W[m[1]]
      if (v !== 'none') s.maxWidth = v
      return true
    }
    return setSize('maxWidth', m[1], s)
  }
  if ((m = /^aspect-\[(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)\]$/.exec(util))) {
    s.aspectRatio = `${m[1]}/${m[2]}`
    return true
  }
  // offsets
  if ((m = /^(top|left|right|bottom|inset|inset-x|inset-y)-(.+)$/.exec(util))) {
    let v: number | string | undefined
    const frac = FRACTION.exec(m[2])
    if (m[2] === 'full') v = '100%'
    else if (frac) v = `${(parseInt(frac[1], 10) / parseInt(frac[2], 10)) * 100}%`
    else v = arbitraryNum(m[2])
    if (v === undefined) return false
    if (typeof v === 'number') v *= sign
    const k = m[1]
    if (k === 'top' || k === 'inset' || k === 'inset-y') s.top = v
    if (k === 'bottom' || k === 'inset' || k === 'inset-y') s.bottom = v
    if (k === 'left' || k === 'inset' || k === 'inset-x') s.left = v
    if (k === 'right' || k === 'inset' || k === 'inset-x') s.right = v
    return true
  }
  if ((m = /^z-(\d+|auto)$/.exec(util))) {
    if (m[1] !== 'auto') s.zIndex = Math.min(100, parseInt(m[1], 10) / 10)
    return true
  }
  if ((m = /^opacity-(\d+)$/.exec(util))) {
    s.opacity = parseInt(m[1], 10) / 100
    return true
  }
  // radius
  if ((m = /^rounded(?:-(t|b|l|r|tl|tr|bl|br|s|e))?(?:-(.+))?$/.exec(util))) {
    const key = m[2] ?? ''
    let r: number | 'full' | undefined
    if (key === 'full') r = 'full'
    else if (key in cfg.radius) r = cfg.radius[key]
    else if (key in RADIUS) r = RADIUS[key]
    else if (key.startsWith('[')) {
      const l = cssLength(key.slice(1, -1))
      if (typeof l === 'number') r = l
    }
    if (r === undefined) return false
    if (m[1]) flags.add('partial-radius')
    s.radius = r
    return true
  }
  // border widths per side / colour
  if ((m = /^border-(t|b|l|r|x|y)(?:-(\d+))?$/.exec(util))) {
    s.borderWidth = m[2] ? parseInt(m[2], 10) : 1
    const sides = s.borderSides ?? new Set()
    const k = m[1]
    if (k === 't' || k === 'y') sides.add('top')
    if (k === 'b' || k === 'y') sides.add('bottom')
    if (k === 'l' || k === 'x') sides.add('left')
    if (k === 'r' || k === 'x') sides.add('right')
    s.borderSides = sides
    return true
  }
  if ((m = /^border-\[(\d+)px\]$/.exec(util))) {
    s.borderWidth = parseInt(m[1], 10)
    return true
  }
  if ((m = /^border-(?:[tblrxy]-)?(.+)$/.exec(util)) && isColorName(m[1], cfg)) {
    s.borderColor = resolveTwColor(m[1], cfg)
    return true
  }
  // background
  if ((m = /^bg-(.+)$/.exec(util))) {
    if (/^(gradient|linear|radial|conic)/.test(m[1])) {
      flags.add('gradient')
      return false
    }
    const c = resolveTwColor(m[1], cfg)
    if (!c) return false
    s.background = c
    return true
  }
  // text: size, colour
  if ((m = /^text-(.+)$/.exec(util))) {
    const v = m[1]
    const [sizeKey, lh] = v.split('/')
    const token = cfg.fontSizes?.[v]
    if (token) {
      s.size = token.size
      if (token.lineHeight !== undefined) {
        s.lineHeight = token.lineHeight
        s.lineHeightPx = undefined
      } else s.lineHeightPx = token.lineHeightPx
      if (token.letterSpacing !== undefined) s.letterSpacing = token.letterSpacing
      if (token.weight !== undefined && s.weight === undefined) s.weight = token.weight
      return true
    }
    if (sizeKey in FONT_SIZE) {
      s.size = FONT_SIZE[sizeKey][0]
      s.lineHeightPx = lh ? arbitraryNum(lh) : FONT_SIZE[sizeKey][1]
      return true
    }
    if (v.startsWith('[') && v.endsWith(']')) {
      const inner = v.slice(1, -1)
      const l = cssLength(inner)
      if (typeof l === 'number') {
        s.size = l
        return true
      }
    }
    const c = resolveTwColor(v, cfg)
    if (c) {
      s.color = c
      return true
    }
    return false
  }
  if ((m = /^font-(.+)$/.exec(util))) {
    const v = m[1]
    if (v in WEIGHT) {
      s.weight = WEIGHT[v]
      return true
    }
    if (v.startsWith('[') && /^\[\d{3}\]$/.test(v)) {
      s.weight = parseInt(v.slice(1, -1), 10)
      return true
    }
    if (v in cfg.fonts) {
      s.font = cfg.fonts[v]
      return true
    }
    if (v === 'sans' || v === 'serif' || v === 'mono') {
      s.font = cfg.fonts[v] ?? (v === 'serif' ? 'Georgia' : v === 'mono' ? 'JetBrains Mono' : undefined)
      return true
    }
    if (v.startsWith('[') && v.endsWith(']')) {
      s.font = v.slice(1, -1).replace(/_/g, ' ').replace(/['"]/g, '').split(',')[0]
      return true
    }
    return false
  }
  if ((m = /^leading-(.+)$/.exec(util))) {
    if (m[1] in LEADING) {
      s.lineHeight = LEADING[m[1]]
      s.lineHeightPx = undefined
      return true
    }
    const n = arbitraryNum(m[1])
    if (n !== undefined) {
      s.lineHeightPx = n
      return true
    }
    if (/^\[\d+(\.\d+)?\]$/.test(m[1])) {
      s.lineHeight = parseFloat(m[1].slice(1, -1))
      return true
    }
    return false
  }
  if ((m = /^tracking-(.+)$/.exec(util))) {
    if (m[1] in TRACKING) {
      s.letterSpacing = TRACKING[m[1]]
      return true
    }
    const em = /^\[(-?\d*\.?\d+)em\]$/.exec(m[1])
    if (em) {
      s.letterSpacing = parseFloat(em[1])
      return true
    }
    return false
  }
  return false
}

const BREAKPOINTS = ['sm', 'md', 'lg', 'xl', '2xl'] as const

/** Resolves a class list into per-breakpoint styles. */
export function resolveClasses(classes: string[], cfg: TailwindConfig): ResolvedClasses {
  customSpacing = cfg.spacing ?? {}
  const out: ResolvedClasses = { base: {}, sm: {}, md: {}, lg: {}, xl: {}, hover: {}, unmapped: [], flags: new Set() }
  for (const raw of classes) {
    const cls = raw.replace(/^!/, '')
    const parts = cls.split(/:(?![^[]*\])/)
    const util = parts.pop()!.replace(/^!/, '')
    let target: TwStyle | null = out.base
    let hover = false
    let skip = false
    for (const v of parts) {
      if (v === 'dark') {
        if (!cfg.dark) skip = true
      } else if ((BREAKPOINTS as readonly string[]).includes(v)) target = v === '2xl' ? out.xl : out[v as 'sm' | 'md' | 'lg' | 'xl']
      else if (v === 'hover' || v === 'group-hover') hover = true
      else skip = true // focus:, active:, peer-*, placeholder:, etc.
    }
    if (skip) {
      if (!parts.includes('dark')) out.unmapped.push(raw)
      continue
    }
    if (hover) {
      const tmp: TwStyle = {}
      if (applyUtility(util, tmp, cfg, out.flags) && target === out.base) {
        if (tmp.background) out.hover.background = tmp.background
        if (tmp.color) out.hover.color = tmp.color
        if (tmp.borderColor) out.hover.borderColor = tmp.borderColor
        if (tmp.opacity !== undefined) out.hover.opacity = tmp.opacity
      }
      continue
    }
    if (!applyUtility(util, target, cfg, out.flags)) out.unmapped.push(raw)
  }
  return out
}

/** Effective style at a ProtoForge breakpoint (mobile-first cascade). */
export function styleAt(r: ResolvedClasses, bp: 'mobile' | 'tablet' | 'desktop'): TwStyle {
  const merge = (...ss: TwStyle[]) => Object.assign({}, ...ss) as TwStyle
  if (bp === 'mobile') return merge(r.base)
  if (bp === 'tablet') return merge(r.base, r.sm, r.md)
  return merge(r.base, r.sm, r.md, r.lg, r.xl)
}

// ---------------------------------------------------------------------------
// Tailwind config embedded in Stitch HTML
// ---------------------------------------------------------------------------

function braceBlock(src: string, key: string): string | undefined {
  const re = new RegExp(`["']?${key}["']?\\s*:\\s*\\{`)
  const m = re.exec(src)
  if (!m) return undefined
  let depth = 0
  for (let i = m.index + m[0].length - 1; i < src.length; i++) {
    if (src[i] === '{') depth++
    else if (src[i] === '}') {
      depth--
      if (depth === 0) return src.slice(m.index + m[0].length, i)
    }
  }
  return undefined
}

/**
 * Reads colours, font families and radii from `tailwind.config = {...}`
 * without evaluating it (it is JavaScript, and we never run page code).
 */
export function parseTailwindConfig(scripts: string[], dark: boolean): TailwindConfig {
  const cfg: TailwindConfig = { colors: {}, fonts: {}, radius: {}, dark, fontSizes: {}, spacing: {} }
  for (const src of scripts) {
    if (!/tailwind\.config/.test(src)) continue
    const colors = braceBlock(src, 'colors')
    if (colors) {
      // flat "name": "#hex" pairs
      const flat = /["']?([\w-]+)["']?\s*:\s*["'](#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))["']/g
      let m: RegExpExecArray | null
      // nested objects, e.g. primary: { DEFAULT: "#..", 600: "#.." }
      const nested = /["']?([\w-]+)["']?\s*:\s*\{([^{}]*)\}/g
      while ((m = nested.exec(colors))) {
        const group = m[1]
        let n: RegExpExecArray | null
        const inner = new RegExp(flat.source, 'g')
        while ((n = inner.exec(m[2]))) cfg.colors[n[1] === 'DEFAULT' ? group : `${group}-${n[1]}`] = n[2]
      }
      const stripped = colors.replace(nested, '')
      while ((m = flat.exec(stripped))) cfg.colors[m[1]] = m[2]
    }
    const fonts = braceBlock(src, 'fontFamily')
    if (fonts) {
      const re = /["']?([\w-]+)["']?\s*:\s*\[\s*["']([^"']+)["']/g
      let m: RegExpExecArray | null
      while ((m = re.exec(fonts))) cfg.fonts[m[1]] = m[2]
      const re2 = /["']?([\w-]+)["']?\s*:\s*["']([^"']+)["']/g
      while ((m = re2.exec(fonts))) if (!cfg.fonts[m[1]]) cfg.fonts[m[1]] = m[2].split(',')[0].replace(/['"]/g, '').trim()
    }
    // Named type scale, e.g. "label-lg": ["14px", { "lineHeight": "20px", "letterSpacing": "0.02em", "fontWeight": "600" }]
    const sizes = braceBlock(src, 'fontSize')
    if (sizes) {
      const re = /["']?([\w-]+)["']?\s*:\s*(?:\[\s*["']([^"']+)["']\s*(?:,\s*(?:\{([^}]*)\}|["']([^"']+)["']))?\s*\]|["']([^"']+)["'])/g
      let m: RegExpExecArray | null
      while ((m = re.exec(sizes))) {
        const size = cssLength(m[2] ?? m[5] ?? '')
        if (typeof size !== 'number') continue
        const tok: FontSizeToken = { size }
        const opts = m[3] ?? ''
        const lhRaw = /lineHeight["']?\s*:\s*["']?([\d.]+(?:px|rem|em)?)/.exec(opts)?.[1] ?? m[4]
        if (lhRaw) {
          if (/^[\d.]+$/.test(lhRaw)) tok.lineHeight = parseFloat(lhRaw)
          else {
            const l = cssLength(lhRaw)
            if (typeof l === 'number') tok.lineHeightPx = l
          }
        }
        const ls = /letterSpacing["']?\s*:\s*["']?(-?[\d.]+)(em|px)?/.exec(opts)
        if (ls) tok.letterSpacing = ls[2] === 'px' ? parseFloat(ls[1]) / size : parseFloat(ls[1])
        const fw = /fontWeight["']?\s*:\s*["']?(\d{3})/.exec(opts)
        if (fw) tok.weight = parseInt(fw[1], 10)
        cfg.fontSizes![m[1]] = tok
      }
    }
    const spacing = braceBlock(src, 'spacing')
    if (spacing) {
      const re = /["']?([\w-]+)["']?\s*:\s*["']([^"']+)["']/g
      let m: RegExpExecArray | null
      while ((m = re.exec(spacing))) {
        const l = cssLength(m[2])
        if (typeof l === 'number') cfg.spacing![m[1]] = l
      }
    }
    const radius = braceBlock(src, 'borderRadius')
    if (radius) {
      const re = /["']?([\w-]+)["']?\s*:\s*["']([^"']+)["']/g
      let m: RegExpExecArray | null
      while ((m = re.exec(radius))) {
        const l = m[2] === '9999px' ? undefined : cssLength(m[2])
        if (typeof l === 'number') cfg.radius[m[1] === 'DEFAULT' ? '' : m[1]] = l
      }
    }
  }
  return cfg
}
