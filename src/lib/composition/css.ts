import type { ThemeConfig } from '@/blocks/types'
import type { DesignNode, NodeStyle, StateStyle } from './types'
import { isHeading, levelSize, resolveColor, resolveFont, typeTokens, type TypeTokens } from './tokens'

/** Container query breakpoints (the canvas and exports are CSS containers). */
export const TABLET_MAX = 1023
export const MOBILE_MAX = 639

const san = (s: string) => s.replace(/[^a-zA-Z0-9_-]/g, '_')

export function hasOverlay(node: DesignNode): boolean {
  return node.kind === 'image' && !!resolveColor(node.style?.overlay)
}

export function nodeClass(blockId: string, nodeId: string): string {
  return `pf-${san(blockId)}__${san(nodeId)}`
}

const JUSTIFY: Record<string, string> = {
  start: 'flex-start', center: 'center', end: 'flex-end', between: 'space-between', around: 'space-around', evenly: 'space-evenly',
}
const ALIGN: Record<string, string> = { start: 'flex-start', center: 'center', end: 'flex-end', stretch: 'stretch', baseline: 'baseline' }

/** The display value each kind uses, restored when a breakpoint un-hides a node. */
const KIND_DISPLAY: Record<string, string> = {
  stack: 'flex', grid: 'grid', layers: 'grid', text: 'block', image: 'block', button: 'inline-flex', icon: 'inline-flex', shape: 'block', divider: 'block', input: 'flex',
}

const px = (n: number) => `${Math.round(n * 100) / 100}px`
const len = (v: number | string | undefined): string | undefined => {
  if (v === undefined || v === null || v === '') return undefined
  if (typeof v === 'number') return Number.isFinite(v) ? px(v) : undefined
  const s = String(v).trim()
  if (/^-?\d+(\.\d+)?$/.test(s)) return `${s}px`
  if (/^-?\d+(\.\d+)?(px|%|vh|vw|rem|em|ch|svh|dvh)$/.test(s)) return s
  if (s === 'auto' || s === 'fit-content' || s === 'max-content' || s === 'min-content') return s
  return undefined
}

function gridTemplate(cols: number | string | undefined): string | undefined {
  if (cols === undefined) return undefined
  if (typeof cols === 'number') return cols > 0 ? `repeat(${Math.min(12, Math.round(cols))}, minmax(0, 1fr))` : undefined
  const s = String(cols).trim()
  if (/^\d+$/.test(s)) return gridTemplate(parseInt(s, 10))
  // allow fr / px / % / auto / minmax tracks only
  if (/^(\s*(\d+(\.\d+)?(fr|px|%)|auto|minmax\(\s*[\d.]+(px|%|fr)?\s*,\s*[\d.]+(fr|px|%)\s*\))\s*)+$/.test(s)) return s
  return undefined
}

function trackCount(cols: number | string | undefined): number {
  if (cols === undefined) return 1
  if (typeof cols === 'number') return cols
  const s = String(cols).trim()
  if (/^\d+$/.test(s)) return parseInt(s, 10)
  return s.split(/\s+(?![^(]*\))/).filter(Boolean).length
}

function radiusOf(r: NodeStyle['radius'] | undefined): string | undefined {
  if (r === undefined) return undefined
  if (r === 'theme') return 'var(--radius-default)'
  if (r === 'full') return '9999px'
  return typeof r === 'number' ? px(Math.max(0, r)) : undefined
}

