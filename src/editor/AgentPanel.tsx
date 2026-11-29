import { useState, useRef, useEffect } from 'react'
import { Send, Check, X, Sparkles, Layers, Zap, Sliders } from 'lucide-react'
import { toast } from 'sonner'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { blockMetadata } from '@/lib/block-metadata'
import { themePresets } from '@/lib/theme-presets'
import { regenerateBlockWithAI } from '@/lib/generate-block'
import type { BlockConfig } from '@/blocks/types'

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  text: string
  applied?: boolean
  patch?: {
    path: string
    blockId?: string
    propKey?: string
    value?: unknown
    added?: string[]
    removed?: string[]
  }
}

const initialMessages: ChatMessage[] = [
  {
    id: '1',
    role: 'agent',
    text: 'Hi! I am your ProtoForge AI Assistant. Select any element on canvas to target it directly, or ask me to add sections, alter themes, or re-structure your prototype.',
  },
]

function TypingIndicator() {
  return (
    <div className="self-start flex gap-1 px-4 py-3 bg-indigo-500/10 rounded-xl rounded-bl-sm border border-indigo-500/20">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-indigo-500 opacity-40"
          style={{
            animation: 'typeDot 1.4s infinite',
            animationDelay: `${i * 0.2}s`,
          }}
        />
      ))}
      <style>{`
        @keyframes typeDot {
          0%, 60%, 100% { opacity: 0.4; transform: translateY(0); }
          30% { opacity: 1; transform: translateY(-3px); }
        }
      `}</style>
    </div>
  )
}

