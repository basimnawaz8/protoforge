/**
 * Maps a ProtoForge theme onto a Stitch design system (create/update_design_system).
 * Stitch only accepts fonts from a fixed list and a few roundness steps, so
 * the mapping reports what it had to approximate.
 */
import type { ThemeConfig } from '@/blocks/types'
import type { StitchDesignTheme } from './types'

/** Font enum values accepted by Stitch's DesignTheme (from the create_design_system schema). */
export const STITCH_FONTS = [
  'BE_VIETNAM_PRO', 'EPILOGUE', 'INTER', 'LEXEND', 'MANROPE', 'NEWSREADER', 'NOTO_SERIF', 'PLUS_JAKARTA_SANS', 'PUBLIC_SANS', 'SPACE_GROTESK',
  'SPLINE_SANS', 'WORK_SANS', 'DOMINE', 'LIBRE_CASLON_TEXT', 'EB_GARAMOND', 'LITERATA', 'SOURCE_SERIF_4', 'MONTSERRAT', 'METROPHOBIC',
  'SOURCE_SANS_3', 'NUNITO_SANS', 'ARIMO', 'HANKEN_GROTESK', 'RUBIK', 'GEIST', 'DM_SANS', 'IBM_PLEX_SANS', 'SORA', 'ANYBODY', 'ANTON',
  'ARCHIVO_NARROW', 'ATKINSON_HYPERLEGIBLE_NEXT', 'BARLOW_CONDENSED', 'BEBAS_NEUE', 'BODONI_MODA', 'BRICOLAGE_GROTESQUE', 'CHIVO',
  'CLIMATE_CRISIS', 'COMFORTAA', 'COURIER_PRIME', 'FIRA_SANS', 'GOOGLE_SANS', 'GOOGLE_SANS_CODE', 'GOOGLE_SANS_FLEX', 'GOOGLE_SANS_MONO',
  'GOOGLE_SANS_TEXT', 'IBM_PLEX_SERIF', 'JETBRAINS_MONO', 'KARLA', 'LIBRE_FRANKLIN', 'MERRIWEATHER', 'NOTO_SANS', 'OPEN_SANS', 'OSWALD',
  'OUTFIT', 'PLAYFAIR_DISPLAY', 'POIRET_ONE', 'QUESTRIAL', 'QUICKSAND', 'RALEWAY', 'ROBOTO_FLEX', 'SPACE_MONO', 'SYNE', 'VOLLKORN',
]

export function fontToStitch(font: string | undefined): string | undefined {
  if (!font) return undefined
  const key = font.split(',')[0].replace(/['"]/g, '').trim().toUpperCase().replace(/[\s-]+/g, '_')
  if (STITCH_FONTS.includes(key)) return key
  if (key === 'SOURCE_SERIF_PRO') return 'SOURCE_SERIF_4'
  return undefined
}

/** Stitch enum (e.g. "WORK_SANS") to a CSS family name ("Work Sans"). */
export function stitchFontToFamily(v: string | undefined): string | undefined {
  if (!v || v === 'FONT_UNSPECIFIED') return undefined
  return v
    .toLowerCase()
    .split('_')
    .map((w) => (/^\d+$/.test(w) ? w : w === 'ibm' || w === 'eb' || w === 'dm' ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ')
}

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})/i.exec(hex.trim())
  if (!m) return 1
  const n = parseInt(m[1], 16)
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  })
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}

export interface ThemeMapping {
  theme: StitchDesignTheme
  notes: string[]
}

export function themeToStitch(t: Partial<ThemeConfig>, designMd?: string): ThemeMapping {
  const notes: string[] = []
  const bg = t.bg0 ?? '#f7f3ee'
  const headline = fontToStitch(t.fontDisplay) ?? fontToStitch(t.fontSans)
  const body = fontToStitch(t.fontSans)
  if (!headline) notes.push(`Display font "${t.fontDisplay ?? ''}" is not in Stitch's font list; DM Sans was sent instead.`)
  if (!body) notes.push(`Body font "${t.fontSans ?? ''}" is not in Stitch's font list; DM Sans was sent instead.`)
  const r = t.radius ?? 6
  const roundness = r >= 999 ? 'ROUND_FULL' : r >= 10 ? 'ROUND_TWELVE' : r >= 6 ? 'ROUND_EIGHT' : 'ROUND_FOUR'
  if (![4, 8, 12].includes(r)) notes.push(`Corner radius ${r}px was rounded to Stitch's nearest step (${roundness.replace('ROUND_', '').toLowerCase()}).`)
  const theme: StitchDesignTheme = {
    colorMode: luminance(bg) < 0.25 ? 'DARK' : 'LIGHT',
    customColor: t.accent ?? '#4f8cff',
    overridePrimaryColor: t.accent,
    overrideNeutralColor: bg,
    headlineFont: headline ?? 'DM_SANS',
    bodyFont: body ?? 'DM_SANS',
    roundness,
  }
  if (designMd?.trim()) theme.designMd = designMd.trim()
  return { theme, notes }
}