/** Declarations for a style object (no kind defaults). */
function styleDecls(s: NodeStyle, node: DesignNode, tokens: TypeTokens): string[] {
  const d: string[] = []
  const k = (p: string, v: string | undefined) => {
    if (v !== undefined && v !== '') d.push(`${p}:${v}`)
  }
  const dens = tokens.density
  if (node.kind === 'stack' || node.kind === 'grid' || node.kind === 'layers') {
    if (s.direction) k('flex-direction', s.direction === 'row' ? 'row' : 'column')
    if (s.wrap !== undefined) k('flex-wrap', s.wrap ? 'wrap' : 'nowrap')
    if (s.gap !== undefined) k('gap', px(s.gap * dens))
    if (node.kind === 'grid') {
      k('grid-template-columns', gridTemplate(s.columns))
      if (s.rows && /^[\w\s().,%-]+$/.test(s.rows)) k('grid-template-rows', s.rows)
    }
    if (s.align) k('align-items', ALIGN[s.align])
    if (s.justify) k(node.kind === 'grid' ? 'justify-content' : 'justify-content', JUSTIFY[s.justify])
  }
  if (s.colSpan !== undefined) k('grid-column', s.colSpan > 0 ? `span ${Math.min(12, Math.round(s.colSpan))}` : 'auto')
  if (s.rowSpan !== undefined) k('grid-row', s.rowSpan > 0 ? `span ${Math.min(12, Math.round(s.rowSpan))}` : 'auto')
  if (s.order !== undefined) k('order', String(Math.round(s.order)))
  if (s.alignSelf) k('align-self', ALIGN[s.alignSelf])
  if (s.justifySelf) k('justify-self', ALIGN[s.justifySelf] === 'flex-start' ? 'start' : ALIGN[s.justifySelf] === 'flex-end' ? 'end' : ALIGN[s.justifySelf])

  if (s.width !== undefined) {
    const w = s.width === 'full' ? '100%' : s.width === 'fit' ? 'fit-content' : len(s.width)
    k('width', w)
  }
  if (s.maxWidth !== undefined) k('max-width', typeof s.maxWidth === 'number' ? px(s.maxWidth) : len(s.maxWidth))
  if (s.height !== undefined) k('height', len(s.height))
  if (s.minHeight !== undefined) k('min-height', len(s.minHeight))
  if (s.minWidth !== undefined) k('min-width', len(s.minWidth))
  if (s.maxHeight !== undefined) k('max-height', len(s.maxHeight))
  if (s.overflow) k('overflow', s.overflow)
  if (s.position) k('position', s.position)
  for (const side of ['top', 'left', 'right', 'bottom'] as const) if (s[side] !== undefined) k(side, len(s[side]))
  if (s.zIndex !== undefined) k('z-index', String(Math.round(Math.max(-10, Math.min(100, s.zIndex)))))
  if (s.aspectRatio && /^\d+(\.\d+)?\s*\/\s*\d+(\.\d+)?$/.test(s.aspectRatio)) k('aspect-ratio', s.aspectRatio.replace(/\s/g, ''))

  if (s.paddingY !== undefined) {
    k('padding-top', px(s.paddingY * dens))
    k('padding-bottom', px(s.paddingY * dens))
  }
  if (s.paddingX !== undefined) {
    k('padding-left', px(s.paddingX * dens))
    k('padding-right', px(s.paddingX * dens))
  }
  if (s.paddingTop !== undefined) k('padding-top', px(s.paddingTop * dens))
  if (s.paddingBottom !== undefined) k('padding-bottom', px(s.paddingBottom * dens))
  if (s.paddingLeft !== undefined) k('padding-left', px(s.paddingLeft * dens))
  if (s.paddingRight !== undefined) k('padding-right', px(s.paddingRight * dens))
  if (s.marginTop !== undefined) k('margin-top', px(s.marginTop * dens))
  if (s.marginBottom !== undefined) k('margin-bottom', px(s.marginBottom * dens))
  if (s.marginLeft !== undefined) k('margin-left', s.marginLeft === 'auto' ? 'auto' : px(s.marginLeft * dens))
  if (s.marginRight !== undefined) k('margin-right', s.marginRight === 'auto' ? 'auto' : px(s.marginRight * dens))

  if (s.background !== undefined) k('background-color', resolveColor(s.background))
  if (s.color !== undefined) k('color', resolveColor(s.color))
  if (s.borderWidth !== undefined) {
    const bw = px(Math.max(0, s.borderWidth))
    const sides = s.borderSides ?? 'all'
    const set = (side: string) => k(`border-${side}-width`, bw)
    d.push('border-width:0')
    d.push('border-style:solid')
    if (sides === 'all') d.push(`border-width:${bw}`)
    if (sides === 'top' || sides === 'y') set('top')
    if (sides === 'bottom' || sides === 'y') set('bottom')
    if (sides === 'left' || sides === 'x') set('left')
    if (sides === 'right' || sides === 'x') set('right')
  }
  if (s.borderColor !== undefined) k('border-color', resolveColor(s.borderColor))
  if (s.radius !== undefined) k('border-radius', radiusOf(s.radius))

  if (s.font !== undefined) k('font-family', resolveFont(s.font))
  if (s.size !== undefined) k('font-size', px(Math.max(8, Math.min(240, s.size))))
  if (s.weight !== undefined) k('font-weight', String(Math.round(Math.min(900, Math.max(100, s.weight)) / 100) * 100))
  if (s.lineHeight !== undefined) k('line-height', String(Math.min(3, Math.max(0.7, s.lineHeight))))
  if (s.letterSpacing !== undefined) k('letter-spacing', `${Math.min(0.5, Math.max(-0.1, s.letterSpacing))}em`)
  if (s.textAlign) k('text-align', s.textAlign)
  if (s.transform) k('text-transform', s.transform)
  if (s.italic !== undefined) k('font-style', s.italic ? 'italic' : 'normal')
  if (s.decoration) k('text-decoration', s.decoration)
  if (s.measure !== undefined) k('max-width', `${Math.max(10, s.measure)}ch`)
  if (s.noWrap !== undefined) k('white-space', s.noWrap ? 'nowrap' : node.kind === 'text' ? 'pre-line' : 'normal')

  if (node.kind === 'image') {
    if (s.fit) k('object-fit', s.fit)
    if (s.focalX !== undefined || s.focalY !== undefined) k('object-position', `${s.focalX ?? 50}% ${s.focalY ?? 50}%`)
    if (s.grayscale !== undefined) k('filter', s.grayscale ? 'grayscale(1)' : 'none')
  }
  if (node.kind === 'icon' && s.iconSize !== undefined) {
    k('width', px(s.iconSize))
    k('height', px(s.iconSize))
  }
  if (s.opacity !== undefined) k('opacity', String(Math.min(1, Math.max(0, s.opacity))))
  if (s.hidden === true) k('display', 'none')
  else if (s.hidden === false) k('display', KIND_DISPLAY[node.kind] ?? 'block')
  if (s.shadow) k('box-shadow', s.shadow === 'soft' ? '0 1px 2px rgba(0,0,0,.06), 0 8px 24px rgba(0,0,0,.08)' : 'none')
  return d
}

