import type { DesignNode, NodeKind, NodeStyle, StateStyle, TextLevel } from './types'
import { resolveColor } from './tokens'
import { resolveIconName } from './icons'

const KINDS: NodeKind[] = ['stack', 'grid', 'layers', 'text', 'image', 'button', 'icon', 'shape', 'divider', 'input']
const LEVELS: TextLevel[] = ['display', 'h1', 'h2', 'h3', 'h4', 'lead', 'body', 'small', 'caption', 'eyebrow', 'quote']
const KIND_ALIASES: Record<string, NodeKind> = {
  row: 'stack', column: 'stack', flex: 'stack', box: 'stack', container: 'stack', section: 'stack', group: 'stack', frame: 'stack',
  heading: 'text', paragraph: 'text', label: 'text', link: 'button', cta: 'button', img: 'image', photo: 'image',
  overlay: 'layers', stackLayers: 'layers', rule: 'divider', hr: 'divider', field: 'input', textarea: 'input', select: 'input',
  rect: 'shape', block: 'shape',
}

const MAX_NODES = 400
// Imported Stitch screens nest deeper than AI-written trees; 16 keeps their structure.
const MAX_DEPTH = 16

const num = (v: unknown, lo: number, hi: number): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? parseFloat(v) : NaN
  return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : undefined
}
const str = (v: unknown, max = 2000): string | undefined => (typeof v === 'string' ? v.slice(0, max) : typeof v === 'number' ? String(v) : undefined)
const oneOf = <T extends string>(v: unknown, opts: readonly T[]): T | undefined => (typeof v === 'string' && (opts as readonly string[]).includes(v) ? (v as T) : undefined)
const color = (v: unknown): string | undefined => (typeof v === 'string' && resolveColor(v) ? v.trim() : undefined)
const lenish = (v: unknown): number | string | undefined => {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && /^(\d+(\.\d+)?(px|%|vh|vw|rem|em|ch|svh|dvh)?|auto|full|fit)$/.test(v.trim())) return v.trim()
  return undefined
}

const offset = (v: unknown): number | string | undefined => {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.max(-2000, Math.min(4000, v))
  if (typeof v === 'string' && /^-?\d+(\.\d+)?(px|%)?$/.test(v.trim())) return v.trim()
  return undefined
}

