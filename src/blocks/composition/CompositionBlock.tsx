import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { BlockConfig } from '../types'
import type { DesignNode } from '@/lib/composition/types'
import { compositionCss, hasOverlay, nodeClass } from '@/lib/composition/css'
import { getLoadedIcon, loadIcon, resolveIconName } from '@/lib/composition/icons'
import { findNode, updateNode } from '@/lib/composition/tree'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'

/** Renders a Phosphor icon by name, loading its paths on first use. */
export function NodeIcon({ name, weight = 'regular', className, size }: { name?: string; weight?: string; className?: string; size?: number }) {
  const resolved = resolveIconName(name)
  const [loaded, setLoaded] = useState<{ name: string; defs?: Map<string, React.ReactElement> } | null>(null)
  const defs = resolved ? (getLoadedIcon(resolved) ?? (loaded?.name === resolved ? loaded.defs : undefined)) : undefined
  useEffect(() => {
    if (!resolved || getLoadedIcon(resolved)) return
    let live = true
    loadIcon(resolved).then((d) => live && setLoaded({ name: resolved, defs: d }))
    return () => {
      live = false
    }
  }, [resolved])
  return (
    <svg className={className} viewBox="0 0 256 256" fill="currentColor" width={size} height={size} aria-hidden="true" focusable="false">
      {defs?.get(weight) ?? defs?.get('regular') ?? null}
    </svg>
  )
}

interface RenderCtx {
  blockId: string
  editing: string | null
  onCommitText: (id: string, text: string) => void
}

function renderNode(node: DesignNode, ctx: RenderCtx): ReactNode {
  const cls = nodeClass(ctx.blockId, node.id)
  const common = { key: node.id, className: cls, 'data-node-id': node.id }
  const editable = ctx.editing === node.id
  const editProps = editable
    ? {
        contentEditable: true,
        suppressContentEditableWarning: true,
        onBlur: (e: React.FocusEvent<HTMLElement>) => ctx.onCommitText(node.id, e.currentTarget.innerText),
        onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
          e.stopPropagation() // keep editor shortcuts and block selection out of inline typing
          if (e.key === 'Escape' || (e.key === 'Enter' && !e.shiftKey && node.kind === 'button')) {
            e.preventDefault()
            e.currentTarget.blur()
          }
        },
      }
    : {}

  switch (node.kind) {
    case 'stack':
    case 'grid':
    case 'layers':
      return <div {...common}>{(node.children ?? []).map((c) => renderNode(c, ctx))}</div>
    case 'text': {
      const level = node.level ?? 'body'
      const Tag = (node.tag ??
        (level === 'display' || level === 'h1' ? 'h1' : level === 'h2' ? 'h2' : level === 'h3' ? 'h3' : level === 'h4' ? 'h4' : level === 'quote' ? 'blockquote' : 'p')) as 'p'
      return (
        <Tag {...common} {...editProps}>
          {node.text}
        </Tag>
      )
    }
    case 'image': {
      if (!node.src) {
        return (
          <div {...common} role="img" aria-label={node.alt || 'Image placeholder'} style={{ display: 'grid', placeItems: 'center', color: 'var(--color-text-3)', fontSize: 12 }}>
            <span style={{ padding: 12, textAlign: 'center' }}>{node.alt || 'Image'}</span>
          </div>
        )
      }
      if (hasOverlay(node)) {
        return (
          <div {...common}>
            <img src={node.src} alt={node.alt ?? ''} loading="lazy" />
            <div className="pf-overlay" />
          </div>
        )
      }
      return <img {...common} src={node.src} alt={node.alt ?? ''} loading="lazy" />
    }
    case 'button': {
      const label = (
        <>
          <span {...editProps}>{node.text}</span>
          {node.icon && <NodeIcon name={node.icon} weight={node.iconWeight} size={16} />}
        </>
      )
      return node.href && !editable ? (
        <a {...common} href={node.href} onClick={(e) => e.preventDefault()}>
          {label}
        </a>
      ) : (
        <button {...common} type="button" disabled={node.disabled} aria-disabled={node.disabled || undefined}>
          {label}
        </button>
      )
    }
    case 'icon':
      return (
        <span {...common} role={node.alt ? 'img' : undefined} aria-label={node.alt || undefined}>
          <NodeIcon name={node.icon} weight={node.iconWeight} size={undefined} className="pf-icon-svg" />
        </span>
      )
    case 'shape':
      return <div {...common} aria-hidden="true" />
    case 'divider':
      return <hr {...common} />
    case 'input': {
      const fieldId = `${cls}-field`
      const field =
        node.inputType === 'textarea' ? (
          <textarea id={fieldId} placeholder={node.placeholder} rows={4} disabled={node.disabled} />
        ) : node.inputType === 'select' ? (
          <select id={fieldId} disabled={node.disabled}>
            {(node.options ?? []).map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        ) : (
          <input id={fieldId} type={node.inputType ?? 'text'} placeholder={node.placeholder} disabled={node.disabled} />
        )
      return (
        <div {...common}>
          {node.label && <label htmlFor={fieldId}>{node.label}</label>}
          {field}
        </div>
      )
    }
    default:
      return null
  }
}