/** Defaults that depend on the node kind and the theme's type tokens. */
function kindDecls(node: DesignNode, tokens: TypeTokens, parentKind?: string): string[] {
  const d: string[] = ['box-sizing:border-box', 'min-width:0']
  switch (node.kind) {
    case 'stack':
      // relative so absolutely positioned children are placed inside it
      d.push('display:flex', 'flex-direction:column', 'position:relative')
      break
    case 'grid':
      d.push('display:grid', 'position:relative')
      break
    case 'layers':
      d.push('display:grid', 'grid-template-columns:minmax(0,1fr)', 'position:relative', 'overflow:hidden')
      break
    case 'text': {
      const level = node.level ?? 'body'
      const heading = isHeading(level) || level === 'quote'
      d.push('margin:0', 'white-space:pre-line', 'overflow-wrap:anywhere')
      d.push(`font-size:${px(levelSize(level, tokens))}`)
      if (heading) {
        d.push('font-family:var(--font-display)', `line-height:${tokens.headingLineHeight}`)
        if (level !== 'quote') {
          d.push(`font-weight:${tokens.headingWeight}`, `letter-spacing:${tokens.headingTracking}em`)
          if (tokens.headingCase === 'uppercase') d.push('text-transform:uppercase')
        } else d.push('font-style:italic', 'font-weight:400')
      } else if (level === 'eyebrow') {
        d.push('text-transform:uppercase', 'letter-spacing:0.14em', 'font-weight:600', 'line-height:1.4', 'color:var(--color-text-2)')
      } else {
        d.push(`line-height:${level === 'lead' ? Math.max(1.4, tokens.bodyLineHeight - 0.1) : tokens.bodyLineHeight}`)
        if (level === 'caption' || level === 'small') d.push('color:var(--color-text-2)')
        if (level === 'lead') d.push('color:var(--color-text-1)')
      }
      break
    }
    case 'image':
      d.push('display:block', 'width:100%', 'object-fit:cover', 'background-color:var(--color-bg-3)')
      if (parentKind === 'layers') d.push('height:100%')
      else if (!node.style?.height && !node.style?.aspectRatio) d.push('aspect-ratio:4/3')
      break
    case 'button': {
      const variant = node.variant ?? (tokens.buttonStyle === 'underline' ? 'link' : tokens.buttonStyle)
      const radius = tokens.buttonShape === 'square' ? '0' : tokens.buttonShape === 'pill' ? '9999px' : 'var(--radius-default)'
      d.push(
        'display:inline-flex', 'align-items:center', 'justify-content:center', 'gap:8px', 'cursor:pointer',
        'font-family:var(--font-sans)', `font-size:${px(tokens.baseSize * 0.94)}`, 'font-weight:600', 'line-height:1.2',
        'text-decoration:none', 'border:1px solid transparent', 'transition:background-color .15s,color .15s,border-color .15s',
        'width:fit-content', 'white-space:nowrap',
      )
      if (variant === 'link') d.push('padding:2px 0', 'background:transparent', 'color:var(--color-text-0)', 'text-decoration:underline', 'text-underline-offset:4px', 'border-radius:0')
      else {
        d.push(`padding:${px(12 * tokens.density)} ${px(22 * tokens.density)}`, `border-radius:${radius}`)
        if (variant === 'solid') d.push('background-color:var(--color-green)', 'color:var(--color-on-accent)')
        if (variant === 'outline') d.push('background:transparent', 'color:var(--color-text-0)', 'border-color:currentColor')
        if (variant === 'ghost') d.push('background:transparent', 'color:var(--color-text-0)')
      }
      if (node.disabled) d.push('opacity:.45', 'cursor:not-allowed')
      break
    }
    case 'icon':
      d.push('display:inline-flex', 'flex-shrink:0', 'width:24px', 'height:24px', 'color:var(--color-green)')
      break
    case 'shape':
      d.push('display:block', 'background-color:var(--color-bg-3)', 'min-height:1px')
      break
    case 'divider':
      d.push('display:block', 'width:100%', 'height:0', 'border:0', 'border-top:1px solid var(--color-border-default)', 'margin:0')
      break
    case 'input':
      d.push('display:flex', 'flex-direction:column', 'gap:6px', 'font-size:13px', 'color:var(--color-text-1)')
      break
  }
  return d
}

