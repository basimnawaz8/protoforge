import type { BlockConfig, SiteConfig, ThemeConfig } from '@/blocks/types'
import type { DesignNode } from '@/lib/composition/types'

/**
 * Rule-based design critique and repair, run on every generated design.
 * This is deterministic code, not an AI review: it fixes what can be fixed
 * safely (banned fonts, pure white, weak contrast, fabricated proof, emoji)
 * and reports the rest as warnings.
 */
export interface LintReport {
  fixes: string[]
  warnings: string[]
}

export const BANNED_FONTS = /^(inter|inter tight|inter display|geist|geist sans|geist mono|space grotesk)$/i
// Emoji and pictographs. Plain check and cross marks (U+2713, U+2715, U+2717) are
// kept: they carry meaning in comparison lists.
const EMOJI = /(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{2712}\u{2714}\u{2716}\u{2718}-\u{27BF}\u{1F000}-\u{1F2FF}]|\u{FE0F})/gu
const FILLER = /\b(unlock|seamless(ly)?|elevate|revolutioni[sz]e|cutting[- ]edge|next[- ]level|game[- ]chang|supercharge|effortless(ly)?|world[- ]class|best[- ]in[- ]class|synerg)/i

// ---------- colour helpers ----------
function parseHex(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return null
  const n = parseInt(m[1], 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}
const toHex = (rgb: number[]) => '#' + rgb.map((c) => Math.round(Math.min(255, Math.max(0, c))).toString(16).padStart(2, '0')).join('')
function lum(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((c) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(a: string, b: string): number {
  const x = parseHex(a)
  const y = parseHex(b)
  if (!x || !y) return 21
  const [l1, l2] = [lum(x), lum(y)].sort((p, q) => q - p)
  return (l1 + 0.05) / (l2 + 0.05)
}
function rgbToHsl([r, g, b]: [number, number, number]): [number, number, number] {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}
function hslToHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return toHex([f(0) * 255, f(8) * 255, f(4) * 255])
}
/** Moves `fg` toward black or white until it reaches `min` contrast against `bg`. */
function ensureContrast(fg: string, bg: string, min: number): string {
  if (contrast(fg, bg) >= min) return fg
  const bgRgb = parseHex(bg)
  const fgRgb = parseHex(fg)
  if (!bgRgb || !fgRgb) return fg
  const target = lum(bgRgb) > 0.4 ? [0, 0, 0] : [255, 255, 255]
  for (let t = 0.1; t <= 1.0001; t += 0.1) {
    const mixed = toHex(fgRgb.map((c, i) => c + (target[i] - c) * t))
    if (contrast(mixed, bg) >= min) return mixed
  }
  return toHex(target)
}

// ---------- theme ----------
function lintTheme(theme: Partial<ThemeConfig>, r: LintReport) {
  for (const key of ['fontSans', 'fontDisplay'] as const) {
    const f = theme[key]
    if (typeof f === 'string' && BANNED_FONTS.test(f.trim())) {
      const replacement = key === 'fontDisplay' ? 'Fraunces' : 'Instrument Sans'
      r.fixes.push(`${key} "${f}" is on the banned list; replaced with ${replacement}`)
      theme[key] = replacement
    }
  }
  const bg0 = typeof theme.bg0 === 'string' ? theme.bg0.toLowerCase() : ''
  if (bg0 === '#ffffff' || bg0 === '#fff') {
    theme.bg0 = '#f8f6f1'
    r.fixes.push('Pure white page background replaced with a warm off-white (#f8f6f1)')
  }
  if (bg0 === '#000000' || bg0 === '#000') {
    theme.bg0 = '#111110'
    r.fixes.push('Pure black page background replaced with #111110')
  }
  if (theme.bg0 && theme.text0) {
    const before = theme.text0
    theme.text0 = ensureContrast(theme.text0, theme.bg0, 7)
    if (before !== theme.text0) r.fixes.push(`Main text colour darkened/lightened for 7:1 contrast (${before} to ${theme.text0})`)
  }
  if (theme.bg0 && theme.text1) {
    const before = theme.text1
    theme.text1 = ensureContrast(theme.text1, theme.bg0, 4.5)
    if (before !== theme.text1) r.fixes.push(`Secondary text adjusted for 4.5:1 contrast (${before} to ${theme.text1})`)
  }
  if (theme.bg0 && theme.text2) {
    const before = theme.text2
    theme.text2 = ensureContrast(theme.text2, theme.bg0, 4.5)
    if (before !== theme.text2) r.fixes.push(`Caption text adjusted for 4.5:1 contrast (${before} to ${theme.text2})`)
  }
  const acc = typeof theme.accent === 'string' ? parseHex(theme.accent) : null
  if (acc) {
    const [h, s, l] = rgbToHsl(acc)
    if (s > 0.85 && l > 0.45 && l < 0.7) {
      const calmer = hslToHex(h, 0.62, Math.min(l, 0.5))
      r.fixes.push(`Neon-like accent ${theme.accent} toned down to ${calmer}`)
      theme.accent = calmer
      if (theme.accentDim) theme.accentDim = hslToHex(h, 0.6, Math.min(l, 0.5) - 0.08)
    }
  }
  if (typeof theme.radiusLg === 'number' && theme.radiusLg > 28) {
    r.fixes.push(`Large radius ${theme.radiusLg}px capped at 24px`)
    theme.radiusLg = 24
  }
  if (typeof theme.radius === 'number' && theme.radius > 20) {
    r.fixes.push(`Radius ${theme.radius}px capped at 16px`)
    theme.radius = 16
  }
}

// ---------- nodes ----------
function cleanText(s: string, r: LintReport, ctx: { emoji: number; dashes: number; filler: number }): string {
  let out = s
  if (EMOJI.test(out)) {
    ctx.emoji++
    out = out.replace(EMOJI, '').replace(/\s{2,}/g, ' ').trim()
  }
  EMOJI.lastIndex = 0
  if (/\s—\s/.test(out)) {
    ctx.dashes++
    out = out.replace(/\s—\s/g, ', ')
  }
  if (FILLER.test(out)) ctx.filler++
  void r
  return out
}

function lintNode(node: DesignNode, r: LintReport, ctx: { emoji: number; dashes: number; filler: number; missingAlt: number; bannedNodeFonts: number }) {
  if (typeof node.text === 'string') node.text = cleanText(node.text, r, ctx)
  if (node.kind === 'image' && !node.alt?.trim()) {
    node.alt = node.name ? `${node.name} image` : 'Image'
    ctx.missingAlt++
  }
  if (node.style?.font && BANNED_FONTS.test(node.style.font.trim())) {
    delete node.style.font
    ctx.bannedNodeFonts++
  }
  if (node.icon === 'Sparkle') node.icon = 'Star'
  for (const c of node.children ?? []) lintNode(c, r, ctx)
}

const PROOF_TYPES = new Set(['testimonials', 'logocloud'])

/** Applies the rules in place-safe fashion and returns the repaired config and a report. */
export function lintDesign(config: SiteConfig, prompt: string): { config: SiteConfig; report: LintReport } {
  const report: LintReport = { fixes: [], warnings: [] }
  const next: SiteConfig = JSON.parse(JSON.stringify(config))
  const asksForProof = /\b(testimonial|review|rating|quote|client logo|press|award)s?\b/i.test(prompt)
  const asksForStats = /\b(stat|statistic|numbers|metrics|kpi)s?\b/i.test(prompt)

  if (next.theme) lintTheme(next.theme, report)

  const ctx = { emoji: 0, dashes: 0, filler: 0, missingAlt: 0, bannedNodeFonts: 0 }
  const filterBlocks = (blocks: BlockConfig[]): BlockConfig[] =>
    blocks.filter((b) => {
      if (!asksForProof && PROOF_TYPES.has(b.type)) {
        report.fixes.push(`Removed a "${b.type}" block: the request supplied no real testimonials or clients, so its content would be invented`)
        return false
      }
      if (!asksForStats && b.type === 'stats') {
        report.fixes.push('Removed a marketing "stats" block: its figures would be invented')
        return false
      }
      if (b.type === 'product-grid' && Array.isArray(b.props.items) && !asksForProof) {
        b.props.items = (b.props.items as Record<string, unknown>[]).map((it) => {
          const { rating: _rating, ...rest } = it
          void _rating
          return rest
        })
      }
      if (b.type === 'composition' && b.props.root) lintNode(b.props.root as DesignNode, report, ctx)
      return true
    })

  if (next.pages) {
    next.pages = next.pages.map((p) => ({ ...p, blocks: filterBlocks(p.blocks) }))
    next.blocks = next.pages[0]?.blocks ?? []
  } else next.blocks = filterBlocks(next.blocks)

  if (ctx.emoji) report.fixes.push(`Removed emoji from ${ctx.emoji} text element(s)`)
  if (ctx.dashes) report.fixes.push(`Replaced spaced em dashes in ${ctx.dashes} text element(s)`)
  if (ctx.missingAlt) report.fixes.push(`Added placeholder alt text to ${ctx.missingAlt} image(s); edit it to describe the image`)
  if (ctx.bannedNodeFonts) report.fixes.push(`Removed banned font overrides from ${ctx.bannedNodeFonts} element(s)`)
  if (ctx.filler) report.warnings.push(`${ctx.filler} text element(s) use generic marketing words; consider rewriting them`)

  const blocks = next.pages?.[0]?.blocks ?? next.blocks
  const compositions = blocks.filter((b) => b.type === 'composition').length
  const types = blocks.map((b) => b.type)
  if (types[0] === 'navbar' && types[1] === 'hero' && types.includes('features') && types.at(-1) === 'footer') {
    report.warnings.push('Structure follows the generic navbar, hero, features, footer pattern')
  }
  if (blocks.length > 0 && compositions === 0 && !types.includes('app-sidebar')) {
    report.warnings.push('No composed sections: every section is a fixed library block, so the layout will look like the stock components')
  }
  return { config: next, report }
}

/** Structural fingerprint used by the benchmark to compare layouts. */
export function structureSignature(config: SiteConfig): string[] {
  const blocks = config.pages?.[0]?.blocks ?? config.blocks
  const sig = (n: DesignNode, depth: number): string => {
    if (depth > 2) return n.kind
    const s = n.style ?? {}
    const head = n.kind === 'grid' ? `grid(${s.columns ?? 1})` : n.kind === 'stack' ? `stack(${s.direction ?? 'column'})` : n.kind === 'text' ? `text:${n.level ?? 'body'}` : n.kind
    const kids = n.children?.length ? `[${n.children.map((c) => sig(c, depth + 1)).join(',')}]` : ''
    return head + kids
  }
  return blocks.map((b) => (b.type === 'composition' && b.props.root ? `composition:${sig(b.props.root as DesignNode, 0)}` : `${b.type}:${b.variant}`))
}
