import { useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useEditorStore } from '@/store/editorStore'
import { useConfigStore } from '@/store/configStore'
import { parentOf, removeNode } from '@/lib/composition/tree'
import type { DesignNode } from '@/lib/composition/types'

export function useKeyboardShortcuts() {
  const navigate = useNavigate()
  const location = useLocation()
  const { toggleJsonDrawer, toggleHistory, toggleShortcutsModal, togglePreview, selectBlock } = useEditorStore()
  const { undo, redo } = useConfigStore()

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      // Don't fire in inputs
      const tag = (e.target as HTMLElement).tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement).isContentEditable) return

      // Nav shortcuts: 1-5
      if (!e.metaKey && !e.ctrlKey && !e.altKey) {
        switch (e.key) {
          case '1': e.preventDefault(); navigate('/'); return
          case '2': e.preventDefault(); navigate('/editor'); return
          case '3': e.preventDefault(); navigate('/components'); return
          case '4': e.preventDefault(); navigate('/deploy'); return
          case '5': e.preventDefault(); navigate('/settings'); return
          case '?': e.preventDefault(); toggleShortcutsModal(); return
        }
      }

      // Editor shortcuts (only on editor page)
      if (location.pathname === '/editor') {
        if (!e.metaKey && !e.ctrlKey) {
          switch (e.key) {
            case 'j': case 'J': e.preventDefault(); toggleJsonDrawer(); return
            case 'h': case 'H': e.preventDefault(); toggleHistory(); return
            case 'p': case 'P': e.preventDefault(); togglePreview(); return
            case 'Escape': {
              e.preventDefault()
              // Escape walks up from an element to its parent, then clears the selection
              const { selectedBlockId, selectedNodeId, selectNode } = useEditorStore.getState()
              const block = selectedBlockId ? useConfigStore.getState().getActivePageBlocks().find((b) => b.id === selectedBlockId) : undefined
              if (block?.type === 'composition' && selectedNodeId) {
                const parent = parentOf(block.props.root as DesignNode, selectedNodeId)
                selectNode(block.id, parent ? parent.id : null)
                if (!parent) selectBlock(null)
              } else selectBlock(null)
              return
            }
            case 'Delete':
            case 'Backspace': {
              const { selectedBlockId, selectedNodeId, selectNode } = useEditorStore.getState()
              const cfg = useConfigStore.getState()
              const block = selectedBlockId ? cfg.getActivePageBlocks().find((b) => b.id === selectedBlockId) : undefined
              if (block?.type === 'composition' && selectedNodeId) {
                const root = block.props.root as DesignNode
                if (selectedNodeId === root.id) return
                e.preventDefault()
                const parent = parentOf(root, selectedNodeId)
                cfg.updateBlockProps(block.id, { root: removeNode(root, selectedNodeId) })
                selectNode(block.id, parent?.id ?? null)
              }
              return
            }
          }
        }

        // Undo/Redo
        if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
          e.preventDefault()
          if (e.shiftKey) redo()
          else undo()
          return
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [navigate, location.pathname, toggleJsonDrawer, toggleHistory, toggleShortcutsModal, togglePreview, selectBlock, undo, redo])
}