function stateDecls(s: StateStyle | undefined): string[] {
  if (!s) return []
  const d: string[] = []
  const bg = resolveColor(s.background)
  const c = resolveColor(s.color)
  const b = resolveColor(s.borderColor)
  if (bg) d.push(`background-color:${bg}`)
  if (c) d.push(`color:${c}`)
  if (b) d.push(`border-color:${b}`)
  if (s.opacity !== undefined) d.push(`opacity:${Math.min(1, Math.max(0, s.opacity))}`)
  return d
}

/** Automatic responsive behaviour, applied before the node's explicit overrides. */
function autoResponsive(node: DesignNode, tokens: TypeTokens, bp: 'tablet' | 'mobile'): NodeStyle {
  const s = node.style ?? {}
  const out: NodeStyle = {}
  if (node.kind === 'grid') {
    const n = trackCount(s.columns)
    if (bp === 'mobile' && n > 1) out.columns = 1
    if (bp === 'tablet' && n >= 4) out.columns = 2
  }
  if (bp === 'mobile' && node.kind === 'stack' && s.direction === 'row' && s.stackOnMobile !== false) {
    out.direction = 'column'
  }
  if (bp === 'mobile' && s.colSpan !== undefined) out.colSpan = 0
  if (bp === 'mobile' && s.rowSpan !== undefined) out.rowSpan = 0
  if (node.kind === 'text') {
    const size = s.size ?? levelSize(node.level ?? 'body', tokens)
    if (bp === 'tablet' && size > 56) out.size = Math.round(size * 0.8)
    if (bp === 'mobile' && size > 34) out.size = Math.max(30, Math.round(size * 0.56))
  }
  if (s.paddingX !== undefined && s.paddingX > 24) out.paddingX = bp === 'mobile' ? 20 : Math.min(s.paddingX, 40)
  if (s.paddingY !== undefined && s.paddingY > 48) out.paddingY = Math.round(s.paddingY * (bp === 'mobile' ? 0.55 : 0.75))
  if (bp === 'mobile' && s.gap !== undefined && s.gap > 40) out.gap = Math.round(s.gap * 0.5)
  if (bp === 'mobile' && s.minHeight !== undefined && typeof s.minHeight === 'number' && s.minHeight > 480) out.minHeight = 420
  return out
}

