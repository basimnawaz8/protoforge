import { useEffect, useLayoutEffect, useRef } from 'react'
import { isContainer } from '@/lib/composition/tree'
import { useEditorStore } from '@/store/editorStore'
import { hasClipboard, nodeActions, selectedRef } from './node-actions'

const mod = typeof navigator !== 'undefined' && /Mac/.test(navigator.platform) ? '⌘' : 'Ctrl+'

/** Right-click menu for a canvas element. Arrow keys move, Enter runs, Esc closes. */
export function NodeContextMenu({ x, y, onClose }: { x: number; y: number; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const sel = selectedRef()
  const isRoot = !sel || sel.node.id === sel.root.id
  const container = !!sel && isContainer(sel.node)

  const items: { label: string; keys?: string; disabled?: boolean; run: () => void; separator?: boolean }[] = [
    { label: 'Edit text', keys: 'Double-click', disabled: !sel || !['text', 'button'].includes(sel.node.kind), run: () => window.dispatchEvent(new CustomEvent('pf-edit-text', { detail: sel?.node.id })) },
    { label: 'Rename layer', keys: 'F2', disabled: !sel, run: () => window.dispatchEvent(new Event('pf-rename')) },
    { label: 'Select parent', keys: 'Esc', disabled: isRoot, run: () => nodeActions.selectParent() },
    { label: 'Copy', keys: `${mod}C`, disabled: !sel, run: () => nodeActions.copy(), separator: true },
    { label: 'Cut', keys: `${mod}X`, disabled: isRoot, run: () => nodeActions.cut() },
    { label: 'Paste', keys: `${mod}V`, disabled: !sel || !hasClipboard(), run: () => nodeActions.paste() },
    { label: 'Duplicate', keys: `${mod}D`, disabled: isRoot, run: () => nodeActions.duplicate() },
    { label: 'Group', keys: `${mod}G`, disabled: isRoot, run: () => nodeActions.group(), separator: true },
    { label: 'Ungroup', keys: `${mod}Shift+G`, disabled: isRoot || !container, run: () => nodeActions.ungroup() },
    { label: 'Bring forward', keys: ']', disabled: isRoot, run: () => nodeActions.layer(1), separator: true },
    { label: 'Send backward', keys: '[', disabled: isRoot, run: () => nodeActions.layer(-1) },
    { label: 'Edit with AI', disabled: !sel, run: () => useEditorStore.getState().setRightSidebarTab?.('ai'), separator: true },
    { label: 'Delete', keys: 'Del', disabled: isRoot, run: () => nodeActions.remove(), separator: true },
  ]

  useEffect(() => {
    ref.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([disabled])')?.focus()
    const away = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    document.addEventListener('pointerdown', away, true)
    return () => document.removeEventListener('pointerdown', away, true)
  }, [onClose])

  const onKey = (e: React.KeyboardEvent) => {
    e.stopPropagation()
    const list = Array.from(ref.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([disabled])') ?? [])
    const i = list.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      list[(i + 1) % list.length]?.focus()
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      list[(i - 1 + list.length) % list.length]?.focus()
    }
  }

  // keep the menu on screen, using its measured size (separators included)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    el.style.left = `${Math.max(8, Math.min(x, window.innerWidth - r.width - 8))}px`
    el.style.top = `${Math.max(8, Math.min(y, window.innerHeight - r.height - 8))}px`
  }, [x, y])

  return (
    <div
      ref={ref}
      role="menu"
      aria-label="Element actions"
      onKeyDown={onKey}
      className="fixed z-[70] w-[220px] py-1 rounded-md border border-border-default bg-bg-1 text-[12px] text-text-1"
      style={{ left: x, top: y }}
    >
      {items.map((it) => (
        <div key={it.label}>
          {it.separator && <div className="my-1 h-px bg-border-subtle" role="separator" />}
          <button
            type="button"
            role="menuitem"
            disabled={it.disabled}
            onClick={() => {
              it.run()
              onClose()
            }}
            className="w-full flex items-center justify-between px-3 py-1.5 text-left hover:bg-bg-3 focus:bg-bg-3 focus:outline-none disabled:opacity-35 disabled:hover:bg-transparent"
          >
            <span>{it.label}</span>
            {it.keys && <span className="text-[10.5px] text-text-3">{it.keys}</span>}
          </button>
        </div>
      ))}
    </div>
  )
}
