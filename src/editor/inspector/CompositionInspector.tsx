import { useEffect, useState } from 'react'
import type { BlockConfig } from '@/blocks/types'
import type { Breakpoint, DesignNode, NodeKind, NodeStyle, StateStyle, TextLevel } from '@/lib/composition/types'
import { CONTAINER_KINDS } from '@/lib/composition/types'
import {
  collectIds, convertNode, duplicateNode, findNode, insertChild, isContainer, moveNodeTo, newNode, parentOf, nodeLabel, pathTo, removeNode,
  unwrapNode, updateNode, updateNodeStyle, wrapNode,
} from '@/lib/composition/tree'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { ColorInput, Field, Grid2, NumberInput, SectionTitle, Segmented, Select, Slider, TextArea, TextInput, Toggle } from './controls'
import { IconPicker } from './IconPicker'
import { FontPicker } from './FontPicker'

const btn = 'px-2 py-1 rounded border border-border-default bg-bg-2 text-[10.5px] text-text-1 hover:bg-bg-3 hover:text-text-0 disabled:opacity-30 disabled:cursor-not-allowed'

const LEVELS: { value: TextLevel; label: string }[] = [
  { value: 'display', label: 'Display' }, { value: 'h1', label: 'Heading 1' }, { value: 'h2', label: 'Heading 2' }, { value: 'h3', label: 'Heading 3' },
  { value: 'h4', label: 'Heading 4' }, { value: 'lead', label: 'Lead' }, { value: 'body', label: 'Body' }, { value: 'small', label: 'Small' },
  { value: 'caption', label: 'Caption' }, { value: 'eyebrow', label: 'Eyebrow' }, { value: 'quote', label: 'Quote' },
]
const LEN = (v: string) => (v.trim() === '' ? undefined : /^-?\d+$/.test(v.trim()) ? Number(v.trim()) : v.trim())
const ADDABLE: NodeKind[] = ['text', 'image', 'button', 'icon', 'stack', 'grid', 'layers', 'shape', 'divider', 'input']

function useTreeEditor(block: BlockConfig) {
  const updateBlockProps = useConfigStore((s) => s.updateBlockProps)
  const root = block.props.root as DesignNode
  const commit = (next: DesignNode, coalesceKey?: string) => updateBlockProps(block.id, { root: next }, coalesceKey)
  return { root, commit }
}

/** Effective style at a breakpoint (overrides cascade like the CSS: base, tablet, mobile). */
function effective(node: DesignNode, bp: Breakpoint): NodeStyle {
  if (bp === 'desktop') return node.style ?? {}
  if (bp === 'tablet') return { ...node.style, ...node.responsive?.tablet }
  return { ...node.style, ...node.responsive?.tablet, ...node.responsive?.mobile }
}

