import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { defaultTheme, themePresets } from '@/lib/theme-presets'

/**
 * Automated part of docs/design/DESIGN_POLICY.md. Scans the source of the app
 * and of the generated-output blocks and exporters for banned patterns.
 * Exceptions are listed (with reasons) in the policy document.
 */
const ROOT = join(__dirname, '..', 'src')

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : /\.(tsx?|css)$/.test(f) ? [p] : []
  })
}
const SOURCES = files(ROOT).map((p) => ({ path: relative(join(ROOT, '..'), p).replace(/\\/g, '/'), text: readFileSync(p, 'utf8') }))

// Files that name banned things in order to forbid them.
const RULE_FILES = /src\/lib\/(design-lint|generation-prompt|block-refine-prompt|design-directions|font-library|prompt-requirements)\.ts$/

const RULES: { name: string; re: RegExp; allow?: RegExp }[] = [
  { name: 'Lucide icons', re: /from ['"]lucide/ },
  { name: 'CSS gradients', re: /bg-gradient-to-|(linear|radial|conic)-gradient\(/, allow: /src\/(components\/Skeleton|editor\/inspector\/controls)\.tsx$/ },
  { name: 'glass blur', re: /backdrop-blur|backdrop-filter/ },
  { name: 'large shadows', re: /\bshadow-(lg|xl|2xl)\b/ },
  { name: 'excessive rounding', re: /\brounded-(2xl|3xl)\b/ },
  { name: 'purple and violet utilities', re: /\b(bg|text|border|from|to|via)-(purple|violet|fuchsia)-\d/ },
  { name: 'banned fonts', re: /['"](Inter|Geist|Space Grotesk)['"]/, allow: RULE_FILES },
  { name: 'sparkle icons in UI', re: /<Sparkles\b|SVG_SPARKLES/ },
  { name: 'decorative animation', re: /\banimate-(bounce|ping|wiggle)\b/ },
  { name: 'emoji', re: /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u, allow: /src\/lib\/(ui-icons\.tsx|composition\/icon-names\.ts)$/ },
]

describe('design policy: source scan', () => {
  for (const rule of RULES) {
    it(`no ${rule.name}`, () => {
      const hits: string[] = []
      for (const f of SOURCES) {
        if (rule.allow?.test(f.path)) continue
        f.text.split('\n').forEach((line, i) => {
          if (rule.re.test(line)) hits.push(`${f.path}:${i + 1}  ${line.trim().slice(0, 100)}`)
        })
      }
      expect(hits).toEqual([])
    })
  }
})

function luminance(hex: string): number {
  const h = hex.replace('#', '')
  const c = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
}
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}

describe('design policy: themes', () => {
  for (const t of [{ id: 'default', theme: defaultTheme }, ...themePresets]) {
    it(`${t.id}: no pure or near-pure black or white page background, readable text`, () => {
      const bg = t.theme.bg0
      expect(luminance(bg)).toBeGreaterThan(0.005)
      expect(luminance(bg)).toBeLessThan(0.93)
      expect(contrast(t.theme.text0, bg)).toBeGreaterThanOrEqual(7)
      expect(contrast(t.theme.text1, bg)).toBeGreaterThanOrEqual(4.5)
    })
  }
})
