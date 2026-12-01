import { useMemo } from 'react'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { CanvasEmpty } from './CanvasEmpty'
import { BlockWrapper } from '@/blocks/BlockWrapper'
import { RenderBlock } from '@/blocks/registry'
import { resolveTheme, themeToCSS } from '@/lib/theme-presets'
import { useGoogleFonts } from '@/lib/useGoogleFonts'
import { splitAppShell } from '@/lib/app-shell'
import { attachImageFallback } from '@/lib/image-fallback'
import type { BlockConfig } from '@/blocks/types'
import { CanvasInteractions } from './canvas/CanvasInteractions'
import type { DesignNode } from '@/lib/composition/types'

export function Canvas() {
  const blocks = useConfigStore((s) => {
    const pages = s.config.pages
    if (!pages || pages.length === 0) return s.config.blocks
    const page = pages.find((p) => p.id === s.activePageId) ?? pages[0]
    return page.blocks
  })
  const theme = useConfigStore((s) => s.config.theme)
  const { selectedBlockId, selectBlock, viewport } = useEditorStore()

  const resolved = useMemo(() => resolveTheme(theme), [theme])
  const cssVars = useMemo(() => themeToCSS(resolved), [resolved])
  const nodeFonts = useMemo(() => {
    const out = new Set<string>()
    const walk = (n: DesignNode) => {
      const f = n.style?.font
      if (f && f !== 'display' && f !== 'sans' && f !== 'mono') out.add(f)
      for (const r of [n.responsive?.tablet?.font, n.responsive?.mobile?.font]) if (r && !['display', 'sans', 'mono'].includes(r)) out.add(r)
      n.children?.forEach(walk)
    }
    for (const b of blocks) if (b.type === 'composition' && b.props.root) walk(b.props.root as DesignNode)
    return [...out]
  }, [blocks])
  useGoogleFonts([resolved.fontSans, resolved.fontDisplay, resolved.fontMono, ...nodeFonts])

  const maxWidth = viewport === 'desktop' ? '1280px' : viewport === 'tablet' ? '768px' : '375px'

  if (blocks.length === 0) {
    return <CanvasEmpty />
  }

  const shell = splitAppShell(blocks)
  const renderOne = (block: BlockConfig) => (
    <BlockWrapper
      key={block.id}
      block={block}
      isSelected={selectedBlockId === block.id}
      onSelect={() => selectBlock(block.id)}
    >
      <RenderBlock block={block} />
    </BlockWrapper>
  )

  const canvasContent = (
    <div
      ref={attachImageFallback}
      className="themed-canvas @container border rounded-md min-h-[400px] relative z-[1] overflow-hidden"
      style={{ width: viewport === 'desktop' ? '100%' : maxWidth, maxWidth, ...cssVars, fontFamily: 'var(--font-sans)', color: 'var(--color-text-0)', backgroundColor: 'var(--color-bg-1)', borderColor: 'var(--color-border-default)' } as React.CSSProperties}
      onClick={(e) => {
        if (e.target === e.currentTarget) selectBlock(null)
      }}
      role="region"
      data-pf-canvas
      aria-label={`Site preview, ${blocks.length} blocks, ${viewport} viewport`}
    >
      {shell.rail ? (
        // App shell: navigation rail on the left, screen content on the right
        <div className="flex flex-col @md:flex-row min-h-[640px]">
          <div className="@md:w-60 shrink-0 @md:sticky @md:top-0 @md:self-stretch">{renderOne(shell.rail)}</div>
          <div className="flex-1 min-w-0 @container">{shell.content.map(renderOne)}</div>
        </div>
      ) : (
        shell.content.map(renderOne)
      )}
      {shell.tabs && <div className="sticky bottom-0 z-[2]">{renderOne(shell.tabs)}</div>}
    </div>
  )

  return (
    <div className="flex-1 flex items-start justify-center p-6 overflow-auto relative">
      <CanvasInteractions />
      {viewport === 'tablet' ? (
        <div className="relative z-[1]">
          {/* Tablet frame: a plain bezel, so the preview reads as a device without decoration */}
          <div className="border-[10px] border-bg-4 rounded-xl bg-bg-4">
            <div className="rounded-sm overflow-hidden">{canvasContent}</div>
          </div>
        </div>
      ) : viewport === 'mobile' ? (
        <div className="relative z-[1]">
          <div className="border-[10px] border-bg-4 rounded-lg bg-bg-4">
            <div className="rounded-md overflow-hidden">{canvasContent}</div>
          </div>
        </div>
      ) : (
        canvasContent
      )}
    </div>
  )
}