function StructureTree({ root, selectedId, onSelect, onRename, onMove }: { root: DesignNode; selectedId: string | null; onSelect: (id: string) => void; onRename: (id: string, name: string) => void; onMove: (id: string, parentId: string, index: number) => void }) {
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [renaming, setRenaming] = useState<string | null>(null)
  const [dropAt, setDropAt] = useState<{ id: string; inside: boolean } | null>(null)
  const dropTarget = (target: DesignNode, inside: boolean): { parentId: string; index: number } | null => {
    if (inside && isContainer(target)) return { parentId: target.id, index: target.children?.length ?? 0 }
    const parent = parentOf(root, target.id)
    if (!parent) return null
    return { parentId: parent.id, index: parent.children!.findIndex((c) => c.id === target.id) }
  }
  const row = (n: DesignNode, depth: number) => {
    const open = !collapsed.has(n.id)
    const hasKids = !!n.children?.length
    const isDrop = dropAt?.id === n.id
    return (
      <div key={n.id}>
        <div
          role="treeitem"
          aria-selected={selectedId === n.id}
          aria-expanded={hasKids ? open : undefined}
          tabIndex={0}
          draggable={n.id !== root.id && renaming !== n.id}
          onDragStart={(e) => {
            e.dataTransfer.setData('application/x-protoforge-tree', n.id)
            e.dataTransfer.effectAllowed = 'move'
          }}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes('application/x-protoforge-tree')) return
            e.preventDefault()
            const r = e.currentTarget.getBoundingClientRect()
            setDropAt({ id: n.id, inside: isContainer(n) && e.clientY > r.top + r.height / 2 })
          }}
          onDragLeave={() => setDropAt(null)}
          onDrop={(e) => {
            const id = e.dataTransfer.getData('application/x-protoforge-tree')
            const t = dropTarget(n, !!dropAt?.inside)
            setDropAt(null)
            if (id && t) {
              e.preventDefault()
              onMove(id, t.parentId, t.index)
            }
          }}
          onClick={() => onSelect(n.id)}
          onDoubleClick={() => setRenaming(n.id)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSelect(n.id)
            if (e.key === 'F2') {
              e.preventDefault()
              e.stopPropagation()
              setRenaming(n.id)
            }
          }}
          className={`flex items-center gap-1 py-[3px] pr-1 rounded-sm cursor-pointer text-[11px] ${selectedId === n.id ? 'bg-indigo-500/20 text-text-0' : 'text-text-2 hover:bg-bg-3'} ${isDrop ? (dropAt!.inside ? 'outline outline-1 outline-indigo-400' : 'shadow-[inset_0_2px_0_var(--color-indigo-400)]') : ''}`}
          style={{ paddingLeft: 4 + depth * 10 }}
        >
          <button
            type="button"
            aria-label={open ? 'Collapse' : 'Expand'}
            className={`w-3 text-[9px] text-text-3 ${hasKids ? '' : 'invisible'}`}
            onClick={(e) => {
              e.stopPropagation()
              const next = new Set(collapsed)
              if (open) next.add(n.id)
              else next.delete(n.id)
              setCollapsed(next)
            }}
          >
            {open ? '▾' : '▸'}
          </button>
          <span className="text-[9px] uppercase text-text-3 w-9 shrink-0">{n.kind}</span>
          {renaming === n.id ? (
            <input
              autoFocus
              aria-label="Rename layer"
              defaultValue={n.name ?? ''}
              placeholder={nodeLabel(n)}
              className="flex-1 min-w-0 bg-bg-1 border border-border-default rounded-sm px-1 text-[11px] text-text-0 outline-none"
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                e.stopPropagation()
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
                if (e.key === 'Escape') setRenaming(null)
              }}
              onBlur={(e) => {
                if (renaming === n.id) onRename(n.id, e.target.value)
                setRenaming(null)
              }}
            />
          ) : (
            <span className="truncate">{nodeLabel(n)}</span>
          )}
        </div>
        {hasKids && open && n.children!.map((c) => row(c, depth + 1))}
      </div>
    )
  }
  return (
    <div role="tree" aria-label="Elements in this section" className="max-h-56 overflow-y-auto">
      {row(root, 0)}
    </div>
  )
}

/** F2 or "Rename layer" focuses the layer name field. */
function RenameFocus() {
  useEffect(() => {
    const on = () => {
      const el = document.querySelector<HTMLInputElement>('input[aria-label="Layer name"]')
      el?.focus()
      el?.select()
    }
    window.addEventListener('pf-rename', on)
    return () => window.removeEventListener('pf-rename', on)
  }, [])
  return null
}