export function sanitizeStyle(raw: unknown): NodeStyle | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const s: NodeStyle = {
    direction: oneOf(r.direction, ['row', 'column'] as const),
    wrap: typeof r.wrap === 'boolean' ? r.wrap : undefined,
    gap: num(r.gap, 0, 240),
    columns: typeof r.columns === 'number' ? num(r.columns, 1, 12) : str(r.columns, 120),
    rows: str(r.rows, 120),
    align: oneOf(r.align, ['start', 'center', 'end', 'stretch', 'baseline'] as const),
    justify: oneOf(r.justify, ['start', 'center', 'end', 'between', 'around', 'evenly'] as const),
    stackOnMobile: typeof r.stackOnMobile === 'boolean' ? r.stackOnMobile : undefined,
    hidden: typeof r.hidden === 'boolean' ? r.hidden : undefined,
    colSpan: num(r.colSpan, 0, 12),
    rowSpan: num(r.rowSpan, 0, 12),
    order: num(r.order, -20, 20),
    alignSelf: oneOf(r.alignSelf, ['start', 'center', 'end', 'stretch'] as const),
    justifySelf: oneOf(r.justifySelf, ['start', 'center', 'end', 'stretch'] as const),
    width: typeof lenish(r.width) === 'string' ? (lenish(r.width) as string) : typeof r.width === 'number' ? `${r.width}px` : undefined,
    maxWidth: lenish(r.maxWidth),
    height: lenish(r.height),
    minHeight: lenish(r.minHeight),
    minWidth: lenish(r.minWidth),
    maxHeight: lenish(r.maxHeight),
    overflow: oneOf(r.overflow, ['visible', 'hidden', 'auto'] as const),
    position: oneOf(r.position, ['static', 'relative', 'absolute'] as const),
    top: offset(r.top),
    left: offset(r.left),
    right: offset(r.right),
    bottom: offset(r.bottom),
    zIndex: num(r.zIndex, -10, 100),
    aspectRatio: typeof r.aspectRatio === 'string' && /^\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?$/.test(r.aspectRatio) ? r.aspectRatio : undefined,
    paddingX: num(r.paddingX, 0, 320),
    paddingY: num(r.paddingY, 0, 400),
    paddingTop: num(r.paddingTop, 0, 400),
    paddingBottom: num(r.paddingBottom, 0, 400),
    paddingLeft: num(r.paddingLeft, 0, 320),
    paddingRight: num(r.paddingRight, 0, 320),
    marginTop: num(r.marginTop, -200, 400),
    marginBottom: num(r.marginBottom, -200, 400),
    marginLeft: r.marginLeft === 'auto' ? 'auto' : num(r.marginLeft, -200, 400),
    marginRight: r.marginRight === 'auto' ? 'auto' : num(r.marginRight, -200, 400),
    background: color(r.background),
    color: color(r.color),
    borderWidth: num(r.borderWidth, 0, 24),
    borderSides: oneOf(r.borderSides, ['all', 'top', 'bottom', 'x', 'y', 'left', 'right'] as const),
    borderColor: color(r.borderColor),
    radius: r.radius === 'theme' || r.radius === 'full' ? r.radius : num(r.radius, 0, 200),
    font: str(r.font, 60),
    size: num(r.size, 8, 240),
    weight: num(r.weight, 100, 900),
    lineHeight: num(r.lineHeight, 0.7, 3),
    letterSpacing: num(r.letterSpacing, -0.1, 0.5),
    textAlign: oneOf(r.textAlign, ['left', 'center', 'right', 'justify'] as const),
    transform: oneOf(r.transform, ['none', 'uppercase', 'lowercase', 'capitalize'] as const),
    italic: typeof r.italic === 'boolean' ? r.italic : undefined,
    decoration: oneOf(r.decoration, ['none', 'underline', 'line-through'] as const),
    measure: num(r.measure, 8, 140),
    noWrap: typeof r.noWrap === 'boolean' ? r.noWrap : undefined,
    fit: oneOf(r.fit, ['cover', 'contain', 'fill'] as const),
    focalX: num(r.focalX, 0, 100),
    focalY: num(r.focalY, 0, 100),
    overlay: color(r.overlay),
    overlayOpacity: num(r.overlayOpacity, 0, 1),
    grayscale: typeof r.grayscale === 'boolean' ? r.grayscale : undefined,
    opacity: num(r.opacity, 0, 1),
    shadow: oneOf(r.shadow, ['none', 'soft'] as const),
    iconSize: num(r.iconSize, 8, 200),
  }
  for (const k of Object.keys(s) as (keyof NodeStyle)[]) if (s[k] === undefined) delete s[k]
  return Object.keys(s).length ? s : undefined
}

function sanitizeState(raw: unknown): StateStyle | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const r = raw as Record<string, unknown>
  const s: StateStyle = { background: color(r.background), color: color(r.color), borderColor: color(r.borderColor), opacity: num(r.opacity, 0, 1) }
  for (const k of Object.keys(s) as (keyof StateStyle)[]) if (s[k] === undefined) delete s[k]
  return Object.keys(s).length ? s : undefined
}

const SAFE_URL = /^(https?:\/\/|data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,|\/)/i

export interface NodeRepairLog {
  repaired: number
  notes: string[]
}

/**
 * Validates an AI- or user-supplied node tree: known kinds only, unique ids,
 * bounded size and depth, style values whitelisted, unsafe URLs dropped and
 * icon names mapped onto the Phosphor set.
 */
