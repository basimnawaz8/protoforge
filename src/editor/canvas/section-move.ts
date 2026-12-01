import { useConfigStore } from '@/store/configStore'

export const NODE_DRAG_TYPE = 'application/x-protoforge-node'
export const BLOCK_DRAG_TYPE = 'application/x-protoforge-block'

/** Reorders sections: puts `id` before `beforeId` (or at the end). One undo step. */
export function moveSectionBefore(id: string, beforeId: string | null) {
  const cfg = useConfigStore.getState()
  const blocks = cfg.getActivePageBlocks()
  const from = blocks.findIndex((b) => b.id === id)
  if (from < 0) return
  let to = beforeId ? blocks.findIndex((b) => b.id === beforeId) : blocks.length
  if (to < 0) return
  if (from < to) to -= 1
  if (from !== to) cfg.moveBlock(from, to)
}
