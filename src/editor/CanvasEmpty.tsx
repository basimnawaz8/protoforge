import { Plus } from '@/lib/ui-icons'
import { toast } from 'sonner'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { blockMetadata } from '@/lib/block-metadata'
import type { BlockConfig } from '@/blocks/types'

export function CanvasEmpty() {
  const addBlock = useConfigStore((s) => s.addBlock)
  const selectBlock = useEditorStore((s) => s.selectBlock)

  function handleAddBlock() {
    const heroMeta = blockMetadata.find((b) => b.type === 'hero')!
    const block: BlockConfig = {
      id: `block-${Date.now()}`,
      type: heroMeta.type,
      variant: heroMeta.variants[0],
      props: { ...heroMeta.defaultProps },
    }
    addBlock(block)
    selectBlock(block.id)
    toast('Hero block added')
  }

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center p-10 relative z-[1]">
      <h3 className="text-lg font-semibold text-text-0 font-display">Canvas is Empty</h3>
      <p className="text-[13px] text-text-2 max-w-[360px] leading-relaxed">
        Start building your prototype by adding a hero section, generating components with the AI Assistant, or dragging blocks from the left panel.
      </p>
      <button
        onClick={handleAddBlock}
        className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-[12.5px] font-semibold hover:bg-indigo-700 transition-all flex items-center gap-1.5 shadow-sm"
      >
        <Plus size={14} />
        Add Hero Section
      </button>
    </div>
  )
}
