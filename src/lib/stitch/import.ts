/**
 * Converts a Stitch screen (HTML + Tailwind classes) into ProtoForge
 * composition sections whose elements are individually editable on the
 * canvas.
 *
 * What is converted:
 *  - layout (flex, grid, block flow, gaps, alignment, spans, positioning)
 *  - size, spacing, borders, radius, colour, opacity, shadow
 *  - typography (font family, size, weight, line height, tracking, case)
 *  - text, headings, links and buttons, images and background images,
 *    Material Symbols icons (mapped to Phosphor), form fields, dividers
 *  - mobile-first responsive classes, as ProtoForge tablet/mobile overrides
 *
 * What is preserved but not editable:
 *  - inline <svg> graphics (kept as an image of the original markup)
 *
 * What is not converted (listed in the report, original markup kept):
 *  - video, iframe, canvas, audio, object/embed (shown as a labelled placeholder)
 *  - gradients, focus/peer variants, animations, partial-side radius,
 *    asymmetric padding (approximated), inline formatting inside a sentence
 */
import type { BlockConfig, StitchImportReport, StitchUnsupportedElement, ThemeConfig } from '@/blocks/types'
import type { DesignNode, NodeKind, NodeStyle, TextLevel } from '@/lib/composition/types'
import { sanitizeNodeTree } from '@/lib/composition/validate'
import { classList, findAll, findFirst, parseHtml, textContent, type HtmlElement, type HtmlNode } from './html-parser'
import { materialToPhosphor } from './material-icons'
import { parseTailwindConfig, resolveClasses, styleAt, type ResolvedClasses, type TailwindConfig, type TwStyle } from './tailwind'

type BP = 'desktop' | 'tablet' | 'mobile'
const BPS: BP[] = ['desktop', 'tablet', 'mobile']

interface Typo {
  font?: string
  size: number
  lineHeight?: number
  lineHeightPx?: number
  weight: number
  color?: string
  textAlign?: NodeStyle['textAlign']
  transform?: NodeStyle['transform']
  letterSpacing?: number
  italic?: boolean
  decoration?: NodeStyle['decoration']
  noWrap?: boolean
}
type Inherit = Record<BP, Typo>

export interface StitchImportResult {
  blocks: BlockConfig[]
  theme: Partial<ThemeConfig>
  title?: string
  report: StitchImportReport
  fonts: string[]
}

export interface ImportOptions {
  /** Prefix for block ids, so several imported screens never clash. */
  idPrefix?: string
}

const MAX_SECTION_NODES = 380
const MAX_RAW = 4000
const MAX_SVG_DATA = 60_000

const SKIP_TAGS = new Set(['script', 'style', 'link', 'meta', 'head', 'noscript', 'template', 'title', 'base'])
const UNSUPPORTED = new Set(['video', 'iframe', 'canvas', 'audio', 'object', 'embed', 'map', 'dialog'])
const INLINE_TAGS = new Set(['span', 'strong', 'b', 'em', 'i', 'a', 'br', 'small', 'code', 'mark', 'sup', 'sub', 'u', 's', 'abbr', 'time', 'label', 'q', 'cite', 'del', 'ins', 'kbd'])
const HEADINGS: Record<string, TextLevel> = { h1: 'h1', h2: 'h2', h3: 'h3', h4: 'h4', h5: 'h4', h6: 'h4' }

const isMaterialIcon = (el: HtmlElement) => classList(el).some((c) => /^material-(symbols|icons)/.test(c))

class Converter {
  private cfg: TailwindConfig
  private source: string
  private counter = 0
  report: StitchImportReport = {
    editableNodes: 0,
    fallbackNodes: 0,
    unsupported: [],
    unmappedClasses: [],
    unmappedClassTotal: 0,
    droppedNodes: 0,
    placeholderIcons: [],
    flattenedInline: 0,
    notes: [],
  }
  private unmapped = new Map<string, number>()
  private resolved = new WeakMap<HtmlElement, ResolvedClasses>()
  private hiddenSkipped = 0

  private droppedHref = 0
  fonts = new Set<string>()

  constructor(source: string, cfg: TailwindConfig) {
    this.source = source
    this.cfg = cfg
  }

  private id(kind: string) {
    this.counter++
    return `${kind}-${this.counter.toString(36)}`
  }