export function CompositionBlock({ block }: { block: BlockConfig }) {
  const root = block.props.root as DesignNode | undefined
  const theme = useConfigStore((s) => s.config.theme)
  const updateBlockProps = useConfigStore((s) => s.updateBlockProps)
  const previewMode = useEditorStore((s) => s.previewMode)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const selectNode = useEditorStore((s) => s.selectNode)
  const [editing, setEditing] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  const css = useMemo(() => (root ? compositionCss(block.id, root, theme) : ''), [block.id, root, theme])

  // "Edit text" from the canvas context menu
  useEffect(() => {
    const onEdit = (e: Event) => {
      const id = (e as CustomEvent<string>).detail
      if (id && root && findNode(root, id)) setEditing(id)
    }
    window.addEventListener('pf-edit-text', onEdit)
    return () => window.removeEventListener('pf-edit-text', onEdit)
  }, [root])

  // focus the element being edited inline
  useEffect(() => {
    if (!editing || !ref.current) return
    const el = ref.current.querySelector<HTMLElement>(`[data-node-id="${CSS.escape(editing)}"]`)
    const target = el?.isContentEditable ? el : el?.querySelector<HTMLElement>('[contenteditable]')
    target?.focus()
  }, [editing])

  if (!root) return <div className="p-8 text-center text-text-3 text-sm">Empty composition</div>

  const editor = !previewMode
  const ctx: RenderCtx = {
    blockId: block.id,
    editing,
    onCommitText: (id, text) => {
      setEditing(null)
      const clean = text.replace(/\n$/, '')
      updateBlockProps(block.id, { root: updateNode(root, id, { text: clean }) })
    },
  }

  const selectedCls = editor && selectedBlockId === block.id && selectedNodeId ? `.${nodeClass(block.id, selectedNodeId)}` : null
  const editorCss = editor
    ? `.pf-comp-${block.id.replace(/[^a-zA-Z0-9_-]/g, '_')} [data-node-id]:hover:not(:has([data-node-id]:hover)){outline:1px dashed rgba(127,127,127,.7);outline-offset:-1px}` +
      (selectedCls ? `${selectedCls}{cursor:grab}` : '') +
      `.pf-comp-${block.id.replace(/[^a-zA-Z0-9_-]/g, '_')} [contenteditable]{outline:2px solid #4f8cff;outline-offset:2px;cursor:text}`+
      // form fields are part of the design while editing: clicks select and drag the field, never type into it
      `.pf-comp-${block.id.replace(/[^a-zA-Z0-9_-]/g, '_')} :is(input,select,textarea,label){pointer-events:none}`
    : ''

  return (
    <div
      ref={ref}
      data-block-id={block.id}
      className={`pf-comp pf-comp-${block.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`}
      onClick={
        editor
          ? (e) => {
              const el = (e.target as HTMLElement).closest<HTMLElement>('[data-node-id]')
              if (el && ref.current?.contains(el)) selectNode(block.id, el.dataset.nodeId ?? null)
            }
          : undefined
      }
      onDoubleClick={
        editor
          ? (e) => {
              const el = (e.target as HTMLElement).closest<HTMLElement>('[data-node-id]')
              const id = el?.dataset.nodeId
              if (!id) return
              const kind = el?.tagName
              if (kind && /^(H\d|P|BLOCKQUOTE|SPAN|BUTTON|A|LI|SMALL)$/.test(kind)) {
                e.stopPropagation()
                setEditing(id)
              }
            }
          : undefined
      }
    >
      <style>{css + (editorCss ? '\n' + editorCss : '')}</style>
      {renderNode(root, ctx)}
    </div>
  )
}
