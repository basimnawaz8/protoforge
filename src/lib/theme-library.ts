import type { ThemeConfig } from '@/blocks/types'
import { lintDesign } from '@/lib/design-lint'

/**
 * Saved themes (this browser only, in localStorage) plus safe import and
 * export of theme JSON. Imported or AI-produced themes pass through the same
 * whitelist and the rule-based lint, so a file cannot inject CSS or break
 * contrast.
 */
export interface SavedTheme {
  id: string
  name: string
  theme: Partial<ThemeConfig>
  savedAt: number
}

const KEY = 'protoforge-saved-themes'
const MAX_SAVED = 100

export const THEME_HEX_KEYS = ['bg0', 'bg1', 'bg2', 'bg3', 'bg4', 'bg5', 'text0', 'text1', 'text2', 'text3', 'accent', 'accentDim', 'borderDefault', 'borderSubtle', 'borderHover'] as const
const FONT_KEYS = ['fontDisplay', 'fontSans', 'fontMono']
const NUMBER_KEYS = ['radius', 'radiusLg', 'typeScale', 'baseSize', 'headingWeight', 'headingTracking', 'headingLineHeight', 'bodyLineHeight', 'density']

/** Keeps only known theme keys with valid values. */
export function sanitizeTheme(raw: unknown): Partial<ThemeConfig> {
  const out: Record<string, unknown> = {}
  if (!raw || typeof raw !== 'object') return out
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if ((THEME_HEX_KEYS as readonly string[]).includes(k)) {
      if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) out[k] = v.toLowerCase()
    } else if (FONT_KEYS.includes(k)) {
      if (typeof v === 'string') {
        const family = v.split(',')[0].replace(/["']/g, '').trim()
        if (/^[\p{L}\p{N} -]{1,60}$/u.test(family)) out[k] = family
      }
    } else if (NUMBER_KEYS.includes(k)) {
      if (typeof v === 'number' && Number.isFinite(v)) out[k] = v
    } else if (k === 'headingCase' && (v === 'none' || v === 'uppercase')) out[k] = v
    else if (k === 'buttonShape' && (v === 'square' || v === 'theme' || v === 'pill')) out[k] = v
    else if (k === 'buttonStyle' && (v === 'solid' || v === 'outline' || v === 'underline')) out[k] = v
  }
  return out as Partial<ThemeConfig>
}

/** Sanitises, then applies the design rules (contrast, banned fonts, no pure white). */
export function cleanTheme(raw: unknown): { theme: Partial<ThemeConfig>; fixes: string[] } {
  const theme = sanitizeTheme(raw)
  const { config, report } = lintDesign({ name: '', blocks: [], theme }, '')
  return { theme: config.theme ?? theme, fixes: report.fixes }
}

function read(): SavedTheme[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((t) => t && typeof t.id === 'string' && typeof t.name === 'string')
      .map((t) => ({ id: t.id, name: String(t.name).slice(0, 60), theme: sanitizeTheme(t.theme), savedAt: Number(t.savedAt) || 0 }))
  } catch {
    return []
  }
}

function write(list: SavedTheme[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, MAX_SAVED)))
  } catch {
    // storage full or blocked: the in-memory list still works for this session
  }
}

const newId = () => `theme-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

export function listSavedThemes(): SavedTheme[] {
  return read().sort((a, b) => b.savedAt - a.savedAt)
}

export function saveTheme(name: string, theme: Partial<ThemeConfig>): SavedTheme {
  const entry: SavedTheme = { id: newId(), name: name.trim().slice(0, 60) || 'Untitled theme', theme: sanitizeTheme(theme), savedAt: Date.now() }
  write([entry, ...read()])
  return entry
}

export function duplicateSavedTheme(id: string): SavedTheme | null {
  const src = read().find((t) => t.id === id)
  return src ? saveTheme(`${src.name} copy`, src.theme) : null
}

export function renameSavedTheme(id: string, name: string) {
  write(read().map((t) => (t.id === id ? { ...t, name: name.trim().slice(0, 60) || t.name } : t)))
}

export function deleteSavedTheme(id: string) {
  write(read().filter((t) => t.id !== id))
}

/** JSON a person can keep or share. Only theme tokens, never project content. */
export function exportThemeJson(name: string, theme: Partial<ThemeConfig>): string {
  return JSON.stringify({ format: 'protoforge-theme', version: 1, name, theme: sanitizeTheme(theme) }, null, 2)
}

/** Accepts our export format or a bare token object. Throws a readable error. */
export function parseThemeJson(text: string): { name: string; theme: Partial<ThemeConfig>; fixes: string[] } {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('The file is not valid JSON')
  }
  const obj = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>
  const raw = obj.format === 'protoforge-theme' ? obj.theme : obj
  const { theme, fixes } = cleanTheme(raw)
  if (Object.keys(theme).length === 0) throw new Error('No theme tokens were found in the file')
  const name = typeof obj.name === 'string' && obj.name.trim() ? obj.name.trim().slice(0, 60) : 'Imported theme'
  return { name, theme, fixes }
}