  private classes(el: HtmlElement): ResolvedClasses {
    let r = this.resolved.get(el)
    if (!r) {
      r = resolveClasses(classList(el), this.cfg)
      // inline style: background-color / color / width / height that Stitch sometimes writes
      const st = el.attrs.style ?? ''
      const bg = /background-color\s*:\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))/i.exec(st)
      if (bg) r.base.background = bg[1]
      const col = /(?:^|;)\s*color\s*:\s*(#[0-9a-f]{3,8}|rgba?\([^)]*\))/i.exec(st)
      if (col) r.base.color = col[1]
      for (const u of r.unmapped) this.unmapped.set(u, (this.unmapped.get(u) ?? 0) + 1)
      this.resolved.set(el, r)
    }
    return r
  }

  private raw(el: HtmlElement) {
    const s = this.source.slice(el.start, el.end)
    return s.length > MAX_RAW ? `${s.slice(0, MAX_RAW)}\n<!-- truncated: ${s.length} characters in the original -->` : s
  }

  private unsupported(el: HtmlElement, summary: string, representation: StitchUnsupportedElement['representation']) {
    this.report.unsupported.push({ tag: el.tag, summary, rawHtml: this.raw(el), representation })
  }

  // ------------------------------------------------------------------
  // Styles
  // ------------------------------------------------------------------

  typoAt(t: TwStyle, inh: Typo): Typo {
    const out: Typo = { ...inh }
    if (t.font) out.font = t.font
    if (t.size !== undefined) {
      out.size = t.size
      // text-* sets a matching line height unless leading-* overrides it
      if (t.lineHeightPx !== undefined && t.lineHeight === undefined) {
        out.lineHeightPx = t.lineHeightPx
        out.lineHeight = undefined
      }
    }
    if (t.lineHeight !== undefined) {
      out.lineHeight = t.lineHeight
      out.lineHeightPx = undefined
    } else if (t.lineHeightPx !== undefined && t.size === undefined) {
      out.lineHeightPx = t.lineHeightPx
      out.lineHeight = undefined
    }
    if (t.weight !== undefined) out.weight = t.weight
    if (t.color) out.color = t.color
    if (t.textAlign) out.textAlign = t.textAlign
    if (t.transform) out.transform = t.transform
    if (t.letterSpacing !== undefined) out.letterSpacing = t.letterSpacing
    if (t.italic !== undefined) out.italic = t.italic
    if (t.decoration) out.decoration = t.decoration
    if (t.noWrap !== undefined) out.noWrap = t.noWrap
    return out
  }

  private childInherit(r: ResolvedClasses, inh: Inherit): Inherit {
    return {
      desktop: this.typoAt(styleAt(r, 'desktop'), inh.desktop),
      tablet: this.typoAt(styleAt(r, 'tablet'), inh.tablet),
      mobile: this.typoAt(styleAt(r, 'mobile'), inh.mobile),
    }
  }

  private typoStyle(ty: Typo): NodeStyle {
    const s: NodeStyle = {
      size: Math.round(ty.size * 10) / 10,
      weight: ty.weight,
      lineHeight: ty.lineHeight ?? (ty.lineHeightPx ? Math.round((ty.lineHeightPx / ty.size) * 100) / 100 : 1.5),
      letterSpacing: ty.letterSpacing ?? 0,
      transform: ty.transform ?? 'none',
    }
    if (ty.font) {
      s.font = ty.font
      this.fonts.add(ty.font)
    }
    if (ty.color) s.color = ty.color
    if (ty.textAlign) s.textAlign = ty.textAlign
    if (ty.italic) s.italic = true
    if (ty.decoration) s.decoration = ty.decoration
    if (ty.noWrap) s.noWrap = true
    return s
  }

  /** Box styles (no typography) for one breakpoint. */
  private boxStyle(t: TwStyle, kind: NodeKind): NodeStyle {
    const s: NodeStyle = {}
    if (t.display === 'none') s.hidden = true
    if (kind === 'stack' || kind === 'layers') {
      const flex = t.display === 'flex' || t.display === 'inline-flex'
      s.direction = flex ? (t.direction ?? 'row') : 'column'
      const gap = t.gap ?? (s.direction === 'row' ? (t.gapX ?? t.spaceX) : (t.gapY ?? t.spaceY))
      s.gap = gap ?? 0
      if (t.wrap !== undefined) s.wrap = t.wrap
      if (flex && t.align) s.align = t.align
      else if (flex) s.align = 'stretch'
      if (flex && t.justify) s.justify = t.justify
    }
    if (kind === 'grid') {
      s.columns = t.columns ?? 1
      s.gap = t.gap ?? Math.max(t.gapX ?? 0, t.gapY ?? 0)
      if (t.align) s.align = t.align
      if (t.justify) s.justify = t.justify
    }
    if (t.colSpan !== undefined) s.colSpan = t.colSpan
    if (t.rowSpan !== undefined) s.rowSpan = t.rowSpan
    if (t.order !== undefined) s.order = Math.max(-20, Math.min(20, t.order))
    if (t.alignSelf) s.alignSelf = t.alignSelf
    if (t.width) s.width = t.width
    else if (t.grow) s.width = 'full'
    if (t.maxWidth !== undefined) s.maxWidth = t.maxWidth
    if (t.minWidth !== undefined) s.minWidth = t.minWidth
    if (t.height !== undefined) s.height = t.height
    if (t.minHeight !== undefined) s.minHeight = t.minHeight
    if (t.maxHeight !== undefined) s.maxHeight = t.maxHeight
    if (t.aspectRatio) s.aspectRatio = t.aspectRatio
    if (t.pt !== undefined || t.pb !== undefined) {
      const a = t.pt ?? 0
      const b = t.pb ?? 0
      if (a === b) s.paddingY = a
      else {
        s.paddingTop = a
        s.paddingBottom = b
      }
    }
    if (t.pl !== undefined || t.pr !== undefined) {
      const a = t.pl ?? 0
      const b = t.pr ?? 0
      if (a === b) s.paddingX = a
      else {
        s.paddingLeft = a
        s.paddingRight = b
      }
    }
    if (t.mt !== undefined) s.marginTop = t.mt
    if (t.mb !== undefined) s.marginBottom = t.mb
    if (t.ml !== undefined) s.marginLeft = t.ml
    if (t.mr !== undefined) s.marginRight = t.mr
    if (t.background) s.background = t.background
    if (t.borderWidth !== undefined) {
      s.borderWidth = t.borderWidth
      const sides = t.borderSides
      if (sides && sides.size) {
        const has = (x: 'top' | 'bottom' | 'left' | 'right') => sides.has(x)
        s.borderSides =
          sides.size === 1 ? [...sides][0] : sides.size === 2 && has('top') && has('bottom') ? 'y' : sides.size === 2 && has('left') && has('right') ? 'x' : 'all'
      }
      s.borderColor = t.borderColor ?? '#e5e7eb' // Tailwind's default border colour
    } else if (t.borderColor) s.borderColor = t.borderColor
    if (t.radius !== undefined) s.radius = t.radius
    if (t.opacity !== undefined) s.opacity = t.opacity
    if (t.shadow) s.shadow = t.shadow
    if (t.overflow) s.overflow = t.overflow
    if (t.position) s.position = t.position
    for (const k of ['top', 'left', 'right', 'bottom'] as const) if (t[k] !== undefined) s[k] = t[k]
    if (t.zIndex !== undefined) s.zIndex = t.zIndex
    if (kind === 'image') {
      if (t.fit) s.fit = t.fit
      if (t.grayscale !== undefined) s.grayscale = t.grayscale
    }
    return s
  }

  /** Builds style + responsive overrides from per-breakpoint styles. */
  private responsive(node: DesignNode, perBp: Record<BP, NodeStyle>) {
    const desk = perBp.desktop
    node.style = desk
    // Properties ProtoForge adjusts automatically on small screens; Stitch's own values win.
    const STICKY: (keyof NodeStyle)[] = ['columns', 'direction', 'size', 'paddingX', 'paddingY', 'gap', 'minHeight', 'colSpan', 'rowSpan']
    const RESET: Partial<Record<keyof NodeStyle, unknown>> = {
      hidden: false, width: 'auto', height: 'auto', maxWidth: '100%', minHeight: 0, paddingX: 0, paddingY: 0, paddingTop: 0, paddingBottom: 0, paddingLeft: 0, paddingRight: 0, gap: 0,
      marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0, colSpan: 0, rowSpan: 0, columns: 1, background: 'transparent',
      borderWidth: 0, opacity: 1, shadow: 'none', top: 'auto', left: 'auto', right: 'auto', bottom: 'auto', position: 'static', aspectRatio: undefined,
    }
    const diff = (bp: NodeStyle, base: NodeStyle): NodeStyle => {
      const out: Record<string, unknown> = {}
      const keys = new Set([...Object.keys(bp), ...Object.keys(base)]) as Set<keyof NodeStyle>
      for (const k of keys) {
        const a = bp[k]
        const b = base[k]
        if (a === undefined) {
          if (b !== undefined && k in RESET && RESET[k] !== undefined) out[k] = RESET[k]
          continue
        }
        if (a !== b || (STICKY.includes(k) && node.kind !== 'icon')) out[k] = a
      }
      return out as NodeStyle
    }
    const tablet = diff(perBp.tablet, desk)
    const mobile = diff(perBp.mobile, { ...desk, ...tablet })
    if (node.kind === 'stack' && desk.direction === 'row') {
      const mobileDir = mobile.direction ?? tablet.direction ?? desk.direction
      if (mobileDir === 'row') node.style = { ...desk, stackOnMobile: false }
    }
    const r: DesignNode['responsive'] = {}
    if (Object.keys(tablet).length) r.tablet = tablet
    if (Object.keys(mobile).length) r.mobile = mobile
    if (r.tablet || r.mobile) node.responsive = r
  }

  private styled(node: DesignNode, el: HtmlElement, inh: Inherit, opts: { typo?: boolean } = {}) {
    const r = this.classes(el)
    const per = {} as Record<BP, NodeStyle>
    const childInh = opts.typo ? this.childInherit(r, inh) : undefined
    for (const bp of BPS) {
      const t = styleAt(r, bp)
      per[bp] = { ...this.boxStyle(t, node.kind), ...(childInh ? this.typoStyle(childInh[bp]) : {}) }
    }
    this.responsive(node, per)
    if (r.hover.background || r.hover.color || r.hover.borderColor || r.hover.opacity !== undefined) node.states = { hover: { ...r.hover } }
    return node
  }

  // ------------------------------------------------------------------
  // Classification helpers
  // ------------------------------------------------------------------

  private hiddenEverywhere(el: HtmlElement): boolean {
    if ('hidden' in el.attrs) return true
    const r = this.classes(el)
    if (r.flags.has('sr-only')) return true
    return BPS.every((bp) => styleAt(r, bp).display === 'none')
  }

  private isInlineOnly(el: HtmlElement): boolean {
    return el.children.every((c) => {
      if (c.type === 'text') return true
      if (SKIP_TAGS.has(c.tag)) return true
      if (!INLINE_TAGS.has(c.tag) || isMaterialIcon(c)) return false
      const d = styleAt(this.classes(c), 'desktop').display
      if (d === 'flex' || d === 'grid' || d === 'block' || d === 'inline-flex') return false
      if (this.looksLikeButton(c)) return false
      return this.isInlineOnly(c)
    })
  }

  private inlineText(el: HtmlElement, listPrefix = ''): string {
    let flattened = false
    const walk = (n: HtmlNode): string => {
      if (n.type === 'text') return n.text
      if (n.tag === 'br') return '\n'
      if (SKIP_TAGS.has(n.tag)) return ''
      if (n !== el) {
        const r = this.classes(n)
        const t = styleAt(r, 'desktop')
        if (t.color || t.weight || t.background || n.tag === 'a' || n.tag === 'strong' || n.tag === 'b' || n.tag === 'em') flattened = true
      }
      return n.children.map(walk).join('')
    }
    const text = walk(el)
      .replace(/[ \t\r\f\v\u00a0]*\n[ \t\r\f\v\u00a0]*/g, '\n')
      .replace(/[ \t\r\f\v]+/g, ' ')
      .replace(/\u00a0/g, ' ')
      .trim()
    if (flattened) this.report.flattenedInline++
    return listPrefix + text
  }

  private looksLikeButton(el: HtmlElement): boolean {
    if (el.tag === 'button' || el.attrs.role === 'button') return true
    if (el.tag !== 'a') return false
    const t = styleAt(this.classes(el), 'desktop')
    return !!(t.background && t.background !== 'transparent') || (t.borderWidth ?? 0) > 0 || ((t.pl ?? 0) > 0 && (t.pt ?? 0) > 0) || t.height !== undefined
  }

  private backgroundImage(el: HtmlElement): { url: string; overlay?: string; overlayOpacity?: number } | undefined {
    const st = el.attrs.style ?? ''
    const m = /background-image\s*:\s*([^;]+)/i.exec(st)
    if (!m) return undefined
    const url = /url\(\s*(?:&quot;|["'])?([^"')]+?)(?:&quot;|["'])?\s*\)/i.exec(m[1])
    if (!url) return undefined
    const out: { url: string; overlay?: string; overlayOpacity?: number } = { url: url[1] }
    const rgba = /rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*([\d.]+)\s*\)/g
    const alphas: { rgb: string; a: number }[] = []
    let r: RegExpExecArray | null
    while ((r = rgba.exec(m[1]))) alphas.push({ rgb: `rgb(${r[1]}, ${r[2]}, ${r[3]})`, a: parseFloat(r[4]) })
    if (alphas.length) {
      // a gradient overlay becomes a flat overlay at its average strength (gradients are not supported)
      out.overlay = alphas[alphas.length - 1].rgb
      out.overlayOpacity = Math.round((alphas.reduce((s, x) => s + x.a, 0) / alphas.length) * 100) / 100
      if (alphas.length > 1) this.report.notes.push('A gradient overlay on a background image was converted to a flat overlay.')
    }
    return out
  }

  // ------------------------------------------------------------------
  // Node builders
  // ------------------------------------------------------------------

  private textNode(el: HtmlElement, inh: Inherit, text: string, level: TextLevel, tag?: DesignNode['tag']): DesignNode {
    const node: DesignNode = { id: this.id('text'), kind: 'text', text, level, name: level.startsWith('h') ? 'Heading' : 'Text' }
    if (tag) node.tag = tag
    this.styled(node, el, inh, { typo: true })
    this.report.editableNodes++
    return node
  }

  private iconNode(el: HtmlElement, inh: Inherit): DesignNode {
    const symbol = textContent(el).trim() || el.attrs['data-icon'] || ''
    const { icon, placeholder } = materialToPhosphor(symbol)
    if (placeholder && !this.report.placeholderIcons.includes(symbol)) this.report.placeholderIcons.push(symbol)
    const node: DesignNode = { id: this.id('icon'), kind: 'icon', icon, name: `Icon ${symbol}`.trim(), alt: '' }
    const r = this.classes(el)
    const ci = this.childInherit(r, inh)
    const per = {} as Record<BP, NodeStyle>
    for (const bp of BPS) {
      const t = styleAt(r, bp)
      const box = this.boxStyle(t, 'icon')
      // Material Symbols are sized by font-size (24px default)
      const size = t.size ?? (t.width && /px$/.test(t.width) ? parseFloat(t.width) : undefined) ?? (ci[bp].size !== 16 ? ci[bp].size : 24)
      delete box.width
      delete box.height
      per[bp] = { ...box, iconSize: size, ...(ci[bp].color ? { color: ci[bp].color } : {}) }
      if (/fill/i.test(el.attrs.style ?? '') && /'FILL'\s*1/.test(el.attrs.style ?? '')) node.iconWeight = 'fill'
    }
    this.responsive(node, per)
    this.report.editableNodes++
    return node
  }

  private imageNode(el: HtmlElement, inh: Inherit, src: string, alt: string): DesignNode {
    const node: DesignNode = { id: this.id('image'), kind: 'image', src, alt, name: alt ? `Image ${alt.slice(0, 24)}` : 'Image' }
    this.styled(node, el, inh)
    const s = node.style ?? {}
    if (!s.fit) s.fit = 'cover'
    node.style = s
    this.report.editableNodes++
    return node
  }

  private svgNode(el: HtmlElement, inh: Inherit): DesignNode | null {
    let markup = this.source.slice(el.start, el.end)
    if (!/xmlns=/.test(markup)) markup = markup.replace(/^<svg/i, '<svg xmlns="http://www.w3.org/2000/svg"')
    const color = inh.desktop.color ?? '#333333'
    markup = markup.replace(/currentColor/g, color)
    const b64 = btoa(String.fromCharCode(...new TextEncoder().encode(markup)))
    if (b64.length > MAX_SVG_DATA) {
      this.unsupported(el, 'Large inline SVG graphic (too big to store); shown as a placeholder', 'placeholder')
      return this.placeholder(el, inh, 'SVG graphic')
    }
    const node: DesignNode = { id: this.id('svg'), kind: 'image', src: `data:image/svg+xml;base64,${b64}`, alt: el.attrs['aria-label'] ?? '', name: 'SVG graphic (preserved)' }
    this.styled(node, el, inh)
    const s = node.style ?? {}
    const w = parseFloat(el.attrs.width ?? '')
    const h = parseFloat(el.attrs.height ?? '')
    if (!s.width && Number.isFinite(w)) s.width = `${w}px`
    if (!s.height && Number.isFinite(h)) s.height = h
    if (!s.width && !s.height) {
      s.width = '24px'
      s.height = 24
    }
    if (!s.height && !s.aspectRatio) s.aspectRatio = '1/1'
    s.fit = 'contain'
    if (!s.background) s.background = 'transparent'
    node.style = s
    this.unsupported(el, 'Inline SVG graphic: kept as an image of the original markup (not editable as vectors)', 'svg-image')
    this.report.fallbackNodes++
    return node
  }

  private placeholder(el: HtmlElement, inh: Inherit, label: string): DesignNode {
    const node: DesignNode = { id: this.id('unsupported'), kind: 'shape', name: `Unsupported: ${label}` }
    this.styled(node, el, inh)
    const s = node.style ?? {}
    if (!s.height && !s.minHeight && !s.aspectRatio) s.minHeight = 160
    if (!s.width) s.width = 'full'
    s.background = s.background ?? 'bg3'
    node.style = s
    this.report.fallbackNodes++
    return node
  }

  private buttonNode(el: HtmlElement, inh: Inherit): DesignNode {
    const iconEl = findFirst(el, (c) => c !== el && isMaterialIcon(c))
    const textParts: string[] = []
    const walk = (n: HtmlNode) => {
      if (n.type === 'text') textParts.push(n.text)
      else if (!(n.type === 'element' && (isMaterialIcon(n) || SKIP_TAGS.has(n.tag) || n.tag === 'svg'))) n.children.forEach(walk)
    }
    walk(el)
    const text = textParts.join('').replace(/\s+/g, ' ').trim()
    const r = this.classes(el)
    const t = styleAt(r, 'desktop')
    const hasBg = !!t.background && t.background !== 'transparent'
    const hasBorder = (t.borderWidth ?? 0) > 0
    const plainLink = el.tag === 'a' && !this.looksLikeButton(el)
    const node: DesignNode = {
      id: this.id('button'),
      kind: 'button',
      text,
      name: text ? `Button ${text.slice(0, 24)}` : 'Icon button',
      variant: plainLink ? 'link' : hasBg ? 'solid' : hasBorder ? 'outline' : 'ghost',
    }
    const href = el.attrs.href
    if (href && /^(https?:\/\/|\/|#|mailto:|tel:)/.test(href)) node.href = href
    if (iconEl) {
      const { icon, placeholder } = materialToPhosphor(textContent(iconEl))
      node.icon = icon
      if (placeholder) this.report.placeholderIcons.push(textContent(iconEl).trim())
    } else if (findFirst(el, (c) => c.tag === 'svg')) {
      this.report.notes.push(`An SVG icon inside the button "${text || 'icon button'}" was not carried over.`)
    }
    this.styled(node, el, inh, { typo: true })
    // ProtoForge buttons have default padding, radius and colours; pin Stitch's values
    const s = node.style ?? {}
    if (s.paddingX === undefined && s.paddingLeft === undefined) s.paddingX = 0
    if (s.paddingY === undefined && s.paddingTop === undefined) s.paddingY = 0
    if (s.radius === undefined) s.radius = 0
    if (!s.background) s.background = 'transparent'
    if (plainLink && !s.decoration) s.decoration = 'none'
    if (s.direction) delete s.direction
    node.style = s
    this.report.editableNodes++
    return node
  }

  private inputNode(el: HtmlElement, inh: Inherit, label = ''): DesignNode {
    const type = (el.attrs.type ?? '').toLowerCase()
    if (type === 'checkbox' || type === 'radio') {
      const box: DesignNode = { id: this.id('shape'), kind: 'shape', name: type === 'radio' ? 'Radio button' : 'Checkbox' }
      this.styled(box, el, inh)
      box.style = { width: '16px', height: 16, borderWidth: 1, borderColor: inh.desktop.color ?? '#9ca3af', background: 'transparent', radius: type === 'radio' ? 'full' : 3, ...box.style }
      this.report.notes.push(`${type === 'radio' ? 'Radio buttons' : 'Checkboxes'} are drawn as shapes (ProtoForge has no checkbox element).`)
      this.report.editableNodes++
      return box
    }
    const node: DesignNode = {
      id: this.id('input'),
      kind: 'input',
      label,
      placeholder: el.attrs.placeholder ?? '',
      name: label ? `Field ${label.slice(0, 24)}` : 'Field',
      inputType: el.tag === 'textarea' ? 'textarea' : el.tag === 'select' ? 'select' : (['email', 'date', 'number', 'search'].includes(type) ? type : 'text') as DesignNode['inputType'],
    }
    if (el.tag === 'select') node.options = findAll(el, (c) => c.tag === 'option').map((o) => textContent(o).trim()).filter(Boolean).slice(0, 30)
    this.styled(node, el, inh, { typo: true })
    // The field's own box styles (height, padding, fill, border) describe the <input>, but a
    // ProtoForge input node styles its label+field wrapper; the field uses theme styling.
    const strip = (s?: NodeStyle) => {
      if (!s) return s
      for (const k of ['height', 'minHeight', 'paddingX', 'paddingY', 'paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight', 'background', 'borderWidth', 'borderColor', 'borderSides', 'radius', 'shadow'] as const) delete s[k]
      return s
    }
    strip(node.style)
    strip(node.responsive?.tablet)
    strip(node.responsive?.mobile)
    if (!this.fieldNoted) {
      this.report.notes.push('Form fields keep their label, placeholder, type and width; their box styling (height, fill, border) uses the theme field style.')
      this.fieldNoted = true
    }
    this.report.editableNodes++
    return node
  }
  private fieldNoted = false

  private tableNode(el: HtmlElement, inh: Inherit): DesignNode {
    const rows = findAll(el, (c) => c.tag === 'tr')
    const cols = Math.max(1, ...rows.map((r) => r.children.filter((c) => c.type === 'element' && (c.tag === 'td' || c.tag === 'th')).length))
    const grid: DesignNode = { id: this.id('grid'), kind: 'grid', name: 'Table', children: [] }
    this.styled(grid, el, inh)
    grid.style = { ...grid.style, columns: Math.min(12, cols), gap: 0 }
    const ci = this.childInherit(this.classes(el), inh)
    for (const row of rows) {
      const rowInh = this.childInherit(this.classes(row), ci)
      for (const cell of row.children) {
        if (cell.type !== 'element' || (cell.tag !== 'td' && cell.tag !== 'th')) continue
        const cellNode = this.isInlineOnly(cell)
          ? this.textNode(cell, rowInh, this.inlineText(cell), 'body')
          : this.container(cell, rowInh, 'stack')
        if (cell.tag === 'th' && cellNode.kind === 'text' && cellNode.style && !cellNode.style.weight) cellNode.style.weight = 700
        grid.children!.push(cellNode)
      }
    }
    this.report.notes.push('A table was converted to a grid of cells (row and column spans are not kept).')
    this.report.editableNodes++
    return grid
  }

  private container(el: HtmlElement, inh: Inherit, forceKind?: 'stack'): DesignNode {
    const r = this.classes(el)
    const desk = styleAt(r, 'desktop')
    const kind: NodeKind = forceKind ?? (desk.display === 'grid' ? 'grid' : 'stack')
    const name = el.attrs['aria-label'] || el.attrs.id || ({ header: 'Header', nav: 'Navigation', footer: 'Footer', section: 'Section', main: 'Main', aside: 'Sidebar', form: 'Form', ul: 'List', ol: 'List', article: 'Card', figure: 'Figure' } as Record<string, string>)[el.tag] || 'Group'
    const node: DesignNode = { id: this.id(kind), kind, name: name.slice(0, 60), children: [] }
    this.styled(node, el, inh)
    if (el.tag === 'a' && el.attrs.href) this.droppedHref++
    const ci = this.childInherit(r, inh)
    const blockFlow = kind === 'stack' && !(desk.display === 'flex' || desk.display === 'inline-flex')
    const listPrefix = (i: number) => {
      const cls = classList(el)
      if (cls.includes('list-disc')) return '\u2022 '
      if (cls.includes('list-decimal')) return `${i + 1}. `
      return ''
    }
    let li = 0
    for (const child of el.children) {
      if (child.type === 'text') {
        const t = child.text.replace(/\s+/g, ' ').trim()
        if (t) {
          const tn: DesignNode = { id: this.id('text'), kind: 'text', text: t, level: 'body', name: 'Text' }
          const per = {} as Record<BP, NodeStyle>
          for (const bp of BPS) per[bp] = this.typoStyle(ci[bp])
          this.responsive(tn, per)
          node.children!.push(tn)
          this.report.editableNodes++
        }
        continue
      }
      const converted = this.convert(child, ci, child.tag === 'li' ? listPrefix(li++) : '')
      // an inline-level element (span, a, inline-flex badge) only takes its content width in block flow
      const childDisplay = styleAt(this.classes(child), 'desktop').display
      const inlineLevel = childDisplay === 'inline' || childDisplay === 'inline-block' || childDisplay === 'inline-flex' || (childDisplay === undefined && INLINE_TAGS.has(child.tag))
      if (blockFlow && inlineLevel) {
        for (const c of converted) {
          if (c.style?.width) continue
          const align = ci.desktop.textAlign
          c.style = { alignSelf: align === 'center' ? 'center' : align === 'right' ? 'end' : 'start', ...c.style, width: 'fit' }
        }
      }
      for (const c of converted) {
        // inline-level children of a block container follow text-align, like in HTML
        if (blockFlow && (c.kind === 'button' || c.kind === 'icon' || (c.kind === 'image' && c.style?.width && c.style.width !== 'full'))) {
          const align = ci.desktop.textAlign
          if (align === 'center' || align === 'right') c.style = { alignSelf: align === 'center' ? 'center' : 'end', ...c.style }
          else if (!c.style?.alignSelf) c.style = { alignSelf: 'start', ...c.style }
        }
        node.children!.push(c)
      }
    }
    this.report.editableNodes++
    return node
  }

  /** Converts one element into zero or more nodes. */
  convert(el: HtmlElement, inh: Inherit, listPrefix = ''): DesignNode[] {
    if (SKIP_TAGS.has(el.tag)) return []
    if (this.hiddenEverywhere(el)) {
      this.hiddenSkipped++
      return []
    }
    if (isMaterialIcon(el)) return [this.iconNode(el, inh)]
    if (el.tag === 'svg') {
      const n = this.svgNode(el, inh)
      return n ? [n] : []
    }
    if (el.tag === 'img') {
      const src = el.attrs.src || el.attrs['data-src'] || ''
      return [this.imageNode(el, inh, src, el.attrs.alt || el.attrs['data-alt'] || '')]
    }
    if (el.tag === 'picture') {
      const img = findFirst(el, (c) => c.tag === 'img')
      return img ? [this.imageNode(img, inh, img.attrs.src || '', img.attrs.alt || '')] : []
    }
    if (el.tag === 'hr') {
      const d: DesignNode = { id: this.id('divider'), kind: 'divider', name: 'Divider' }
      this.styled(d, el, inh)
      this.report.editableNodes++
      return [d]
    }
    if (el.tag === 'input' || el.tag === 'textarea' || el.tag === 'select') return [this.inputNode(el, inh)]
    if (el.tag === 'table') return [this.tableNode(el, inh)]
    if (UNSUPPORTED.has(el.tag)) {
      if (el.tag === 'video' && el.attrs.poster) {
        this.unsupported(el, 'Video: shown as its poster image (playback is not supported)', 'placeholder')
        this.report.fallbackNodes++
        return [this.imageNode(el, inh, el.attrs.poster, 'Video poster')]
      }
      this.unsupported(el, `<${el.tag}> element: shown as a labelled placeholder; original markup kept in the import report`, 'placeholder')
      return [this.placeholder(el, inh, `<${el.tag}>`)]
    }

    // label wrapping a single field: one input node with that label
    if (el.tag === 'label' || el.tag === 'div') {
      const fields = findAll(el, (c) => c !== el && (c.tag === 'input' || c.tag === 'textarea' || c.tag === 'select'))
      if (fields.length === 1 && !['checkbox', 'radio'].includes((fields[0].attrs.type ?? '').toLowerCase())) {
        const rest = el.children.filter((c) => !(c.type === 'element' && findFirst(c, (x) => x === fields[0])))
        const restText = rest.map((c) => textContent(c)).join(' ').replace(/\s+/g, ' ').trim()
        const onlyText = rest.every((c) => c.type === 'text' || (c.type === 'element' && this.isInlineOnly(c) && !isMaterialIcon(c) && !findFirst(c, (x) => x.tag === 'img' || x.tag === 'button')))
        const fieldDirect = el.children.includes(fields[0])
        if (onlyText && fieldDirect && restText.length <= 80) {
          const node = this.inputNode(fields[0], this.childInherit(this.classes(el), inh), restText)
          // the wrapper's layout (width, margins) belongs to the field node
          const wrap = styleAt(this.classes(el), 'desktop')
          if (wrap.width && node.style) node.style.width = wrap.width
          return [node]
        }
      }
    }

    const bg = this.backgroundImage(el)
    if (bg) {
      const hasContent = el.children.some((c) => (c.type === 'text' ? c.text.trim() : !SKIP_TAGS.has(c.tag)))
      const img: DesignNode = { id: this.id('image'), kind: 'image', src: bg.url, alt: el.attrs['data-alt'] || el.attrs['aria-label'] || '', name: 'Background image' }
      if (!hasContent) {
        this.styled(img, el, inh)
        img.style = { fit: 'cover', ...img.style, ...(bg.overlay ? { overlay: bg.overlay, overlayOpacity: bg.overlayOpacity } : {}) }
        this.report.editableNodes++
        return [img]
      }
      // image behind content: layers(image, content)
      const content = this.container(el, inh)
      const layers: DesignNode = { id: this.id('layers'), kind: 'layers', name: 'Background image section', children: [] }
      const outer = content.style ?? {}
      const layerStyle: NodeStyle = {}
      for (const k of ['width', 'maxWidth', 'height', 'minHeight', 'aspectRatio', 'radius', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'colSpan', 'rowSpan', 'hidden', 'alignSelf'] as const) {
        if (outer[k] !== undefined) {
          ;(layerStyle as Record<string, unknown>)[k] = outer[k]
          if (k !== 'minHeight' && k !== 'height') delete (outer as Record<string, unknown>)[k]
        }
      }
      layers.style = layerStyle
      // absolutely placed so the photo fills the box without making it taller (CSS background behaviour)
      img.style = { fit: 'cover', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, width: 'full', height: '100%', ...(bg.overlay ? { overlay: bg.overlay, overlayOpacity: bg.overlayOpacity } : {}) }
      content.style = { ...outer, position: 'relative', zIndex: 1 }
      layers.children = [img, content]
      this.report.editableNodes += 2
      return [layers]
    }

    if (this.looksLikeButton(el) || (el.tag === 'a' && this.isInlineOnly(el) && textContent(el).trim())) {
      // an <a> or <button> wrapping block content (a whole card) stays a container
      const blockKids = el.children.some((c) => c.type === 'element' && !INLINE_TAGS.has(c.tag) && !isMaterialIcon(c) && c.tag !== 'svg')
      if (!blockKids) return [this.buttonNode(el, inh)]
    }

    const heading = HEADINGS[el.tag]
    const textTags = ['p', 'span', 'label', 'li', 'blockquote', 'small', 'strong', 'b', 'em', 'i', 'figcaption', 'dt', 'dd', 'a', 'time', 'cite', 'q', 'code', 'pre', 'div', 'td', 'th']
    if ((heading || textTags.includes(el.tag)) && this.isInlineOnly(el)) {
      const text = this.inlineText(el, listPrefix)
      if (!text) {
        // empty decorative element (a coloured bar, a dot): keep it as a shape
        const t = styleAt(this.classes(el), 'desktop')
        if (t.background || t.borderWidth) {
          const shape: DesignNode = { id: this.id('shape'), kind: 'shape', name: 'Shape' }
          this.styled(shape, el, inh)
          if (!shape.style?.background) shape.style = { ...shape.style, background: 'transparent' }
          this.report.editableNodes++
          return [shape]
        }
        return []
      }
      const tagMap: Record<string, DesignNode['tag']> = { h1: 'h1', h2: 'h2', h3: 'h3', h4: 'h4', h5: 'h4', h6: 'h4', p: 'p', span: 'span', blockquote: 'blockquote', small: 'small', li: 'p' /* the list marker is written into the text */ }
      return [this.textNode(el, inh, text, heading ?? (el.tag === 'blockquote' ? 'quote' : 'body'), tagMap[el.tag] ?? (el.tag === 'div' ? 'p' : 'span'))]
    }

    if (el.tag === 'br') return []
    const node = this.container(el, inh)
    return [this.collapse(node)]
  }

  /** Removes wrappers that add no styling, so trees stay shallow and editable. */
  private collapse(node: DesignNode): DesignNode {
    if ((node.kind !== 'stack' && node.kind !== 'grid') || node.children?.length !== 1) return node
    const s = node.style ?? {}
    const meaningful = Object.entries(s).filter(([k, v]) => !(k === 'direction' || (k === 'gap' && v === 0) || (k === 'align' && v === 'stretch') || k === 'columns' && v === 1))
    if (meaningful.length || node.responsive || node.states) return node
    const child = node.children[0]
    if (node.name && node.name !== 'Group' && (!child.name || child.name === 'Group')) child.name = node.name
    return child
  }

  finishReport() {
    const entries = [...this.unmapped.entries()].sort((a, b) => b[1] - a[1])
    this.report.unmappedClassTotal = entries.reduce((s, [, n]) => s + n, 0)
    this.report.unmappedClasses = entries.slice(0, 25).map(([cls, count]) => ({ cls, count }))
    if (this.hiddenSkipped) this.report.notes.push(`${this.hiddenSkipped} element(s) hidden at every screen size (for example screen-reader text or a closed menu) were not imported.`)

    if (this.droppedHref) this.report.notes.push(`${this.droppedHref} link(s) wrapping whole cards became groups; their link targets are listed in the original HTML snapshot.`)
    this.report.placeholderIcons = [...new Set(this.report.placeholderIcons)].filter(Boolean)
    this.report.notes = [...new Set(this.report.notes)]
  }
}

// ---------------------------------------------------------------------------
// Theme
// ---------------------------------------------------------------------------

function hexToRgb(hex: string): [number, number, number] | null {
  const m = /^#([0-9a-f]{6}|[0-9a-f]{3})(?:[0-9a-f]{2})?$/i.exec(hex.trim())
  if (!m) return null
  let h = m[1]
  if (h.length === 3) h = h.split('').map((c) => c + c).join('')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}
function mix(a: string, b: string, t: number): string {
  const x = hexToRgb(a)
  const y = hexToRgb(b)
  if (!x || !y) return a
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')
}
function luminance(hex: string): number {
  const c = hexToRgb(hex)
  if (!c) return 1
  const [r, g, b] = c.map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function buildTheme(cfg: TailwindConfig, body: TwStyle, googleFonts: string[]): Partial<ThemeConfig> {
  const c = cfg.colors
  const pick = (...names: string[]) => names.map((n) => c[n]).find((v) => v && /^#/.test(v))
  const bg = (body.background && /^#/.test(body.background) ? body.background : undefined) ??
    (cfg.dark ? pick('background-dark', 'surface-dark', 'background', 'surface') : pick('background-light', 'background', 'surface', 'surface-light')) ??
    (cfg.dark ? '#111827' : '#ffffff')
  const dark = luminance(bg) < 0.25
  const text = (body.color && /^#/.test(body.color) ? body.color : undefined) ??
    (dark ? pick('text-dark', 'on-background-dark', 'on-surface-dark', 'on-background') : pick('text-light', 'on-background', 'on-surface', 'text')) ??
    (dark ? '#f3f4f6' : '#111827')
  const accent = pick('primary', 'accent', 'brand') ?? (dark ? '#60a5fa' : '#2563eb')
  const fontSans = body.font ?? cfg.fonts.display ?? cfg.fonts.body ?? cfg.fonts.sans ?? googleFonts[0] ?? 'DM Sans'
  const fontDisplay = cfg.fonts.display ?? cfg.fonts.heading ?? cfg.fonts.headline ?? fontSans
  const radius = cfg.radius[''] ?? 4
  return {
    bg0: bg,
    bg1: mix(bg, text, 0.03),
    bg2: mix(bg, text, 0.06),
    bg3: mix(bg, text, 0.1),
    bg4: mix(bg, text, 0.15),
    bg5: mix(bg, text, 0.22),
    text0: text,
    text1: mix(text, bg, 0.18),
    text2: mix(text, bg, 0.35),
    text3: mix(text, bg, 0.5),
    accent,
    accentDim: mix(accent, dark ? '#ffffff' : '#000000', 0.15),
    borderDefault: mix(bg, text, 0.14),
    borderSubtle: mix(bg, text, 0.08),
    borderHover: mix(bg, text, 0.24),
    fontSans,
    fontDisplay,
    fontMono: cfg.fonts.mono ?? 'JetBrains Mono',
    radius,
    radiusLg: cfg.radius.lg ?? cfg.radius.xl ?? radius * 2,
    typeScale: 1.25,
    baseSize: 16,
    headingWeight: 700,
    headingCase: 'none',
    headingTracking: 0,
    headingLineHeight: 1.2,
    bodyLineHeight: 1.5,
    density: 1,
    buttonShape: 'theme',
    buttonStyle: 'solid',
    direction: 'Imported from UI UX Enhancer (Stitch)',
  }
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

function nodeCount(n: DesignNode): number {
  return 1 + (n.children ?? []).reduce((s, c) => s + nodeCount(c), 0)
}

/** Splits an oversized section into consecutive blocks so nothing is dropped. */
function splitSection(root: DesignNode): DesignNode[] {
  if (nodeCount(root) <= MAX_SECTION_NODES || !root.children || root.children.length < 2) return [root]
  const chunks: DesignNode[] = []
  let current: DesignNode[] = []
  let size = 1
  for (const child of root.children) {
    const n = nodeCount(child)
    if (current.length && size + n > MAX_SECTION_NODES) {
      chunks.push({ ...root, id: `${root.id}-${chunks.length + 1}`, children: current })
      current = []
      size = 1
    }
    current.push(child)
    size += n
  }
  if (current.length) chunks.push({ ...root, id: `${root.id}-${chunks.length + 1}`, children: current })
  return chunks.flatMap((c) => (nodeCount(c) > MAX_SECTION_NODES && c.children!.length === 1 ? splitSection(c.children![0]) : [c]))
}

export function importStitchHtml(html: string, options: ImportOptions = {}): StitchImportResult {
  const doc = parseHtml(html)
  const htmlEl = findFirst(doc, (e) => e.tag === 'html')
  const dark = htmlEl ? classList(htmlEl).includes('dark') : false
  const scripts = findAll(doc, (e) => e.tag === 'script').map((s) => textContent({ ...s, tag: 'div' }))
  const cfg = parseTailwindConfig(scripts, dark)
  const googleFonts = findAll(doc, (e) => e.tag === 'link' && /fonts\.googleapis\.com\/css/.test(e.attrs.href ?? ''))
    .flatMap((l) => [...(l.attrs.href ?? '').matchAll(/family=([^:&]+)/g)].map((m) => decodeURIComponent(m[1].replace(/\+/g, ' '))))
    .filter((f) => !/Material (Symbols|Icons)/i.test(f))
  const title = textContent(findFirst(doc, (e) => e.tag === 'title') ?? { type: 'text', text: '' }).trim() || undefined

  const body = findFirst(doc, (e) => e.tag === 'body') ?? doc
  const conv = new Converter(html, cfg)
  const bodyR = resolveClasses(classList(body), cfg)
  const bodyDesk = styleAt(bodyR, 'desktop')
  const theme = buildTheme(cfg, bodyDesk, googleFonts)

  const baseTypo: Typo = { font: theme.fontSans, size: 16, lineHeight: 1.5, weight: 400, color: theme.text0 }
  const rootInherit: Inherit = { desktop: baseTypo, tablet: baseTypo, mobile: baseTypo }
  const inherit: Inherit = {
    desktop: conv.typoAt(styleAt(bodyR, 'desktop'), rootInherit.desktop),
    tablet: conv.typoAt(styleAt(bodyR, 'tablet'), rootInherit.tablet),
    mobile: conv.typoAt(styleAt(bodyR, 'mobile'), rootInherit.mobile),
  }

  // Descend through single wrappers (a min-h-screen div, <main>) to find the sections.
  const elementKids = (e: HtmlElement) => e.children.filter((c): c is HtmlElement => c.type === 'element' && !SKIP_TAGS.has(c.tag))
  const expand = (e: HtmlElement, inh: Inherit, depth: number): { el: HtmlElement; inh: Inherit; wrapperBg?: string }[] => {
    const kids = elementKids(e)
    const out: { el: HtmlElement; inh: Inherit; wrapperBg?: string }[] = []
    for (const k of kids) {
      const kr = resolveClasses(classList(k), cfg)
      const kd = styleAt(kr, 'desktop')
      const isWrapper =
        depth < 4 &&
        (k.tag === 'main' || k.tag === 'div') &&
        elementKids(k).length > 0 &&
        elementKids(k).some((g) => ['header', 'section', 'footer', 'main', 'nav'].includes(g.tag) || elementKids(g).length > 2) &&
        !kd.columns && !(kd.display === 'flex' && (kd.direction ?? 'row') === 'row') && !k.attrs.style?.includes('background-image')
      if (isWrapper) {
        const childInh: Inherit = {
          desktop: conv.typoAt(styleAt(kr, 'desktop'), inh.desktop),
          tablet: conv.typoAt(styleAt(kr, 'tablet'), inh.tablet),
          mobile: conv.typoAt(styleAt(kr, 'mobile'), inh.mobile),
        }
        for (const x of expand(k, childInh, depth + 1)) out.push({ ...x, wrapperBg: x.wrapperBg ?? kd.background })
      } else out.push({ el: k, inh })
    }
    return out
  }
  const sections = expand(body, inherit, 0)

  const blocks: BlockConfig[] = []
  const prefix = (options.idPrefix ?? 'stitch').replace(/[^a-zA-Z0-9_-]/g, '_')
  let sectionIndex = 0
  for (const sec of sections) {
    const nodes = conv.convert(sec.el, sec.inh)
    for (const n of nodes) {
      let root = n
      if (root.kind !== 'stack' && root.kind !== 'grid' && root.kind !== 'layers') {
        root = { id: `wrap-${sectionIndex}`, kind: 'stack', name: 'Section', style: { direction: 'column', gap: 0 }, children: [root] }
      }
      if (!root.style?.background && sec.wrapperBg) root.style = { ...root.style, background: sec.wrapperBg }
      for (const part of splitSection(root)) {
        const log = { repaired: 0, notes: [] as string[] }
        const before = nodeCount(part)
        const clean = sanitizeNodeTree(part, log)
        if (!clean) continue
        const after = nodeCount(clean)
        if (after < before) conv.report.droppedNodes += before - after
        sectionIndex++
        blocks.push({ id: `${prefix}-s${sectionIndex}`, type: 'composition', variant: 'default', props: { root: clean } })
      }
    }
  }
  if (sections.length && blocks.length < sections.length) conv.report.notes.push('Some top-level elements produced no visible content and were skipped.')
  conv.finishReport()
  if (conv.report.droppedNodes) conv.report.notes.push(`${conv.report.droppedNodes} node(s) could not be kept (validation limits). The original HTML is stored with the page.`)

  return { blocks, theme, title, report: conv.report, fonts: [...new Set([theme.fontSans!, theme.fontDisplay!, ...conv.fonts])] }
}
