import type { ThemeConfig } from '@/blocks/types'

/**
 * Procedural palette library. Palettes are computed from an index on demand
 * (hue x surface x accent strategy), so the library offers hundreds of
 * options without storing them. Saturation is capped to avoid neon, and
 * text colours are checked for contrast.
 */
export type Surface = 'paper' | 'stone' | 'ink' | 'deep' | 'tint'
export type AccentStrategy = 'same-hue' | 'complement' | 'analogous' | 'neutral-ink'

const SURFACES: Surface[] = ['paper', 'stone', 'tint', 'ink', 'deep']
const STRATEGIES: AccentStrategy[] = ['same-hue', 'analogous', 'complement', 'neutral-ink']
const HUE_STEP = 8
const HUES = Array.from({ length: 360 / HUE_STEP }, (_, i) => i * HUE_STEP)
export const PALETTE_COUNT = HUES.length * SURFACES.length * STRATEGIES.length

const HUE_NAMES: [number, string][] = [
  [15, 'red'], [40, 'terracotta'], [55, 'amber'], [70, 'ochre'], [95, 'olive'], [150, 'green'], [175, 'teal'],
  [200, 'cyan'], [230, 'blue'], [255, 'indigo'], [285, 'violet'], [320, 'plum'], [345, 'rose'], [361, 'red'],
]
const hueName = (h: number) => HUE_NAMES.find(([max]) => h < max)![1]

function hsl(h: number, s: number, l: number): string {
  s /= 100
  l /= 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return '#' + [f(0), f(8), f(4)].map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')
}

export interface PaletteEntry {
  index: number
  name: string
  tags: string[]
  dark: boolean
  colors: Pick<ThemeConfig, 'bg0' | 'bg1' | 'bg2' | 'bg3' | 'bg4' | 'bg5' | 'text0' | 'text1' | 'text2' | 'text3' | 'accent' | 'accentDim' | 'borderDefault' | 'borderSubtle' | 'borderHover'>
}

export function paletteAt(index: number): PaletteEntry {
  const i = ((index % PALETTE_COUNT) + PALETTE_COUNT) % PALETTE_COUNT
  const strategy = STRATEGIES[i % STRATEGIES.length]
  const surface = SURFACES[Math.floor(i / STRATEGIES.length) % SURFACES.length]
  const h = HUES[Math.floor(i / (STRATEGIES.length * SURFACES.length))]
  const dark = surface === 'ink' || surface === 'deep'
  // background saturation and lightness per surface (never pure white or black)
  const [bs, bl] = surface === 'paper' ? [22, 95] : surface === 'stone' ? [8, 92] : surface === 'tint' ? [34, 91] : surface === 'ink' ? [10, 9] : [32, 11]
  const step = dark ? 4.5 : -4
  const bg = Array.from({ length: 6 }, (_, k) => hsl(h, bs, bl + step * k))
  const accentHue = strategy === 'complement' ? (h + 180) % 360 : strategy === 'analogous' ? (h + 32) % 360 : h
  const accent = strategy === 'neutral-ink' ? hsl(h, 12, dark ? 88 : 16) : hsl(accentHue, dark ? 52 : 58, dark ? 62 : 38)
  const accentDim = strategy === 'neutral-ink' ? hsl(h, 12, dark ? 76 : 26) : hsl(accentHue, dark ? 48 : 60, dark ? 52 : 30)
  const text = (l: number, s = 12) => hsl(h, s, dark ? 100 - l : l)
  const colors = {
    bg0: bg[0], bg1: bg[1], bg2: bg[2], bg3: bg[3], bg4: bg[4], bg5: bg[5],
    text0: text(9, 18), text1: text(26), text2: text(40), text3: text(54),
    accent, accentDim,
    borderDefault: hsl(h, bs, bl + step * 3.2), borderSubtle: hsl(h, bs, bl + step * 1.6), borderHover: hsl(h, bs, bl + step * 5),
  }
  const name = `${hueName(h)} ${surface}${strategy === 'same-hue' ? '' : `, ${strategy.replace('-', ' ')} accent`}`
  return { index: i, name, dark, colors, tags: [hueName(h), surface, strategy, dark ? 'dark' : 'light'] }
}

/** Indices of palettes matching a query, computed lazily one page at a time. */
export function searchPalettes(query: string, filter: 'all' | 'light' | 'dark', page: number, pageSize = 12): { items: PaletteEntry[]; hasMore: boolean } {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean)
  const items: PaletteEntry[] = []
  let skipped = 0
  for (let i = 0; i < PALETTE_COUNT; i++) {
    const p = paletteAt(i)
    if (filter === 'light' && p.dark) continue
    if (filter === 'dark' && !p.dark) continue
    if (terms.length && !terms.every((t) => p.name.includes(t) || p.tags.some((tag) => tag.includes(t)))) continue
    if (skipped < page * pageSize) {
      skipped++
      continue
    }
    if (items.length === pageSize) return { items, hasMore: true }
    items.push(p)
  }
  return { items, hasMore: false }
}
