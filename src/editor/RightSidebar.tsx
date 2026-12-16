import { useEffect } from 'react'
import { MousePointer2 } from '@/lib/ui-icons'
import { useEditorStore } from '@/store/editorStore'
import { useConfigStore } from '@/store/configStore'
import { PropertiesPanel } from './PropertiesPanel'
import { DesignPanel } from './DesignPanel'
import { AgentPanel } from './AgentPanel'
import { StitchPanel } from './StitchPanel'

type Tab = 'properties' | 'design' | 'ai' | 'enhancer'

export function RightSidebar() {
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const blocks = useConfigStore((s) => {
    const pages = s.config.pages
    if (!pages || pages.length === 0) return s.config.blocks
    const page = pages.find((p) => p.id === s.activePageId) ?? pages[0]
    return page.blocks
  })
  const selectedBlock = blocks.find((b) => b.id === selectedBlockId)
  const tab = useEditorStore((s) => s.rightTab) as Tab
  const storeSetTab = useEditorStore((s) => s.setRightSidebarTab)
  const setTab = (t: Tab | ((p: Tab) => Tab)) => storeSetTab(typeof t === 'function' ? t(useEditorStore.getState().rightTab as Tab) : t)

  // Auto-switch to Properties when a block is selected (but stay in the AI
  // tab, where selecting a block sets the target of the next AI edit)
  useEffect(() => {
    if (selectedBlock) setTab((t) => (t === 'ai' || t === 'enhancer' ? t : 'properties'))
  }, [selectedBlock?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const activeTab = tab

  return (
    <div className="hidden md:flex w-[280px] bg-bg-1 border-l border-border-default flex-col shrink-0">
      {/* Tabs */}
      <div className="flex border-b border-border-default shrink-0">
        <button
          onClick={() => setTab('properties')}
          className={`flex-1 py-2 text-[11px] font-medium transition-colors ${
            activeTab === 'properties'
              ? 'text-text-0 border-b border-indigo-500 font-semibold'
              : 'text-text-3 hover:text-text-1'
          }`}
        >
          Properties
        </button>
        <button
          onClick={() => setTab('design')}
          className={`flex-1 py-2 text-[11px] font-medium transition-colors ${
            activeTab === 'design'
              ? 'text-text-0 border-b border-indigo-500 font-semibold'
              : 'text-text-3 hover:text-text-1'
          }`}
        >
          Design
        </button>
        <button
          onClick={() => setTab('ai')}
          className={`flex-1 py-2 text-[11px] font-medium transition-colors ${
            activeTab === 'ai'
              ? 'text-text-0 border-b border-indigo-500 font-semibold'
              : 'text-text-3 hover:text-text-1'
          }`}
        >
          AI
        </button>
        <button
          onClick={() => setTab('enhancer')}
          title="UI UX Enhancer (Google Stitch)"
          data-testid="tab-enhancer"
          className={`flex-1 py-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
            activeTab === 'enhancer'
              ? 'text-text-0 border-b border-indigo-500 font-semibold'
              : 'text-text-3 hover:text-text-1'
          }`}
        >
          Enhancer
        </button>
      </div>

      {/* Content */}
      <div className={`flex-1 ${activeTab === 'ai' || activeTab === 'enhancer' ? 'flex flex-col min-h-0' : 'overflow-y-auto'}`}>
        {activeTab === 'enhancer' ? (
          <StitchPanel />
        ) : activeTab === 'ai' ? (
          <AgentPanel />
        ) : activeTab === 'design' ? (
          <DesignPanel />
        ) : selectedBlock ? (
          <>
            <PropertiesPanel block={selectedBlock} />
            <div className="mt-auto px-3.5 py-2.5 font-mono text-[10.5px] text-text-3 break-all border-t border-border-subtle">
              config.blocks[{blocks.indexOf(selectedBlock)}]
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-6 py-16 gap-3">
            <div className="w-10 h-10 rounded-lg bg-bg-3 border border-border-default flex items-center justify-center">
              <MousePointer2 size={16} className="text-text-3" />
            </div>
            <div>
              <p className="text-text-1 text-[12px] font-medium">Click a block to edit</p>
              <p className="text-text-3 text-[11px] mt-1">Select any block on the canvas to see its properties here</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
