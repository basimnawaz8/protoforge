import { type ReactNode, useRef, useEffect } from 'react'
import { Bot, Copy, GripVertical, Trash2 } from '@/lib/ui-icons'
import { toast } from 'sonner'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { useScrollReveal } from '@/lib/useScrollReveal'
import type { BlockConfig } from './types'

interface Props {
  block: BlockConfig
  isSelected: boolean
  onSelect: () => void
  children: ReactNode
}

export function BlockWrapper({ block, isSelected, onSelect, children }: Props) {
  const blocks = useConfigStore((s) => {
    const pages = s.config.pages
    if (!pages || pages.length === 0) return s.config.blocks
    const page = pages.find((p) => p.id === s.activePageId) ?? pages[0]
    return page.blocks
  })
  const { duplicateBlock, removeBlock, moveBlock } = useConfigStore()
  const { selectedBlockId, selectBlock } = useEditorStore()
  const previewMode = useEditorStore((s) => s.previewMode)
  const scrollRef = useRef<HTMLDivElement>(null)
  const { ref: revealRef, isRevealed } = useScrollReveal(!previewMode)

  const index = blocks.findIndex((b) => b.id === block.id)
  const isFirst = index === 0
  const isLast = index === blocks.length - 1

  useEffect(() => {
    if (isSelected && scrollRef.current) {
      scrollRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }, [isSelected])

  if (previewMode) {
    return (
      <div
        ref={revealRef}
        className={isRevealed ? 'scroll-revealed' : ''}
      >
        {children}
      </div>
    )
  }

  const label = block.type === 'composition' ? ((block.props.root as { name?: string } | undefined)?.name ?? 'section') : block.type
  const tool = 'w-6 h-6 rounded-sm bg-bg-2 border border-border-default flex items-center justify-center text-text-3 hover:text-text-0 hover:bg-bg-3'

  return (
    <div
      ref={(el) => {
        (scrollRef as React.MutableRefObject<HTMLDivElement | null>).current = el
        ;(revealRef as React.MutableRefObject<HTMLDivElement | null>).current = el
      }}
      data-section-id={block.id}
      onClick={(e) => {
        e.stopPropagation()
        onSelect()
      }}
      className={`relative cursor-pointer border-b border-border-subtle group ${
        isSelected ? 'outline outline-2 outline-[#4f8cff] -outline-offset-2' : 'hover:outline hover:outline-1 hover:outline-border-hover hover:-outline-offset-1'
      }`}
      role="button"
      aria-label={`${label} section${isSelected ? ', selected' : ''}. Alt+Arrow keys move it.`}
      aria-selected={isSelected}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return // keys typed inside the block (inline editing) are not selection
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onSelect()
        } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          // keyboard alternative to dragging the section handle
          e.preventDefault()
          const to = e.key === 'ArrowUp' ? index - 1 : index + 1
          if ((e.key === 'ArrowUp' && !isFirst) || (e.key === 'ArrowDown' && !isLast)) moveBlock(index, to)
        }
      }}
    >
      {/* Section handle: drag it to move the section; also shows the section type */}
      <span
        data-section-grip={block.id}
        data-section-label={label}
        title="Drag to move this section"
        aria-hidden="true"
        className={`absolute top-1.5 left-1.5 z-10 flex items-center gap-1 text-[9.5px] font-semibold uppercase tracking-wider text-text-1 bg-bg-2 border border-border-default px-1.5 py-0.5 rounded-sm cursor-grab active:cursor-grabbing select-none ${
          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <GripVertical size={11} />
        {label}
      </span>

      {/* Section actions */}
      <div className={`absolute top-1.5 right-1.5 flex gap-0.5 z-10 ${isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
        <button
          onClick={(e) => {
            e.stopPropagation()
            selectBlock(block.id)
            useEditorStore.getState().setRightSidebarTab('ai')
          }}
          className={tool}
          title="Edit this section with AI"
          aria-label={`Edit ${label} section with AI`}
        >
          <Bot size={12} />
        </button>
        <button onClick={(e) => { e.stopPropagation(); duplicateBlock(block.id) }} className={tool} title="Duplicate" aria-label={`Duplicate ${label} section`}>
          <Copy size={12} />
        </button>
        <button
          onClick={(e) => {
            e.stopPropagation()
            if (selectedBlockId === block.id) selectBlock(null)
            removeBlock(block.id)
            toast('Section removed', {
              action: {
                label: 'Undo',
                onClick: () => {
                  useConfigStore.getState().undo()
                  toast('Section restored')
                },
              },
              duration: 3000,
            })
          }}
          className={`${tool} hover:text-status-red`}
          title="Delete"
          aria-label={`Delete ${label} section`}
        >
          <Trash2 size={12} />
        </button>
      </div>

      {children}
    </div>
  )
}