/**
 * Builds the stylesheet for one composition block. Used by the canvas, the
 * HTML export and the React export so all three render the same design.
 */
export function compositionCss(blockId: string, root: DesignNode, theme: Partial<ThemeConfig> | undefined): string {
  const tokens = typeTokens(theme)
  const base: string[] = []
  const tablet: string[] = []
  const mobile: string[] = []

  const walk = (node: DesignNode, parentKind?: string) => {
    const cls = `.${nodeClass(blockId, node.id)}`
    const decls = [...kindDecls(node, tokens, parentKind), ...styleDecls(node.style ?? {}, node, tokens)]
    if (parentKind === 'layers') decls.unshift('grid-area:1/1')
    base.push(`${cls}{${decls.join(';')}}`)

    if (node.kind === 'image' && hasOverlay(node)) {
      // With an overlay the node renders as a wrapper: <div class><img><div overlay></div></div>
      const st = node.style ?? {}
      base.push(`${cls}{display:grid;overflow:hidden}`)
      base.push(`${cls}>img{grid-area:1/1;display:block;width:100%;height:100%;object-fit:${st.fit ?? 'cover'};object-position:${st.focalX ?? 50}% ${st.focalY ?? 50}%${st.grayscale ? ';filter:grayscale(1)' : ''}}`)
      base.push(`${cls}>.pf-overlay{grid-area:1/1;pointer-events:none;background:${resolveColor(st.overlay)};opacity:${Math.min(1, Math.max(0, st.overlayOpacity ?? 0.4))}}`)
    }
    if (node.kind === 'icon') base.push(`${cls}>svg{width:100%;height:100%;display:block}`)
    if (node.kind === 'button') base.push(`${cls}>svg{width:1.1em;height:1.1em;flex-shrink:0}`)
    if (node.kind === 'button' || node.kind === 'input') {
      const isSolid = (node.variant ?? (tokens.buttonStyle === 'underline' ? 'link' : tokens.buttonStyle)) === 'solid'
      const hover = node.states?.hover ? stateDecls(node.states.hover) : node.kind === 'button' && !node.disabled ? (isSolid ? ['background-color:var(--color-green-dim)'] : ['opacity:.75']) : []
      if (hover.length) base.push(`${cls}:hover{${hover.join(';')}}`)
      const active = stateDecls(node.states?.active)
      if (active.length) base.push(`${cls}:active{${active.join(';')}}`)
      const focusSel = node.kind === 'input' ? `${cls} :is(input,textarea,select):focus-visible` : `${cls}:focus-visible`
      const focus = stateDecls(node.states?.focus)
      base.push(`${focusSel}{outline:2px solid var(--color-green);outline-offset:2px${focus.length ? ';' + focus.join(';') : ''}}`)
    }
    if (node.kind === 'input') {
      base.push(`${cls} :is(input,textarea,select){font:inherit;font-size:14px;color:var(--color-text-0);background:var(--color-bg-0);border:1px solid var(--color-border-default);border-radius:var(--radius-default);padding:10px 12px;width:100%;box-sizing:border-box}`)
    }

    for (const bp of ['tablet', 'mobile'] as const) {
      const auto = autoResponsive(node, tokens, bp)
      const explicit = node.responsive?.[bp] ?? {}
      const merged = { ...auto, ...explicit }
      if (Object.keys(merged).length === 0) continue
      const rd = styleDecls(merged, { ...node, style: { ...node.style, ...merged } }, tokens)
      if (rd.length) (bp === 'tablet' ? tablet : mobile).push(`${cls}{${rd.join(';')}}`)
    }
    for (const c of node.children ?? []) walk(c, node.kind)
  }
  walk(root)

  let css = base.join('\n')
  if (tablet.length) css += `\n@container (max-width: ${TABLET_MAX}px){${tablet.join('\n')}}`
  if (mobile.length) css += `\n@container (max-width: ${MOBILE_MAX}px){${mobile.join('\n')}}`
  return css
}
