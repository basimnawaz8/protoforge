import type { ThemeConfig } from '@/blocks/types'
import type { ColorValue, TextLevel } from './types'

export interface TypeTokens {
  typeScale: number
  baseSize: number
  headingWeight: number
  headingCase: 'none' | 'uppercase'
  headingTracking: number
  headingLineHeight: number
  bodyLineHeight: number
  density: number
  buttonShape: 'square' | 'theme' | 'pill'
  buttonStyle: 'solid' | 'outline' | 'underline'
}

const clamp = (n: unknown, lo: number, hi: number, def: number) => {
  const v = typeof n === 'number' ? n : parseFloat(String(n))
  return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def
}

/** Reads the optional type/shape tokens from a theme with safe defaults and bounds. */
export function typeTokens(theme: Partial<ThemeConfig> | undefined): TypeTokens {
  const t = theme ?? {}
  return {
    typeScale: clamp(t.typeScale, 1.1, 1.75, 1.25),
    baseSize: clamp(t.baseSize, 13, 20, 16),
    headingWeight: Math.round(clamp(t.headingWeight, 200, 900, 600) / 100) * 100,
    headingCase: t.headingCase === 'uppercase' ? 'uppercase' : 'none',
    headingTracking: clamp(t.headingTracking, -0.06, 0.2, -0.01),
    headingLineHeight: clamp(t.headingLineHeight, 0.85, 1.5, 1.1),
    bodyLineHeight: clamp(t.bodyLineHeight, 1.3, 1.9, 1.6),
    density: clamp(t.density, 0.6, 1.6, 1),
    buttonShape: t.buttonShape === 'square' || t.buttonShape === 'pill' ? t.buttonShape : 'theme',
    buttonStyle: t.buttonStyle === 'outline' || t.buttonStyle === 'underline' ? t.buttonStyle : 'solid',
  }
}

const STEPS: Record<TextLevel, number> = {
  display: 4.6, h1: 3.6, h2: 2.6, h3: 1.8, h4: 1.1, lead: 0.6, body: 0, small: -0.5, caption: -0.8, eyebrow: -0.8, quote: 1.8,
}

/** Default font size in px for a text level under the theme's modular scale. */
export function levelSize(level: TextLevel, tokens: TypeTokens): number {
  const step = STEPS[level] ?? 0
  return Math.min(128, Math.max(11, Math.round(tokens.baseSize * Math.pow(tokens.typeScale, step))))
}

export function isHeading(level: TextLevel | undefined): boolean {
  return level === 'display' || level === 'h1' || level === 'h2' || level === 'h3' || level === 'h4'
}

const TOKEN_VARS: Record<string, string> = {
  bg0: '--color-bg-0', bg1: '--color-bg-1', bg2: '--color-bg-2', bg3: '--color-bg-3', bg4: '--color-bg-4', bg5: '--color-bg-5',
  text0: '--color-text-0', text1: '--color-text-1', text2: '--color-text-2', text3: '--color-text-3',
  accent: '--color-green', accentDim: '--color-green-dim', onAccent: '--color-on-accent',
  borderDefault: '--color-border-default', borderSubtle: '--color-border-subtle', borderHover: '--color-border-hover',
}

const SAFE_COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%deg]+\)|transparent|currentColor)$/i

/** Resolves a colour token or literal into a CSS value; unknown strings resolve to undefined. */
export function resolveColor(value: ColorValue | undefined): string | undefined {
  if (!value || typeof value !== 'string') return undefined
  const v = value.trim()
  if (TOKEN_VARS[v]) return `var(${TOKEN_VARS[v]})`
  if (SAFE_COLOR.test(v)) return v
  return undefined
}

export function resolveFont(font: string | undefined): string | undefined {
  if (!font) return undefined
  if (font === 'display') return 'var(--font-display)'
  if (font === 'sans') return 'var(--font-sans)'
  if (font === 'mono') return 'var(--font-mono)'
  const clean = font.replace(/["';{}<>]/g, '').split(',')[0].trim()
  return clean ? `"${clean}", var(--font-sans)` : undefined
}