function NodeInspector({ block, node, bp }: { block: BlockConfig; node: DesignNode; bp: Breakpoint }) {
  const { root, commit } = useTreeEditor(block)
  const selectNode = useEditorStore((s) => s.selectNode)
  const style = effective(node, bp)
  const override = bp === 'desktop' ? undefined : node.responsive?.[bp]
  const ck = (k: string) => `${block.id}:${node.id}:${k}:${bp}`

  const setContent = (patch: Partial<DesignNode>, key = 'content') => commit(updateNode(root, node.id, patch), ck(key))
  const setStyle = (patch: NodeStyle, key = Object.keys(patch)[0]) => commit(updateNodeStyle(root, node.id, patch, bp), ck(key))
  const setState = (state: 'hover' | 'focus' | 'active', patch: StateStyle) => {
    const states = { ...(node.states ?? {}) }
    const next = { ...(states[state] ?? {}), ...patch }
    for (const k of Object.keys(next) as (keyof StateStyle)[]) if (next[k] === undefined) delete next[k]
    if (Object.keys(next).length) states[state] = next
    else delete states[state]
    commit(updateNode(root, node.id, { states }), ck(`state-${state}`))
  }
  const ov = (k: keyof NodeStyle) => (override ? k in override : false)
  const reset = (k: keyof NodeStyle) => (override && k in override ? () => setStyle({ [k]: undefined }) : undefined)

  const path = pathTo(root, node.id)
  const parent = path.length > 1 ? path[path.length - 2] : undefined
  const isRoot = node.id === root.id
  const container = isContainer(node)
  const typographic = node.kind === 'text' || node.kind === 'button' || node.kind === 'input'

  return (
    <div className="px-3.5 pb-4">
      {/* Breadcrumb */}
      <nav aria-label="Element path" className="flex flex-wrap gap-0.5 text-[10px] text-text-3 mb-2">
        {path.map((p, i) => (
          <span key={p.id} className="flex items-center gap-0.5">
            {i > 0 && <span>/</span>}
            <button type="button" className={`hover:text-text-0 ${p.id === node.id ? 'text-text-0' : ''}`} onClick={() => selectNode(block.id, p.id)}>
              {p.name || p.kind}
            </button>
          </span>
        ))}
      </nav>

      {/* Actions */}
      <div className="flex flex-wrap gap-1 mb-2">
        <button type="button" className={btn} disabled={isRoot} onClick={() => { const r = duplicateNode(root, node.id); commit(r.root); if (r.newId) selectNode(block.id, r.newId) }}>Duplicate</button>
        <button type="button" className={btn} disabled={isRoot} onClick={() => { const r = wrapNode(root, node.id); commit(r.root); if (r.newId) selectNode(block.id, r.newId) }}>Group</button>
        <button type="button" className={btn} disabled={isRoot || !container} onClick={() => { commit(unwrapNode(root, node.id)); selectNode(block.id, parent?.id ?? null) }}>Ungroup</button>
        <button type="button" className={`${btn} hover:text-status-red`} disabled={isRoot} onClick={() => { commit(removeNode(root, node.id)); selectNode(block.id, parent?.id ?? null) }}>Delete</button>
      </div>
      <Grid2>
        <Field label="Layer name">
          <TextInput label="Layer name" value={node.name} onChange={(v) => setContent({ name: v || undefined }, 'name')} />
          <RenameFocus />
        </Field>
        <Field label="Element type">
          <Select<NodeKind>
            label="Element type"
            value={node.kind}
            options={(isRoot ? CONTAINER_KINDS : ADDABLE) as NodeKind[]}
            onChange={(v) => v && v !== node.kind && commit(convertNode(root, node.id, v))}
          />
        </Field>
      </Grid2>

      {container && (
        <Field label="Add element inside">
          <div className="flex flex-wrap gap-1">
            {ADDABLE.map((k) => (
              <button key={k} type="button" className={btn} onClick={() => { const child = newNode(k, collectIds(root)); commit(insertChild(root, node.id, child)); selectNode(block.id, child.id) }}>
                {k}
              </button>
            ))}
          </div>
        </Field>
      )}

      {bp !== 'desktop' && (
        <p className="text-[10.5px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded px-2 py-1.5 my-2">
          Editing {bp} overrides. Switch the canvas to Desktop to edit the base style.
        </p>
      )}

      {/* Content */}
      {(node.kind === 'text' || node.kind === 'button') && (
        <>
          <SectionTitle>Content</SectionTitle>
          <Field label="Text" hint="Tip: double-click text on the canvas to edit it in place.">
            <TextArea label="Text" value={node.text} rows={node.kind === 'button' ? 1 : 3} onChange={(v) => setContent({ text: v }, 'text')} />
          </Field>
          {node.kind === 'text' && (
            <Field label="Text style">
              <Select<TextLevel> label="Text style" value={node.level ?? 'body'} options={LEVELS} onChange={(v) => setContent({ level: v ?? 'body' }, 'level')} />
            </Field>
          )}
        </>
      )}
      {node.kind === 'button' && (
        <>
          <Grid2>
            <Field label="Button style">
              <Select label="Button style" value={node.variant} allowEmpty="Theme default" options={['solid', 'outline', 'ghost', 'link'] as const} onChange={(v) => setContent({ variant: v }, 'variant')} />
            </Field>
            <Field label="Link">
              <TextInput label="Link" value={node.href} placeholder="https:// or #section" onChange={(v) => setContent({ href: v || undefined }, 'href')} />
            </Field>
          </Grid2>
          <Toggle label="Disabled state" value={node.disabled} onChange={(v) => setContent({ disabled: v || undefined }, 'disabled')} />
          <Field label="Icon after label">
            <div className="flex gap-1 mb-1.5">
              <button type="button" className={btn} disabled={!node.icon} onClick={() => setContent({ icon: undefined }, 'icon')}>No icon</button>
            </div>
            <IconPicker value={node.icon} weight={node.iconWeight} onChange={(name) => setContent({ icon: name }, 'icon')} />
          </Field>
        </>
      )}
      {node.kind === 'image' && (
        <>
          <SectionTitle>Image</SectionTitle>
          <Field label="Image URL" hint="Paste an https image URL. Empty shows a labelled placeholder.">
            <TextInput label="Image URL" value={node.src} placeholder="https://" onChange={(v) => setContent({ src: v.trim() }, 'src')} />
          </Field>
          <Field label="Alt text">
            <TextInput label="Alt text" value={node.alt} onChange={(v) => setContent({ alt: v }, 'alt')} />
          </Field>
          <Grid2>
            <Field label="Fit" overridden={ov('fit')} onReset={reset('fit')}>
              <Select label="Fit" value={style.fit} allowEmpty="cover" options={['cover', 'contain', 'fill'] as const} onChange={(v) => setStyle({ fit: v })} />
            </Field>
            <Field label="Crop ratio" overridden={ov('aspectRatio')} onReset={reset('aspectRatio')}>
              <Select label="Crop ratio" value={style.aspectRatio} allowEmpty="free" options={['1/1', '4/5', '3/4', '2/3', '4/3', '3/2', '16/9', '21/9'] as const} onChange={(v) => setStyle({ aspectRatio: v })} />
            </Field>
          </Grid2>
          <Field label="Focal point (horizontal)" overridden={ov('focalX')}>
            <Slider label="Focal point horizontal" min={0} max={100} step={1} value={style.focalX} format={(v) => `${v}%`} onChange={(v) => setStyle({ focalX: v })} />
          </Field>
          <Field label="Focal point (vertical)" overridden={ov('focalY')}>
            <Slider label="Focal point vertical" min={0} max={100} step={1} value={style.focalY} format={(v) => `${v}%`} onChange={(v) => setStyle({ focalY: v })} />
          </Field>
          <Field label="Overlay colour" overridden={ov('overlay')} onReset={reset('overlay')}>
            <ColorInput label="Overlay colour" value={style.overlay} onChange={(v) => setStyle({ overlay: v })} />
          </Field>
          {style.overlay && (
            <Field label="Overlay strength">
              <Slider label="Overlay strength" min={0} max={1} step={0.05} value={style.overlayOpacity ?? 0.4} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setStyle({ overlayOpacity: v })} />
            </Field>
          )}
          <Toggle label="Black and white" value={style.grayscale} onChange={(v) => setStyle({ grayscale: v || undefined })} />
        </>
      )}
      {node.kind === 'icon' && (
        <>
          <SectionTitle>Icon</SectionTitle>
          <Field label="Weight">
            <Select label="Icon weight" value={node.iconWeight} allowEmpty="regular" options={['thin', 'light', 'regular', 'bold', 'fill', 'duotone'] as const} onChange={(v) => setContent({ iconWeight: v }, 'iconWeight')} />
          </Field>
          <Grid2>
            <Field label="Size" overridden={ov('iconSize')} onReset={reset('iconSize')}>
              <NumberInput label="Icon size" value={style.iconSize} min={8} max={200} placeholder="24" onChange={(v) => setStyle({ iconSize: v })} />
            </Field>
            <Field label="Accessible label">
              <TextInput label="Accessible label" value={node.alt} placeholder="decorative" onChange={(v) => setContent({ alt: v || undefined }, 'alt')} />
            </Field>
          </Grid2>
          <IconPicker value={node.icon} weight={node.iconWeight} onChange={(name) => setContent({ icon: name }, 'icon')} />
        </>
      )}
      {node.kind === 'input' && (
        <>
          <SectionTitle>Field</SectionTitle>
          <Grid2>
            <Field label="Label">
              <TextInput label="Field label" value={node.label} onChange={(v) => setContent({ label: v }, 'label')} />
            </Field>
            <Field label="Type">
              <Select label="Field type" value={node.inputType} options={['text', 'email', 'date', 'number', 'search', 'textarea', 'select'] as const} onChange={(v) => setContent({ inputType: v }, 'inputType')} />
            </Field>
          </Grid2>
          {node.inputType === 'select' ? (
            <Field label="Options (one per line)">
              <TextArea label="Options" value={(node.options ?? []).join('\n')} onChange={(v) => setContent({ options: v.split('\n').map((s) => s.trim()).filter(Boolean) }, 'options')} />
            </Field>
          ) : (
            <Field label="Placeholder">
              <TextInput label="Placeholder" value={node.placeholder} onChange={(v) => setContent({ placeholder: v }, 'placeholder')} />
            </Field>
          )}
          <Toggle label="Disabled state" value={node.disabled} onChange={(v) => setContent({ disabled: v || undefined }, 'disabled')} />
        </>
      )}

      {/* Typography */}
      {typographic && (
        <>
          <SectionTitle>Typography</SectionTitle>
          <Field label="Font" overridden={ov('font')} onReset={reset('font')}>
            <FontPicker
              value={style.font}
              onChange={(v) => setStyle({ font: v })}
              extra={[{ value: 'display', label: 'Theme display' }, { value: 'sans', label: 'Theme body' }, { value: 'mono', label: 'Theme mono' }]}
            />
          </Field>
          <Grid2>
            <Field label="Size (px)" overridden={ov('size')} onReset={reset('size')}>
              <NumberInput label="Font size" value={style.size} min={8} max={240} onChange={(v) => setStyle({ size: v })} />
            </Field>
            <Field label="Weight" overridden={ov('weight')} onReset={reset('weight')}>
              <Select label="Font weight" value={style.weight ? String(style.weight) : undefined} allowEmpty="auto" options={['300', '400', '500', '600', '700', '800'] as const} onChange={(v) => setStyle({ weight: v ? Number(v) : undefined })} />
            </Field>
            <Field label="Line height" overridden={ov('lineHeight')} onReset={reset('lineHeight')}>
              <NumberInput label="Line height" value={style.lineHeight} min={0.7} max={3} step={0.05} onChange={(v) => setStyle({ lineHeight: v })} />
            </Field>
            <Field label="Letter spacing (em)" overridden={ov('letterSpacing')} onReset={reset('letterSpacing')}>
              <NumberInput label="Letter spacing" value={style.letterSpacing} min={-0.1} max={0.5} step={0.01} onChange={(v) => setStyle({ letterSpacing: v })} />
            </Field>
          </Grid2>
          <Field label="Align" overridden={ov('textAlign')} onReset={reset('textAlign')}>
            <Segmented label="Text align" value={style.textAlign} options={[{ value: 'left', label: 'Left' }, { value: 'center', label: 'Centre' }, { value: 'right', label: 'Right' }, { value: 'justify', label: 'Justify' }]} onChange={(v) => setStyle({ textAlign: v })} />
          </Field>
          <Grid2>
            <Field label="Case" overridden={ov('transform')} onReset={reset('transform')}>
              <Select label="Text case" value={style.transform} allowEmpty="auto" options={['none', 'uppercase', 'lowercase', 'capitalize'] as const} onChange={(v) => setStyle({ transform: v })} />
            </Field>
            <Field label="Decoration" overridden={ov('decoration')} onReset={reset('decoration')}>
              <Select label="Text decoration" value={style.decoration} allowEmpty="auto" options={['none', 'underline', 'line-through'] as const} onChange={(v) => setStyle({ decoration: v })} />
            </Field>
          </Grid2>
          <Toggle label="Italic" value={style.italic} onChange={(v) => setStyle({ italic: v })} />
          {node.kind === 'text' && (
            <Field label="Max line length (characters)" overridden={ov('measure')} onReset={reset('measure')}>
              <NumberInput label="Max line length" value={style.measure} min={8} max={140} onChange={(v) => setStyle({ measure: v })} />
            </Field>
          )}
        </>
      )}

      {/* Layout */}
      {container && (
        <>
          <SectionTitle>Layout</SectionTitle>
          {node.kind === 'stack' && (
            <Field label="Direction" overridden={ov('direction')} onReset={reset('direction')}>
              <Segmented label="Direction" value={style.direction ?? 'column'} options={[{ value: 'column', label: 'Vertical' }, { value: 'row', label: 'Horizontal' }]} onChange={(v) => setStyle({ direction: v ?? 'column' })} />
            </Field>
          )}
          {node.kind === 'grid' && (
            <Field label="Columns" overridden={ov('columns')} onReset={reset('columns')} hint='A number, or tracks such as "2fr 1fr".'>
              <TextInput label="Grid columns" value={style.columns === undefined ? '' : String(style.columns)} onChange={(v) => setStyle({ columns: v.trim() === '' ? undefined : /^\d+$/.test(v.trim()) ? Number(v.trim()) : v })} />
            </Field>
          )}
          <Grid2>
            <Field label="Gap (px)" overridden={ov('gap')} onReset={reset('gap')}>
              <NumberInput label="Gap" value={style.gap} min={0} max={240} onChange={(v) => setStyle({ gap: v })} />
            </Field>
            <Field label="Align items" overridden={ov('align')} onReset={reset('align')}>
              <Select label="Align items" value={style.align} allowEmpty="auto" options={['start', 'center', 'end', 'stretch', 'baseline'] as const} onChange={(v) => setStyle({ align: v })} />
            </Field>
          </Grid2>
          <Field label="Distribute" overridden={ov('justify')} onReset={reset('justify')}>
            <Select label="Justify content" value={style.justify} allowEmpty="auto" options={['start', 'center', 'end', 'between', 'around', 'evenly'] as const} onChange={(v) => setStyle({ justify: v })} />
          </Field>
          {node.kind === 'stack' && <Toggle label="Wrap onto new lines" value={style.wrap} onChange={(v) => setStyle({ wrap: v || undefined })} />}
          {node.kind === 'stack' && style.direction === 'row' && (
            <Toggle label="Keep horizontal on phones" value={node.style?.stackOnMobile === false} onChange={(v) => commit(updateNodeStyle(root, node.id, { stackOnMobile: v ? false : undefined }, 'desktop'))} />
          )}
        </>
      )}

      {/* Placement in parent */}
      {parent && (parent.kind === 'grid' || parent.kind === 'stack' || parent.kind === 'layers') && (
        <>
          <SectionTitle>Placement</SectionTitle>
          <Grid2>
            {parent.kind === 'grid' && (
              <>
                <Field label="Column span" overridden={ov('colSpan')} onReset={reset('colSpan')}>
                  <NumberInput label="Column span" value={style.colSpan} min={0} max={12} onChange={(v) => setStyle({ colSpan: v })} />
                </Field>
                <Field label="Row span" overridden={ov('rowSpan')} onReset={reset('rowSpan')}>
                  <NumberInput label="Row span" value={style.rowSpan} min={0} max={12} onChange={(v) => setStyle({ rowSpan: v })} />
                </Field>
              </>
            )}
            <Field label="Align self" overridden={ov('alignSelf')} onReset={reset('alignSelf')}>
              <Select label="Align self" value={style.alignSelf} allowEmpty="auto" options={['start', 'center', 'end', 'stretch'] as const} onChange={(v) => setStyle({ alignSelf: v })} />
            </Field>
            {parent.kind !== 'stack' && (
              <Field label="Justify self" overridden={ov('justifySelf')} onReset={reset('justifySelf')}>
                <Select label="Justify self" value={style.justifySelf} allowEmpty="auto" options={['start', 'center', 'end', 'stretch'] as const} onChange={(v) => setStyle({ justifySelf: v })} />
              </Field>
            )}
            <Field label="Order" overridden={ov('order')} onReset={reset('order')}>
              <NumberInput label="Visual order" value={style.order} min={-20} max={20} onChange={(v) => setStyle({ order: v })} />
            </Field>
          </Grid2>
        </>
      )}

      {/* Size & spacing */}
      <SectionTitle>Size and spacing</SectionTitle>
      <Toggle
        label={bp === 'desktop' ? 'Hidden on desktop' : `Hidden on ${bp}`}
        value={style.hidden}
        onChange={(v) => setStyle({ hidden: v ? true : bp === 'desktop' ? undefined : false }, 'hidden')}
      />
      <Grid2>
        <Field label="Width" overridden={ov('width')} onReset={reset('width')}>
          <TextInput label="Width" value={style.width} placeholder="auto, full, fit, 320px" onChange={(v) => setStyle({ width: v.trim() || undefined })} />
        </Field>
        <Field label="Max width" overridden={ov('maxWidth')} onReset={reset('maxWidth')}>
          <TextInput label="Max width" value={style.maxWidth === undefined ? '' : String(style.maxWidth)} placeholder="none" onChange={(v) => setStyle({ maxWidth: v.trim() === '' ? undefined : /^\d+$/.test(v.trim()) ? Number(v.trim()) : v.trim() })} />
        </Field>
        <Field label="Height" overridden={ov('height')} onReset={reset('height')}>
          <TextInput label="Height" value={style.height === undefined ? '' : String(style.height)} placeholder="auto" onChange={(v) => setStyle({ height: v.trim() === '' ? undefined : /^\d+$/.test(v.trim()) ? Number(v.trim()) : v.trim() })} />
        </Field>
        <Field label="Min height" overridden={ov('minHeight')} onReset={reset('minHeight')}>
          <TextInput label="Min height" value={style.minHeight === undefined ? '' : String(style.minHeight)} placeholder="auto" onChange={(v) => setStyle({ minHeight: v.trim() === '' ? undefined : /^\d+$/.test(v.trim()) ? Number(v.trim()) : v.trim() })} />
        </Field>
        <Field label="Padding sides" overridden={ov('paddingX')} onReset={reset('paddingX')}>
          <NumberInput label="Horizontal padding" value={style.paddingX} min={0} max={320} onChange={(v) => setStyle({ paddingX: v, paddingLeft: undefined, paddingRight: undefined }, 'paddingX')} />
        </Field>
        <Field label="Padding top/bottom" overridden={ov('paddingY')} onReset={reset('paddingY')}>
          <NumberInput label="Vertical padding" value={style.paddingY} min={0} max={400} onChange={(v) => setStyle({ paddingY: v, paddingTop: undefined, paddingBottom: undefined }, 'paddingY')} />
        </Field>
        {(['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight'] as const).some((k) => style[k] !== undefined) &&
          (['paddingTop', 'paddingBottom', 'paddingLeft', 'paddingRight'] as const).map((k) => (
            <Field key={k} label={k.replace('padding', 'Padding ').toLowerCase().replace(/^p/, 'P')} overridden={ov(k)} onReset={reset(k)}>
              <NumberInput label={k.replace('padding', 'Padding ')} value={style[k]} min={0} max={400} onChange={(v) => setStyle({ [k]: v } as NodeStyle)} />
            </Field>
          ))}
        <Field label="Space above" overridden={ov('marginTop')} onReset={reset('marginTop')}>
          <NumberInput label="Margin top" value={style.marginTop} min={-200} max={400} onChange={(v) => setStyle({ marginTop: v })} />
        </Field>
        <Field label="Space below" overridden={ov('marginBottom')} onReset={reset('marginBottom')}>
          <NumberInput label="Margin bottom" value={style.marginBottom} min={-200} max={400} onChange={(v) => setStyle({ marginBottom: v })} />
        </Field>
        <Field label="Space left" hint="number or auto" overridden={ov('marginLeft')} onReset={reset('marginLeft')}>
          <TextInput label="Margin left" value={style.marginLeft === undefined ? '' : String(style.marginLeft)} placeholder="0" onChange={(v) => setStyle({ marginLeft: v.trim() === 'auto' ? 'auto' : v.trim() === '' || isNaN(Number(v)) ? undefined : Number(v) })} />
        </Field>
        <Field label="Space right" hint="number or auto" overridden={ov('marginRight')} onReset={reset('marginRight')}>
          <TextInput label="Margin right" value={style.marginRight === undefined ? '' : String(style.marginRight)} placeholder="0" onChange={(v) => setStyle({ marginRight: v.trim() === 'auto' ? 'auto' : v.trim() === '' || isNaN(Number(v)) ? undefined : Number(v) })} />
        </Field>
        <Field label="Min width" overridden={ov('minWidth')} onReset={reset('minWidth')}>
          <TextInput label="Min width" value={style.minWidth === undefined ? '' : String(style.minWidth)} placeholder="none" onChange={(v) => setStyle({ minWidth: LEN(v) })} />
        </Field>
        <Field label="Max height" overridden={ov('maxHeight')} onReset={reset('maxHeight')}>
          <TextInput label="Max height" value={style.maxHeight === undefined ? '' : String(style.maxHeight)} placeholder="none" onChange={(v) => setStyle({ maxHeight: LEN(v) })} />
        </Field>
        <Field label="Overflow" overridden={ov('overflow')} onReset={reset('overflow')}>
          <Select label="Overflow" value={style.overflow} allowEmpty="default" options={[{ value: 'visible', label: 'Show' }, { value: 'hidden', label: 'Clip' }, { value: 'auto', label: 'Scroll' }] as const} onChange={(v) => setStyle({ overflow: v })} />
        </Field>
      </Grid2>

      {/* Position */}
      {!isRoot && (
        <>
          <SectionTitle>Position</SectionTitle>
          <Grid2>
            <Field label="Position" hint="Free places the element over its container" overridden={ov('position')} onReset={reset('position')}>
              <Select label="Position" value={style.position} allowEmpty="in flow" options={[{ value: 'relative', label: 'Offset in flow' }, { value: 'absolute', label: 'Free (absolute)' }] as const} onChange={(v) => setStyle({ position: v })} />
            </Field>
            <Field label="Stacking (z)" overridden={ov('zIndex')} onReset={reset('zIndex')}>
              <NumberInput label="Z index" value={style.zIndex} min={-10} max={100} onChange={(v) => setStyle({ zIndex: v })} />
            </Field>
            {(style.position === 'absolute' || style.position === 'relative') &&
              (['top', 'left', 'right', 'bottom'] as const).map((side) => (
                <Field key={side} label={side[0].toUpperCase() + side.slice(1)} overridden={ov(side)} onReset={reset(side)}>
                  <TextInput label={`Offset ${side}`} value={style[side] === undefined ? '' : String(style[side])} placeholder="auto" onChange={(v) => setStyle({ [side]: LEN(v) })} />
                </Field>
              ))}
          </Grid2>
        </>
      )}

      {/* Colour & border */}
      <SectionTitle>Colour and border</SectionTitle>
      {node.kind !== 'divider' && node.kind !== 'icon' && (
        <Field label="Background" overridden={ov('background')} onReset={reset('background')}>
          <ColorInput label="Background" value={style.background} onChange={(v) => setStyle({ background: v })} />
        </Field>
      )}
      {node.kind !== 'image' && node.kind !== 'shape' && (
        <Field label={node.kind === 'icon' ? 'Icon colour' : 'Text colour'} overridden={ov('color')} onReset={reset('color')}>
          <ColorInput label="Foreground colour" value={style.color} onChange={(v) => setStyle({ color: v })} />
        </Field>
      )}
      <Grid2>
        <Field label="Border width" overridden={ov('borderWidth')} onReset={reset('borderWidth')}>
          <NumberInput label="Border width" value={style.borderWidth} min={0} max={24} placeholder="none" onChange={(v) => setStyle({ borderWidth: v })} />
        </Field>
        <Field label="Border sides" overridden={ov('borderSides')} onReset={reset('borderSides')}>
          <Select label="Border sides" value={style.borderSides} allowEmpty="all" options={['all', 'top', 'bottom', 'x', 'y', 'left', 'right'] as const} onChange={(v) => setStyle({ borderSides: v })} />
        </Field>
      </Grid2>
      {style.borderWidth ? (
        <Field label="Border colour" overridden={ov('borderColor')} onReset={reset('borderColor')}>
          <ColorInput label="Border colour" value={style.borderColor} onChange={(v) => setStyle({ borderColor: v })} />
        </Field>
      ) : null}
      <Field label="Corner radius" overridden={ov('radius')} onReset={reset('radius')} hint="Empty uses the element default; 'theme' follows the theme radius.">
        <TextInput label="Corner radius" value={style.radius === undefined ? '' : String(style.radius)} placeholder="default" onChange={(v) => { const t = v.trim(); setStyle({ radius: t === '' ? undefined : t === 'theme' || t === 'full' ? t : Number.isFinite(parseFloat(t)) ? parseFloat(t) : undefined }) }} />
      </Field>

      {/* Effects */}
      <SectionTitle>Effects</SectionTitle>
      <Field label="Opacity" overridden={ov('opacity')} onReset={reset('opacity')}>
        <Slider label="Opacity" min={0} max={1} step={0.05} value={style.opacity} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setStyle({ opacity: v })} />
      </Field>
      <Field label="Shadow" overridden={ov('shadow')} onReset={reset('shadow')}>
        <Segmented label="Shadow" value={style.shadow} options={[{ value: 'none', label: 'None' }, { value: 'soft', label: 'Soft' }]} onChange={(v) => setStyle({ shadow: v })} />
      </Field>

      {/* States */}
      {(node.kind === 'button' || node.kind === 'input') && bp === 'desktop' && (
        <>
          <SectionTitle>Interaction states</SectionTitle>
          {(['hover', 'focus', 'active'] as const).map((st) => (
            <details key={st} className="mb-2 border border-border-subtle rounded">
              <summary className="px-2 py-1.5 text-[11px] text-text-2 cursor-pointer capitalize">{st}{node.states?.[st] ? ' (customised)' : ''}</summary>
              <div className="px-2 pb-2">
                <Field label="Background">
                  <ColorInput label={`${st} background`} value={node.states?.[st]?.background} onChange={(v) => setState(st, { background: v })} />
                </Field>
                <Field label="Text colour">
                  <ColorInput label={`${st} text colour`} value={node.states?.[st]?.color} onChange={(v) => setState(st, { color: v })} />
                </Field>
                <Field label="Border colour">
                  <ColorInput label={`${st} border colour`} value={node.states?.[st]?.borderColor} onChange={(v) => setState(st, { borderColor: v })} />
                </Field>
              </div>
            </details>
          ))}
          <p className="text-[10px] text-text-3">Hover and active states show in Preview mode. Focus shows when tabbing with the keyboard.</p>
        </>
      )}
    </div>
  )
}

