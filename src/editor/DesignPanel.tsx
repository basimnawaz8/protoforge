import { useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown as CaretDown } from '@/lib/ui-icons'
import { toast } from 'sonner'
import { useConfigStore } from '@/store/configStore'
import type { ThemeConfig } from '@/blocks/types'
import { themePresets, resolveTheme } from '@/lib/theme-presets'
import { typeTokens } from '@/lib/composition/tokens'
import { searchPalettes, PALETTE_COUNT, type PaletteEntry } from '@/lib/palette-library'
import { cleanTheme, deleteSavedTheme, duplicateSavedTheme, exportThemeJson, listSavedThemes, parseThemeJson, renameSavedTheme, saveTheme, type SavedTheme } from '@/lib/theme-library'
import { FontPicker } from '@/editor/inspector/FontPicker'
import { Field, Segmented, Slider } from '@/editor/inspector/controls'

function ColorInput({ value, onInput, onChange }: { value: string; onInput: (v: string) => void; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <input
        type="color"
        value={value}
        onInput={(e) => onInput((e.target as HTMLInputElement).value)}
        onChange={(e) => onChange(e.target.value)}
        className="w-6 h-6 rounded border border-border-default bg-bg-2 cursor-pointer p-0.5 shrink-0"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => {
          const v = e.target.value
          if (/^#[0-9a-fA-F]{6}$/.test(v)) onChange(v)
        }}
        onBlur={(e) => {
          const v = e.target.value
          if (/^#[0-9a-fA-F]{6}$/.test(v)) onChange(v)
        }}
        className="w-[72px] px-1.5 py-1 rounded border border-border-default bg-bg-2 text-text-1 text-[10px] font-mono outline-none focus:border-indigo-500"
      />
    </div>
  )
}

function ColorSection({ title, colors, defaultOpen = false }: {
  title: string
  colors: { key: keyof ThemeConfig; label: string }[]
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  const theme = useConfigStore((s) => s.config.theme)
  const previewTheme = useConfigStore((s) => s.previewTheme)
  const updateTheme = useConfigStore((s) => s.updateTheme)
  const resolved = useMemo(() => resolveTheme(theme), [theme])

  return (
    <div className="border border-border-default rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-3 py-2 bg-bg-2 hover:bg-bg-3 transition-colors text-left"
      >
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-semibold">{title}</span>
          <div className="flex gap-0.5">
            {colors.slice(0, 4).map((c) => (
              <div
                key={c.key}
                className="w-3 h-3 rounded-sm border border-border-subtle"
                style={{ backgroundColor: resolved[c.key] as string }}
              />
            ))}
          </div>
        </div>
        <CaretDown size={12} className={`text-text-3 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="px-3 py-2.5 space-y-2.5 bg-bg-1">
          {colors.map((c) => (
            <div key={c.key} className="flex items-center justify-between">
              <span className="text-[10.5px] text-text-2">{c.label}</span>
              <ColorInput
                value={resolved[c.key] as string}
                onInput={(v) => previewTheme({ [c.key]: v })}
                onChange={(v) => updateTheme({ [c.key]: v })}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Section({ title, children, defaultOpen = false, hint }: { title: string; children: ReactNode; defaultOpen?: boolean; hint?: string }) {
  return (
    <details open={defaultOpen} className="group mb-3 border-b border-border-subtle pb-3">
      <summary className="flex items-center justify-between cursor-pointer list-none select-none py-1">
        <span className="text-[10px] font-semibold uppercase tracking-wider text-text-3">{title}</span>
        <CaretDown size={11} className="text-text-3 transition-transform group-open:rotate-180" />
      </summary>
      {hint && <p className="text-[10.5px] text-text-3 mt-1 mb-2">{hint}</p>}
      <div className="mt-2">{children}</div>
    </details>
  )
}

function Swatches({ colors }: { colors: Partial<ThemeConfig> }) {
  return (
    <div className="flex h-5 rounded overflow-hidden border border-border-subtle">
      {(['bg0', 'bg2', 'text0', 'text2', 'accent'] as const).map((k) => (
        <div key={k} className="flex-1" style={{ backgroundColor: colors[k] }} />
      ))}
    </div>
  )
}

const btn = 'px-2 py-1 rounded border border-border-default bg-bg-2 text-[10.5px] text-text-1 hover:bg-bg-3 hover:text-text-0 disabled:opacity-40'

function PaletteLibrary() {
  const updateTheme = useConfigStore((s) => s.updateTheme)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'light' | 'dark'>('all')
  const [pages, setPages] = useState(1)
  // Palettes are computed on demand, a page at a time; nothing is preloaded.
  const { items, hasMore } = useMemo(() => {
    const all: PaletteEntry[] = []
    let more = false
    for (let p = 0; p < pages; p++) {
      const r = searchPalettes(q, filter, p, 12)
      all.push(...r.items)
      more = r.hasMore
    }
    return { items: all, hasMore: more }
  }, [q, filter, pages])

  return (
    <div>
      <div className="flex gap-1 mb-2">
        <input
          type="search"
          aria-label="Search palettes"
          placeholder="Search: teal, ink, complement"
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPages(1)
          }}
          className="flex-1 min-w-0 px-2 py-1.5 rounded border border-border-default bg-bg-2 text-text-0 text-xs outline-none focus:border-indigo-500"
        />
        <select
          aria-label="Light or dark palettes"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value as 'all' | 'light' | 'dark')
            setPages(1)
          }}
          className="px-1.5 rounded border border-border-default bg-bg-2 text-text-1 text-[11px]"
        >
          <option value="all">All</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </div>
      <div className="grid grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-1" role="list" aria-label="Palettes">
        {items.map((p) => (
          <button
            key={p.index}
            type="button"
            role="listitem"
            title={`Apply ${p.name}`}
            onClick={() => {
              updateTheme(p.colors)
              toast.success(`Applied palette: ${p.name}`)
            }}
            className="p-1.5 rounded border border-border-default bg-bg-2 hover:border-border-hover text-left"
          >
            <Swatches colors={p.colors} />
            <div className="text-[10px] text-text-2 mt-1 truncate capitalize">{p.name}</div>
          </button>
        ))}
      </div>
      {items.length === 0 && <p className="text-[11px] text-text-3 py-2">No palettes match.</p>}
      {hasMore && (
        <button type="button" onClick={() => setPages(pages + 1)} className={`${btn} w-full mt-2`}>
          Show more
        </button>
      )}
    </div>
  )
}

function SavedThemes() {
  const theme = useConfigStore((s) => s.config.theme)
  const setTheme = useConfigStore((s) => s.setTheme)
  const [list, setList] = useState<SavedTheme[]>(() => listSavedThemes())
  const [name, setName] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)
  const refresh = () => setList(listSavedThemes())

  const download = (n: string, t: Partial<ThemeConfig>) => {
    const blob = new Blob([exportThemeJson(n, t)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${n.replace(/[^a-z0-9]+/gi, '-').toLowerCase() || 'theme'}.theme.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const onImport = async (file: File) => {
    try {
      if (file.size > 200_000) throw new Error('The file is too large for a theme')
      const { name: n, theme: t, fixes } = parseThemeJson(await file.text())
      saveTheme(n, t)
      setTheme({ ...resolveTheme(theme), ...t })
      refresh()
      toast.success(`Imported and applied "${n}"${fixes.length ? `, with ${fixes.length} rule fix(es)` : ''}`)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Import failed')
    }
  }

  return (
    <div>
      <div className="flex gap-1 mb-2">
        <input
          aria-label="Name for the current theme"
          placeholder="Name this theme"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="flex-1 min-w-0 px-2 py-1.5 rounded border border-border-default bg-bg-2 text-text-0 text-xs outline-none focus:border-indigo-500"
        />
        <button
          type="button"
          className={btn}
          onClick={() => {
            saveTheme(name || 'Untitled theme', resolveTheme(theme))
            setName('')
            refresh()
            toast.success('Theme saved in this browser')
          }}
        >
          Save
        </button>
      </div>
      <div className="flex gap-1 mb-2">
        <button type="button" className={`${btn} flex-1`} onClick={() => fileRef.current?.click()}>
          Import JSON
        </button>
        <button type="button" className={`${btn} flex-1`} onClick={() => download(name || 'current-theme', resolveTheme(theme))}>
          Export current
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          aria-label="Theme file to import"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void onImport(f)
            e.target.value = ''
          }}
        />
      </div>
      {list.length === 0 ? (
        <p className="text-[10.5px] text-text-3">No saved themes yet. Saved themes stay in this browser only.</p>
      ) : (
        <ul className="space-y-1.5 max-h-64 overflow-y-auto pr-1" aria-label="Saved themes">
          {list.map((t) => (
            <li key={t.id} className="p-1.5 rounded border border-border-default bg-bg-2">
              <Swatches colors={resolveTheme(t.theme)} />
              <input
                aria-label="Theme name"
                defaultValue={t.name}
                onBlur={(e) => {
                  if (e.target.value !== t.name) {
                    renameSavedTheme(t.id, e.target.value)
                    refresh()
                  }
                }}
                className="w-full mt-1 bg-transparent text-[11px] text-text-0 outline-none focus:bg-bg-1 rounded px-0.5"
              />
              <div className="flex gap-1 mt-1">
                <button type="button" className={btn} onClick={() => setTheme({ ...resolveTheme(theme), ...t.theme })}>
                  Apply
                </button>
                <button
                  type="button"
                  className={btn}
                  onClick={() => {
                    duplicateSavedTheme(t.id)
                    refresh()
                  }}
                >
                  Duplicate
                </button>
                <button type="button" className={btn} onClick={() => download(t.name, t.theme)}>
                  Export
                </button>
                <button
                  type="button"
                  className={`${btn} ml-auto`}
                  aria-label={`Delete ${t.name}`}
                  onClick={() => {
                    deleteSavedTheme(t.id)
                    refresh()
                  }}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function DesignPanel() {
  const theme = useConfigStore((s) => s.config.theme)
  const setTheme = useConfigStore((s) => s.setTheme)
  const updateTheme = useConfigStore((s) => s.updateTheme)
  const resolved = useMemo(() => resolveTheme(theme), [theme])
  const tt = useMemo(() => typeTokens(theme), [theme])
  const [fontKey, setFontKey] = useState<'fontDisplay' | 'fontSans' | 'fontMono'>('fontDisplay')

  const activePresetId = useMemo(() => {
    for (const preset of themePresets) {
      const match = Object.keys(preset.theme).every((k) => resolved[k as keyof ThemeConfig] === preset.theme[k as keyof ThemeConfig])
      if (match) return preset.id
    }
    return null
  }, [resolved])

  const slide = (key: keyof ThemeConfig) => (v: number) => updateTheme({ [key]: v }, key)

  return (
    <div className="px-3.5 py-3.5">
      <Section title="Saved themes" hint="Save, duplicate, import and export themes as JSON. Imports are checked against the design rules.">
        <SavedThemes />
      </Section>

      <Section title={`Palette library (${PALETTE_COUNT})`} hint="Generated on demand. Accents are kept below neon saturation, backgrounds are never pure white or black, and text meets contrast targets.">
        <PaletteLibrary />
      </Section>

      <Section title="Presets">
        <div className="grid grid-cols-2 gap-1.5">
          {themePresets.map((preset) => (
            <button
              key={preset.id}
              onClick={() => setTheme({ ...preset.theme, direction: theme?.direction })}
              className={`p-2 rounded-lg border transition-all text-left ${
                activePresetId === preset.id ? 'border-indigo-500 bg-indigo-500/10 text-indigo-400' : 'border-border-default bg-bg-2 hover:border-border-hover hover:bg-bg-3'
              }`}
            >
              <div className="mb-1.5">
                <Swatches colors={preset.theme} />
              </div>
              <div className="text-[10px] font-medium truncate">{preset.name}</div>
            </button>
          ))}
        </div>
      </Section>

      <Section title="Colours" defaultOpen>
        <div className="space-y-2">
          <ColorSection
            title="Backgrounds"
            colors={[
              { key: 'bg0', label: 'Base' },
              { key: 'bg1', label: 'Surface 1' },
              { key: 'bg2', label: 'Surface 2' },
              { key: 'bg3', label: 'Surface 3' },
              { key: 'bg4', label: 'Surface 4' },
              { key: 'bg5', label: 'Surface 5' },
            ]}
          />
          <ColorSection
            title="Text"
            colors={[
              { key: 'text0', label: 'Primary' },
              { key: 'text1', label: 'Secondary' },
              { key: 'text2', label: 'Muted' },
              { key: 'text3', label: 'Dimmed' },
            ]}
          />
          <ColorSection
            title="Accent"
            colors={[
              { key: 'accent', label: 'Accent' },
              { key: 'accentDim', label: 'Accent Dim' },
            ]}
          />
          <ColorSection
            title="Borders"
            colors={[
              { key: 'borderDefault', label: 'Default' },
              { key: 'borderSubtle', label: 'Subtle' },
              { key: 'borderHover', label: 'Hover' },
            ]}
          />
          <button
            type="button"
            className={`${btn} w-full`}
            onClick={() => {
              const { theme: fixed, fixes } = cleanTheme(resolved)
              if (fixes.length === 0) toast.success('Contrast and colour rules already pass')
              else {
                updateTheme(fixed)
                toast.success(fixes.join('. '))
              }
            }}
          >
            Check contrast and fix
          </button>
        </div>
      </Section>

      <Section title="Typography" defaultOpen>
        <Segmented
          label="Which font to change"
          value={fontKey}
          onChange={(v) => v && setFontKey(v)}
          options={[
            { value: 'fontDisplay', label: 'Headings' },
            { value: 'fontSans', label: 'Body' },
            { value: 'fontMono', label: 'Mono' },
          ]}
        />
        <p className="text-[11px] text-text-2 my-1.5">
          Current: <span style={{ fontFamily: `"${resolved[fontKey]}"` }}>{resolved[fontKey]}</span>
        </p>
        <FontPicker value={resolved[fontKey]} onChange={(v) => v && updateTheme({ [fontKey]: v })} />
        <p className="text-[10.5px] text-text-3 mt-3 mb-2">The settings below shape composed sections. Fixed library blocks keep their own sizes.</p>
        <Field label="Type scale ratio">
          <Slider label="Type scale ratio" min={1.1} max={1.75} step={0.01} value={tt.typeScale} onChange={slide('typeScale')} />
        </Field>
        <Field label="Body size (px)">
          <Slider label="Body size" min={13} max={20} step={1} value={tt.baseSize} onChange={slide('baseSize')} />
        </Field>
        <Field label="Heading weight">
          <Slider label="Heading weight" min={200} max={900} step={100} value={tt.headingWeight} onChange={slide('headingWeight')} />
        </Field>
        <Field label="Heading letter spacing (em)">
          <Slider label="Heading letter spacing" min={-0.06} max={0.2} step={0.005} value={tt.headingTracking} onChange={slide('headingTracking')} format={(v) => v.toFixed(3)} />
        </Field>
        <Field label="Heading line height">
          <Slider label="Heading line height" min={0.85} max={1.5} step={0.01} value={tt.headingLineHeight} onChange={slide('headingLineHeight')} />
        </Field>
        <Field label="Body line height">
          <Slider label="Body line height" min={1.3} max={1.9} step={0.01} value={tt.bodyLineHeight} onChange={slide('bodyLineHeight')} />
        </Field>
        <Field label="Heading case">
          <Segmented
            label="Heading case"
            value={tt.headingCase}
            onChange={(v) => v && updateTheme({ headingCase: v })}
            options={[
              { value: 'none', label: 'As written' },
              { value: 'uppercase', label: 'Uppercase' },
            ]}
          />
        </Field>
      </Section>

      <Section title="Shape and spacing" defaultOpen>
        <Field label="Corner radius (px)">
          <Slider label="Corner radius" min={0} max={16} step={1} value={resolved.radius} onChange={slide('radius')} />
        </Field>
        <Field label="Large corner radius (px)">
          <Slider label="Large corner radius" min={0} max={24} step={1} value={resolved.radiusLg} onChange={slide('radiusLg')} />
        </Field>
        <Field label="Spacing density">
          <Slider label="Spacing density" min={0.6} max={1.6} step={0.05} value={tt.density} onChange={slide('density')} format={(v) => `${v.toFixed(2)}x`} />
        </Field>
        <Field label="Button shape">
          <Segmented
            label="Button shape"
            value={tt.buttonShape}
            onChange={(v) => v && updateTheme({ buttonShape: v })}
            options={[
              { value: 'square', label: 'Square' },
              { value: 'theme', label: 'Radius' },
              { value: 'pill', label: 'Pill' },
            ]}
          />
        </Field>
        <Field label="Button style">
          <Segmented
            label="Button style"
            value={tt.buttonStyle}
            onChange={(v) => v && updateTheme({ buttonStyle: v })}
            options={[
              { value: 'solid', label: 'Solid' },
              { value: 'outline', label: 'Outline' },
              { value: 'underline', label: 'Text' },
            ]}
          />
        </Field>
      </Section>
    </div>
  )
}
