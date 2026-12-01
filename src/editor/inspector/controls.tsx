import { useState, type ReactNode } from 'react'
import { COLOR_TOKENS } from '@/lib/composition/types'
import { resolveColor } from '@/lib/composition/tokens'

const input =
  'w-full px-2 py-1.5 rounded border border-border-default bg-bg-2 text-text-0 text-xs outline-none focus:border-indigo-500'

export function Field({ label, children, hint, overridden, onReset }: { label: string; children: ReactNode; hint?: string; overridden?: boolean; onReset?: () => void }) {
  return (
    <div className="mb-2">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[11px] text-text-2 font-medium">
          {label}
          {overridden && <span className="ml-1 text-[9.5px] text-amber-400" title="Overridden at this breakpoint">●</span>}
        </span>
        {onReset && (
          <button type="button" onClick={onReset} className="text-[10px] text-text-3 hover:text-text-1" aria-label={`Reset ${label}`}>
            Reset
          </button>
        )}
      </div>
      {children}
      {hint && <p className="text-[10px] text-text-3 mt-1">{hint}</p>}
    </div>
  )
}

export function Grid2({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 gap-x-2">{children}</div>
}

/** Number input where an empty value means "not set". */
export function NumberInput({ value, onChange, min, max, step = 1, placeholder, label }: { value: number | undefined; onChange: (v: number | undefined) => void; min?: number; max?: number; step?: number; placeholder?: string; label: string }) {
  const [draft, setDraft] = useState(value === undefined ? '' : String(value))
  const [prev, setPrev] = useState(value)
  if (prev !== value) {
    // keep the field in sync when the value changes elsewhere (undo, AI edit)
    setPrev(value)
    setDraft(value === undefined ? '' : String(value))
  }
  return (
    <input
      type="number"
      aria-label={label}
      className={input}
      value={draft}
      min={min}
      max={max}
      step={step}
      placeholder={placeholder ?? 'auto'}
      onChange={(e) => {
        setDraft(e.target.value)
        if (e.target.value === '') onChange(undefined)
        else {
          const n = parseFloat(e.target.value)
          if (Number.isFinite(n)) onChange(n)
        }
      }}
    />
  )
}

export function TextInput({ value, onChange, label, placeholder }: { value: string | undefined; onChange: (v: string) => void; label: string; placeholder?: string }) {
  return <input type="text" aria-label={label} className={input} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
}

export function TextArea({ value, onChange, label, rows = 3 }: { value: string | undefined; onChange: (v: string) => void; label: string; rows?: number }) {
  return <textarea aria-label={label} className={`${input} resize-y`} rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} />
}

export function Select<T extends string>({ value, options, onChange, label, allowEmpty }: { value: T | undefined; options: readonly (T | { value: T; label: string })[]; onChange: (v: T | undefined) => void; label: string; allowEmpty?: string }) {
  return (
    <select aria-label={label} className={`${input} cursor-pointer`} value={value ?? ''} onChange={(e) => onChange((e.target.value || undefined) as T | undefined)}>
      {allowEmpty !== undefined && <option value="">{allowEmpty}</option>}
      {options.map((o) => {
        const v = typeof o === 'string' ? o : o.value
        const l = typeof o === 'string' ? o : o.label
        return (
          <option key={v} value={v}>
            {l}
          </option>
        )
      })}
    </select>
  )
}

export function Segmented<T extends string>({ value, options, onChange, label }: { value: T | undefined; options: { value: T; label: string }[]; onChange: (v: T | undefined) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex rounded border border-border-default overflow-hidden">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(value === o.value ? undefined : o.value)}
          className={`flex-1 py-1 text-[10.5px] transition-colors ${value === o.value ? 'bg-indigo-500/20 text-text-0' : 'bg-bg-2 text-text-3 hover:text-text-1'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toggle({ value, onChange, label }: { value: boolean | undefined; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-2 text-[11px] text-text-2 cursor-pointer mb-2">
      <input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} className="accent-indigo-500" />
      {label}
    </label>
  )
}

export function Slider({ value, onChange, min, max, step, label, format }: { value: number | undefined; onChange: (v: number) => void; min: number; max: number; step: number; label: string; format?: (v: number) => string }) {
  const v = value ?? min
  return (
    <div className="flex items-center gap-2">
      <input type="range" aria-label={label} min={min} max={max} step={step} value={v} onChange={(e) => onChange(parseFloat(e.target.value))} className="flex-1 accent-indigo-500" />
      <span className="text-[10.5px] text-text-3 w-10 text-right tabular-nums">{value === undefined ? 'auto' : format ? format(v) : v}</span>
    </div>
  )
}

/** Theme colour tokens first (they follow theme edits), then a custom value. */
export function ColorInput({ value, onChange, label }: { value: string | undefined; onChange: (v: string | undefined) => void; label: string }) {
  const isToken = !!value && (COLOR_TOKENS as readonly string[]).includes(value)
  return (
    <div>
      <div className="flex flex-wrap gap-1 mb-1.5" role="listbox" aria-label={`${label} theme colours`}>
        {COLOR_TOKENS.map((t) => (
          <button
            key={t}
            type="button"
            role="option"
            aria-selected={value === t}
            title={t}
            onClick={() => onChange(value === t ? undefined : t)}
            className={`w-5 h-5 rounded border ${value === t ? 'ring-2 ring-indigo-400 border-transparent' : 'border-border-default'}`}
            style={{ background: t === 'transparent' ? 'repeating-conic-gradient(#888 0 25%, transparent 0 50%) 50% / 8px 8px' : resolveColor(t) }}
          />
        ))}
      </div>
      <div className="flex gap-1">
        <input
          type="color"
          aria-label={`${label} custom colour`}
          className="w-8 h-7 rounded border border-border-default bg-bg-2 cursor-pointer"
          value={!isToken && value && /^#[0-9a-f]{6}$/i.test(value) ? value : '#888888'}
          onChange={(e) => onChange(e.target.value)}
        />
        <input
          type="text"
          aria-label={`${label} value`}
          className={input}
          placeholder="token or #hex"
          value={value ?? ''}
          onChange={(e) => onChange(e.target.value.trim() || undefined)}
        />
      </div>
    </div>
  )
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return <div className="text-[10px] font-semibold uppercase tracking-wider text-text-3 mt-3 mb-2">{children}</div>
}
