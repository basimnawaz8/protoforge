import { useMemo, useState } from 'react'
import { NodeIcon } from '@/blocks/composition/CompositionBlock'
import { ALL_ICON_NAMES, searchIcons } from '@/lib/composition/icons'

/** Searchable Phosphor icon picker; icons load as they are shown. */
export function IconPicker({ value, onChange, weight }: { value?: string; onChange: (name: string) => void; weight?: string }) {
  const [q, setQ] = useState('')
  const results = useMemo(() => searchIcons(q, 60), [q])
  return (
    <div>
      <input
        type="search"
        aria-label="Search icons"
        placeholder={`Search ${ALL_ICON_NAMES.length} icons`}
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="w-full px-2 py-1.5 rounded border border-border-default bg-bg-2 text-text-0 text-xs outline-none focus:border-indigo-500 mb-1.5"
      />
      <div className="grid grid-cols-6 gap-1 max-h-40 overflow-y-auto pr-1" role="listbox" aria-label="Icons">
        {results.map((name) => (
          <button
            key={name}
            type="button"
            role="option"
            aria-selected={value === name}
            title={name}
            aria-label={name}
            onClick={() => onChange(name)}
            className={`h-8 rounded flex items-center justify-center text-text-1 border ${value === name ? 'border-indigo-400 bg-indigo-500/15' : 'border-transparent hover:bg-bg-3'}`}
          >
            <NodeIcon name={name} weight={weight} size={18} />
          </button>
        ))}
        {results.length === 0 && <p className="col-span-6 text-[11px] text-text-3 py-2">No icons match.</p>}
      </div>
      <p className="text-[10px] text-text-3 mt-1">Phosphor Icons (MIT)</p>
    </div>
  )
}