export function CompositionInspector({ block }: { block: BlockConfig }) {
  const root = block.props.root as DesignNode | undefined
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const selectNode = useEditorStore((s) => s.selectNode)
  const viewport = useEditorStore((s) => s.viewport)
  const updateBlockProps = useConfigStore((s) => s.updateBlockProps)
  if (!root) return <div className="p-3.5 text-[11px] text-text-3">This composition has no elements.</div>
  const node = (selectedNodeId && findNode(root, selectedNodeId)) || root

  return (
    <div>
      <div className="px-3.5 pt-3 pb-2 border-b border-border-subtle">
        <div className="text-[10px] font-semibold uppercase tracking-wider text-text-3 mb-1.5">Elements</div>
        <StructureTree
          root={root}
          selectedId={node.id}
          onSelect={(id) => selectNode(block.id, id)}
          onRename={(id, name) => updateBlockProps(block.id, { root: updateNode(root, id, { name: name.trim() || undefined }) })}
          onMove={(id, parentId, index) => {
            const next = moveNodeTo(root, id, parentId, index)
            if (next !== root) {
              updateBlockProps(block.id, { root: next })
              selectNode(block.id, id)
            }
          }}
        />
        <p className="text-[10px] text-text-3 mt-1">Drag elements on the canvas or in this list. Double-click a name to rename it.</p>
      </div>
      <div className="px-3.5 pt-2 flex items-center justify-between">
        <span className="text-[12px] font-medium text-text-0 truncate">{nodeLabel(node)}</span>
        <span className="text-[10px] text-text-3">Breakpoint: {viewport}</span>
      </div>
      <NodeInspector key={node.id} block={block} node={node} bp={viewport} />
    </div>
  )
}
