import { useEffect, useMemo, useRef, useState } from 'react'
import { FONT_CATEGORIES, loadFontPreview, searchFonts, type FontCategory } from '@/lib/font-library'

function FontRow({ family, selected, onPick }: { family: string; selected: boolean; onPick: () => void }) {
  const ref = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        loadFontPreview(family)
        io.disconnect()
      }
    })
    io.observe(el)
    return () => io.disconnect()
  }, [family])
  return (
    <button
      ref={ref}
      type="button"
      role="option"
      aria-selected={selected}
      onClick={onPick}
      className={`w-full text-left px-2 py-1.5 rounded text-[14px] truncate ${selected ? 'bg-indigo-500/15 text-text-0' : 'text-text-1 hover:bg-bg-3'}`}
      style={{ fontFamily: `"${family}", system-ui` }}
    >
      {family}
    </button>
  )
}

/**
 * Searchable, filterable font list. `extra` adds theme-relative choices
 * (display / body / mono) at the top.
 */
export function FontPicker({ value, onChange, extra }: { value?: string; onChange: (v: string | undefined) => void; extra?: { value: string; label: string }[] }) {
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<FontCategory | 'all'>('all')
  const results = useMemo(() => searchFonts(q, cat).slice(0, 80), [q, cat])
  return (
    <div>
      {extra && (
        <div className="flex gap-1 mb-1.5">
          {extra.map((e) => (
            <button
              key={e.value}
              type="button"
              onClick={() => onChange(value === e.value ? undefined : e.value)}
              className={`flex-1 py-1 rounded text-[10.5px] border ${value === e.value ? 'border-indigo-400 bg-indigo-500/15 text-text-0' : 'border-border-default bg-bg-2 text-text-3 hover:text-text-1'}`}
            >
              {e.label}
            </button>
          ))}
        </div>
      )}
      <div className="flex gap-1 mb-1.5">
        <input
          type="search"
          aria-label="Search fonts"
          placeholder="Search fonts"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="flex-1 min-w-0 px-2 py-1.5 rounded border border-border-default bg-bg-2 text-text-0 text-xs outline-none focus:border-indigo-500"
        />
        <select aria-label="Font category" value={cat} onChange={(e) => setCat(e.target.value as FontCategory | 'all')} className="px-1.5 rounded border border-border-default bg-bg-2 text-text-1 text-[11px]">
          <option value="all">All</option>
          {FONT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
      <div className="max-h-44 overflow-y-auto pr-1" role="listbox" aria-label="Fonts">
        {results.map((f) => (
          <FontRow key={f.family} family={f.family} selected={value === f.family} onPick={() => onChange(f.family)} />
        ))}
        {results.length === 0 && <p className="text-[11px] text-text-3 py-2">No fonts match.</p>}
      </div>
      <p className="text-[10px] text-text-3 mt-1">Google Fonts. Previews load as you scroll.</p>
    </div>
  )
}