export function sanitizeNodeTree(raw: unknown, log: NodeRepairLog = { repaired: 0, notes: [] }): DesignNode | undefined {
  const ids = new Set<string>()
  let count = 0

  const walk = (r: unknown, depth: number): DesignNode | undefined => {
    if (!r || typeof r !== 'object' || Array.isArray(r)) return undefined
    if (count >= MAX_NODES) {
      log.repaired++
      return undefined
    }
    count++
    const o = r as Record<string, unknown>
    let kind = typeof o.kind === 'string' ? o.kind.trim() : typeof o.type === 'string' ? o.type.trim() : ''
    if (!KINDS.includes(kind as NodeKind)) {
      const alias = KIND_ALIASES[kind] ?? KIND_ALIASES[kind.toLowerCase()]
      if (alias) kind = alias
      else {
        kind = Array.isArray(o.children) ? 'stack' : typeof o.text === 'string' ? 'text' : ''
        log.repaired++
        if (!kind) return undefined
      }
    }
    let id = typeof o.id === 'string' && o.id.trim() ? o.id.trim().slice(0, 60) : `${kind}-${count}`
    if (ids.has(id)) {
      let i = 2
      while (ids.has(`${id}-${i}`)) i++
      id = `${id}-${i}`
      log.repaired++
    }
    ids.add(id)

    const node: DesignNode = { id, kind: kind as NodeKind }
    const name = str(o.name, 60)
    if (name) node.name = name
    const style = sanitizeStyle(o.style)
    if (style) node.style = style
    if (o.responsive && typeof o.responsive === 'object') {
      const rr = o.responsive as Record<string, unknown>
      const tablet = sanitizeStyle(rr.tablet)
      const mobile = sanitizeStyle(rr.mobile)
      if (tablet || mobile) node.responsive = { ...(tablet ? { tablet } : {}), ...(mobile ? { mobile } : {}) }
    }
    if (o.states && typeof o.states === 'object') {
      const sr = o.states as Record<string, unknown>
      const states = { hover: sanitizeState(sr.hover), focus: sanitizeState(sr.focus), active: sanitizeState(sr.active) }
      if (states.hover || states.focus || states.active) node.states = Object.fromEntries(Object.entries(states).filter(([, v]) => v))
    }

    switch (node.kind) {
      case 'text': {
        node.text = str(o.text ?? o.content ?? o.label, 4000) ?? ''
        node.level = oneOf(o.level, LEVELS) ?? (o.level === 'p' ? 'body' : 'body')
        const tag = oneOf(o.tag, ['h1', 'h2', 'h3', 'h4', 'p', 'span', 'blockquote', 'small', 'li'] as const)
        if (tag) node.tag = tag
        break
      }
      case 'image': {
        // data: URLs (inline SVG preserved from imports) can be long; remote URLs stay short.
        const rawSrc = o.src ?? o.url ?? o.imageUrl
        const src = str(rawSrc, typeof rawSrc === 'string' && rawSrc.startsWith('data:image/') ? 120_000 : 4000)?.trim() ?? ''
        node.src = src && SAFE_URL.test(src) ? src : ''
        if (src && !node.src) log.repaired++
        node.alt = str(o.alt, 300) ?? ''
        break
      }
      case 'button': {
        node.text = str(o.text ?? o.label, 120) ?? 'Button'
        const v = oneOf(o.variant, ['solid', 'outline', 'ghost', 'link'] as const)
        if (v) node.variant = v
        const href = str(o.href, 500)
        if (href && /^(https?:\/\/|\/|#|mailto:|tel:)/.test(href)) node.href = href
        if (o.icon) {
          const icon = resolveIconName(o.icon)
          if (icon) node.icon = icon
        }
        if (o.disabled === true) node.disabled = true
        break
      }
      case 'icon': {
        const icon = resolveIconName(o.icon ?? o.name)
        if (!icon) {
          log.repaired++
          log.notes.push(`Unknown icon "${String(o.icon ?? '')}" removed`)
          return undefined
        }
        node.icon = icon
        const alt = str(o.alt, 120)
        if (alt) node.alt = alt
        break
      }
      case 'input': {
        node.label = str(o.label, 120) ?? ''
        node.placeholder = str(o.placeholder, 160) ?? ''
        node.inputType = oneOf(o.inputType, ['text', 'email', 'date', 'number', 'search', 'textarea', 'select'] as const) ?? 'text'
        if (Array.isArray(o.options)) node.options = o.options.map((x) => str(x, 80)).filter((x): x is string => !!x).slice(0, 30)
        if (o.disabled === true) node.disabled = true
        break
      }
    }
    if (node.kind === 'icon' || node.kind === 'button') {
      const w = oneOf(o.iconWeight, ['thin', 'light', 'regular', 'bold', 'fill', 'duotone'] as const)
      if (w) node.iconWeight = w
    }

    if (node.kind === 'stack' || node.kind === 'grid' || node.kind === 'layers') {
      if (depth >= MAX_DEPTH) {
        log.repaired++
        node.children = []
      } else {
        const kids = Array.isArray(o.children) ? o.children : []
        node.children = kids.map((c) => walk(c, depth + 1)).filter((c): c is DesignNode => !!c)
      }
    }
    return node
  }

  return walk(raw, 0)
}