export function AgentPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [input, setInput] = useState('')
  const [showTyping, setShowTyping] = useState(false)
  const updateBlockProps = useConfigStore((s) => s.updateBlockProps)
  const addBlock = useConfigStore((s) => s.addBlock)
  const removeBlock = useConfigStore((s) => s.removeBlock)
  const updateBlock = useConfigStore((s) => s.updateBlock)
  const setTheme = useConfigStore((s) => s.setTheme)
  const config = useConfigStore((s) => s.config)
  const activePageId = useConfigStore((s) => s.activePageId)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Get current active blocks
  const currentBlocks = config.pages && config.pages.length > 0
    ? (config.pages.find((p) => p.id === activePageId) ?? config.pages[0]).blocks
    : config.blocks

  // Find currently targeted block
  const selectedBlock = currentBlocks.find((b) => b.id === selectedBlockId)
  const selectedBlockMeta = selectedBlock ? blockMetadata.find((m) => m.type === selectedBlock.type) : null

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, showTyping])

  function handleApply(msg: ChatMessage) {
    if (!msg.patch?.blockId || !msg.patch?.propKey || msg.patch?.value === undefined) {
      toast.error('Cannot apply: missing patch data')
      return
    }
    updateBlockProps(msg.patch.blockId, { [msg.patch.propKey]: msg.patch.value })
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, applied: true } : m))
    )
    toast.success('AI refinement applied')
  }

  function handleReject(msg: ChatMessage) {
    setMessages((prev) =>
      prev.map((m) => (m.id === msg.id ? { ...m, applied: false, patch: undefined } : m))
    )
    toast('Patch rejected')
  }

  function applyTargetedAction(action: 'rewrite' | 'variant' | 'cta' | 'compact') {
    if (!selectedBlock) return

    if (action === 'variant') {
      const variants = selectedBlockMeta?.variants || ['default']
      const currentIndex = variants.indexOf(selectedBlock.variant)
      const nextVariant = variants[(currentIndex + 1) % variants.length]
      updateBlock(selectedBlock.id, { variant: nextVariant })
      toast.success(`Switched ${selectedBlock.type} to "${nextVariant}" layout`)
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}`,
          role: 'agent',
          text: `Switched targeted ${selectedBlock.type} block to the "${nextVariant}" layout variant.`,
        },
      ])
      return
    }

    if (action === 'rewrite') {
      const currentHeadline = String(selectedBlock.props.headline || selectedBlock.props.title || 'Next-Gen Experience')
      const newHeadline = `Elevate Your Results with ${selectedBlock.type.toUpperCase()}`
      const propKey = selectedBlock.props.headline ? 'headline' : 'title'

      updateBlockProps(selectedBlock.id, { [propKey]: newHeadline })
      toast.success(`Regenerated headline for ${selectedBlock.type}`)
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}`,
          role: 'agent',
          text: `Targeted update: Rewrote headline for ${selectedBlock.type}.`,
          applied: true,
          patch: {
            path: `blocks[${selectedBlock.id}].props.${propKey}`,
            blockId: selectedBlock.id,
            propKey,
            value: newHeadline,
            removed: [`"${currentHeadline}"`],
            added: [`"${newHeadline}"`],
          },
        },
      ])
      return
    }

    if (action === 'cta') {
      const ctaKey = selectedBlock.props.primaryCta ? 'primaryCta' : (selectedBlock.props.buttonText ? 'buttonText' : 'ctaText')
      const newCTA = 'Get Started Now — 14 Days Free'
      updateBlockProps(selectedBlock.id, { [ctaKey]: newCTA })
      toast.success('Updated CTA button')
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}`,
          role: 'agent',
          text: `Targeted update: Enhanced high-converting call to action.`,
          applied: true,
        },
      ])
      return
    }

    if (action === 'compact') {
      updateBlock(selectedBlock.id, { variant: 'minimal' })
      toast.success('Made layout more compact')
    }
  }

  async function handleSend() {
    const text = input.trim()
    if (!text) return

    const userMsg: ChatMessage = { id: `msg-${Date.now()}`, role: 'user', text }
    setMessages((prev) => [...prev, userMsg])
    setInput('')
    setShowTyping(true)

    const lower = text.toLowerCase()

    // 1. If a block is currently selected, prioritize targeted element modification
    let aiEditError: string | null = null
    if (selectedBlock) {
      if (lower.includes('delete') || lower.includes('remove')) {
        setShowTyping(false)
        const removedType = selectedBlock.type
        removeBlock(selectedBlock.id)
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}`,
            role: 'agent',
            text: `Removed the ${removedType} block from the canvas.`,
          },
        ])
        toast.success(`Removed ${removedType} block`)
        return
      }

      if (lower.includes('variant') || lower.includes('layout') || lower.includes('style')) {
        setShowTyping(false)
        const variants = selectedBlockMeta?.variants || ['default']
        const found = variants.find((v) => lower.includes(v))
        const targetVariant = found || variants[(variants.indexOf(selectedBlock.variant) + 1) % variants.length]
        updateBlock(selectedBlock.id, { variant: targetVariant })
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}`,
            role: 'agent',
            text: `Switched targeted ${selectedBlock.type} to "${targetVariant}" variant.`,
          },
        ])
        toast.success(`Variant changed to ${targetVariant}`)
        return
      }

      // True AI / Generative property modification on selected block
      try {
        const { updatedProps, explanation } = await regenerateBlockWithAI(selectedBlock, text)
        setShowTyping(false)
        updateBlockProps(selectedBlock.id, updatedProps)
        setMessages((prev) => [
          ...prev,
          {
            id: `msg-${Date.now()}`,
            role: 'agent',
            text: `Targeted update applied: ${explanation}`,
            applied: true,
            patch: {
              path: `blocks[${selectedBlock.id}].props`,
              blockId: selectedBlock.id,
              propKey: 'props',
              value: updatedProps,
            },
          },
        ])
        toast.success(`Refined ${selectedBlock.type}`)
        return
      } catch (err) {
        console.error(err)
        aiEditError = err instanceof Error ? err.message : 'AI edit failed'
      }
    }

    setShowTyping(false)

    // 2. Global Add Block
    const addMatch = lower.match(/add\s+(?:a\s+)?([a-z-]+)/)
    if (addMatch) {
      const queryType = addMatch[1].replace(/s$/, '').toLowerCase()
      const meta = blockMetadata.find(
        (b) =>
          b.type === queryType ||
          b.type.includes(queryType) ||
          b.label.toLowerCase().includes(queryType) ||
          (queryType === 'table' && b.type === 'data-table') ||
          (queryType === 'kanban' && b.type === 'kanban-board') ||
          (queryType === 'chart' && b.type === 'dashboard-chart') ||
          (queryType === 'metric' && b.type === 'dashboard-stats') ||
          (queryType === 'bento' && b.type === 'bento-grid') ||
          (queryType === 'product' && b.type === 'product-grid')
      )
      if (meta) {
        const newBlock: BlockConfig = {
          id: `block-${meta.type}-${Date.now()}`,
          type: meta.type,
          variant: meta.variants[0],
          props: { ...meta.defaultProps },
        }
        addBlock(newBlock)
        setMessages((prev) => [
          ...prev,
          { id: `msg-${Date.now()}`, role: 'agent', text: `Added a new ${meta.label} section to your canvas.` },
        ])
        toast.success(`${meta.label} added`)
        return
      }
    }

    // 3. Global Theme change
    if (lower.includes('theme') || lower.includes('dark') || lower.includes('light') || lower.includes('minimal')) {
      let targetPreset = themePresets[0]
      if (lower.includes('dark') || lower.includes('cyber')) {
        targetPreset = themePresets.find((p) => p.id === 'cyber' || p.id === 'slate') || themePresets[0]
      } else if (lower.includes('minimal') || lower.includes('clean') || lower.includes('light')) {
        targetPreset = themePresets.find((p) => p.id === 'clean' || p.id === 'ivory') || themePresets[1]
      } else if (lower.includes('warm') || lower.includes('amber')) {
        targetPreset = themePresets.find((p) => p.id === 'amber') || themePresets[2]
      }
      setTheme(targetPreset.theme)
      setMessages((prev) => [
        ...prev,
        { id: `msg-${Date.now()}`, role: 'agent', text: `Applied the ${targetPreset.name} theme palette.` },
      ])
      toast.success(`Theme updated to ${targetPreset.name}`)
      return
    }

    // Fallback
    if (aiEditError) {
      toast.error(aiEditError)
      setMessages((prev) => [
        ...prev,
        { id: `msg-${Date.now()}`, role: 'agent', text: `AI edit not applied. ${aiEditError}` },
      ])
      return
    }
    setMessages((prev) => [
      ...prev,
      {
        id: `msg-${Date.now()}`,
        role: 'agent',
        text: selectedBlock
          ? `I can modify this ${selectedBlock.type} block for you. Try clicking the quick actions above or ask to "rewrite headline", "make it split layout", or "add demo button".`
          : 'Select any element on canvas to target it, or ask to "add a pricing section", "switch to minimal theme", or "add FAQ".',
      },
    ])
  }

  return (
    <div className="flex flex-col flex-1 overflow-hidden bg-bg-1">
      {/* Targeted Element Banner */}
      {selectedBlock ? (
        <div className="p-3 bg-indigo-500/10 border-b border-indigo-500/20 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold text-indigo-400 flex items-center gap-1.5">
              <Sparkles size={13} className="text-indigo-400" /> Targeted: {selectedBlockMeta?.label || selectedBlock.type}
            </span>
            <span className="text-[10px] text-text-3 font-mono px-1.5 py-0.5 rounded bg-bg-2 border border-border-default">
              {selectedBlock.variant}
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              onClick={() => applyTargetedAction('rewrite')}
              className="px-2 py-1 rounded text-[10.5px] font-medium bg-bg-2 hover:bg-bg-3 border border-border-default hover:border-indigo-400/40 text-text-1 hover:text-text-0 transition-all flex items-center gap-1"
            >
              <Zap size={11} className="text-indigo-400" /> Rewrite Copy
            </button>
            <button
              onClick={() => applyTargetedAction('variant')}
              className="px-2 py-1 rounded text-[10.5px] font-medium bg-bg-2 hover:bg-bg-3 border border-border-default hover:border-indigo-400/40 text-text-1 hover:text-text-0 transition-all flex items-center gap-1"
            >
              <Layers size={11} className="text-indigo-400" /> Next Variant
            </button>
            <button
              onClick={() => applyTargetedAction('cta')}
              className="px-2 py-1 rounded text-[10.5px] font-medium bg-bg-2 hover:bg-bg-3 border border-border-default hover:border-indigo-400/40 text-text-1 hover:text-text-0 transition-all flex items-center gap-1"
            >
              <Sliders size={11} className="text-indigo-400" /> Punchy CTA
            </button>
          </div>
        </div>
      ) : (
        <div className="px-3 py-2 bg-bg-2/50 border-b border-border-default text-text-3 text-[11px] flex items-center gap-1.5">
          <Sparkles size={12} className="text-text-3" /> Click any canvas component to target it with AI
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`max-w-[94%] px-3 py-2.5 rounded-xl text-[12.5px] leading-relaxed ${
              msg.role === 'user'
                ? 'self-end bg-bg-3 text-text-0 rounded-br-sm'
                : 'self-start bg-indigo-500/10 text-text-0 rounded-bl-sm border border-indigo-500/20'
            }`}
          >
            {msg.text}

            {/* JSON patch diff */}
            {msg.patch && (
              <div className="bg-bg-2 border border-border-default rounded-md p-2 mt-2 font-mono text-[10.5px] leading-relaxed">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-sans text-[9px] font-semibold uppercase tracking-wider text-text-3">
                    JSON Patch
                  </span>
                  {!msg.applied && (
                    <div className="flex gap-1">
                      <button
                        onClick={() => handleApply(msg)}
                        className="px-1.5 py-0.5 rounded text-[9px] bg-indigo-600 text-white hover:bg-indigo-700 transition-colors flex items-center gap-0.5"
                      >
                        <Check size={9} /> Apply
                      </button>
                      <button
                        onClick={() => handleReject(msg)}
                        className="px-1.5 py-0.5 rounded text-[9px] bg-status-red/10 text-status-red hover:bg-status-red/20 transition-colors flex items-center gap-0.5"
                      >
                        <X size={9} /> Reject
                      </button>
                    </div>
                  )}
                  {msg.applied && (
                    <span className="text-[9px] text-indigo-400 font-medium flex items-center gap-0.5">
                      <Check size={9} /> Applied
                    </span>
                  )}
                </div>
                <div className="text-text-3 text-[10px] mb-1">{msg.patch.path}</div>
                {msg.patch.removed?.map((line, i) => (
                  <div key={`r-${i}`} className="text-status-red line-through opacity-60">
                    - {line}
                  </div>
                ))}
                {msg.patch.added?.map((line, i) => (
                  <div key={`a-${i}`} className="text-indigo-400">
                    + {line}
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
        {showTyping && <TypingIndicator />}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="p-2.5 border-t border-border-default bg-bg-1">
        <div className="flex gap-1.5">
          <input
            type="text"
            aria-label="Ask AI to change the design"
            placeholder={selectedBlock ? `Ask AI to modify this ${selectedBlock.type}...` : "Ask AI or describe change..."}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') handleSend() }}
            className="flex-1 px-3 py-2 rounded-lg border border-border-default bg-bg-2 text-text-0 text-[13px] outline-none focus:border-indigo-500 placeholder:text-text-3"
          />
          <button
            onClick={handleSend}
            className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white shrink-0 hover:bg-indigo-700 transition-colors shadow-sm"
            aria-label="Send message"
          >
            <Send size={14} />
          </button>
        </div>
      </div>
    </div>
  )
}
