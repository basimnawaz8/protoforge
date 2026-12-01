import { describe, expect, it } from 'vitest'
import { sanitizeTheme, parseThemeJson, exportThemeJson } from '@/lib/theme-library'
import { paletteAt, searchPalettes, PALETTE_COUNT } from '@/lib/palette-library'
import { contrast } from '@/lib/design-lint'

describe('theme library', () => {
  it('keeps only known tokens with valid values', () => {
    const t = sanitizeTheme({ bg0: '#F0EEE8', accent: 'red; background:url(x)', fontSans: 'Lora, serif', radius: 8, evil: '<script>', buttonShape: 'blob' })
    expect(t).toEqual({ bg0: '#f0eee8', fontSans: 'Lora', radius: 8 })
  })

  it('round-trips export and import, applying the design rules', () => {
    const json = exportThemeJson('Test', { bg0: '#ffffff', text0: '#cccccc', fontDisplay: 'Inter' })
    const { name, theme, fixes } = parseThemeJson(json)
    expect(name).toBe('Test')
    expect(theme.bg0).not.toBe('#ffffff')
    expect(theme.fontDisplay).not.toBe('Inter')
    expect(contrast(theme.text0!, theme.bg0!)).toBeGreaterThanOrEqual(7)
    expect(fixes.length).toBeGreaterThan(0)
  })

  it('rejects files without theme tokens', () => {
    expect(() => parseThemeJson('{"hello":1}')).toThrow(/No theme tokens/)
    expect(() => parseThemeJson('not json')).toThrow(/not valid JSON/)
  })
})

describe('palette library', () => {
  it('has hundreds of palettes, none with pure white or black backgrounds, all with readable text', () => {
    expect(PALETTE_COUNT).toBeGreaterThanOrEqual(500)
    for (let i = 0; i < PALETTE_COUNT; i += 7) {
      const p = paletteAt(i)
      expect(['#ffffff', '#000000']).not.toContain(p.colors.bg0)
      expect(contrast(p.colors.text0, p.colors.bg0)).toBeGreaterThanOrEqual(7)
      expect(contrast(p.colors.text1, p.colors.bg0)).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('searches and pages lazily', () => {
    const first = searchPalettes('teal', 'dark', 0, 5)
    expect(first.items).toHaveLength(5)
    expect(first.items.every((p) => p.dark && p.tags.includes('teal'))).toBe(true)
    const second = searchPalettes('teal', 'dark', 1, 5)
    expect(second.items[0].index).not.toBe(first.items[0].index)
  })
})
