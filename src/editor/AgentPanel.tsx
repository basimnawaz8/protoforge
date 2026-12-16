import { useState, useRef, useEffect } from 'react'
import { toast } from 'sonner'
import { useConfigStore } from '@/store/configStore'
import { useEditorStore } from '@/store/editorStore'
import { blockMetadata } from '@/lib/block-metadata'
import { refineNodeWithAI, refineThemeWithAI, regenerateBlockWithAI } from '@/lib/generate-block'
import { bundleToPage, generateDesign, getEngineMode, provenanceLine } from '@/lib/design-engine'
import { stitchEditScreens, type StitchDeviceType } from '@/lib/stitch-client'
import { DESIGN_DIRECTIONS } from '@/lib/design-directions'
import { findNode, nodeLabel } from '@/lib/composition/tree'
import type { DesignNode } from '@/lib/composition/types'
import type { BlockType } from '@/blocks/types'
import { createBlock } from '@/editor/canvas/library'
import { checkRequirements, extractRequirements } from '@/lib/prompt-requirements'

interface ChatMessage {
  id: string
  role: 'user' | 'agent'
  text: string
  tone?: 'error'
}

type Scope = 'element' | 'section' | 'theme' | 'page'

const QUICK: Record<Scope, string[]> = {
  element: ['Make this more editorial', 'Change its typography', 'Improve spacing', 'Make it more compact'],
  section: ['Redesign this section with a different layout', 'Make this section more premium', 'Make the layout more compact', 'Rewrite the copy to be more specific'],
  theme: ['Make the background darker', 'Use a warmer palette', 'Change to a serif display font', 'Make corners sharper'],
  page: ['Make the whole design more editorial', 'Simplify the page', 'Make it feel more premium'],
}

function Pending() {
  return (
    <div className="self-start flex flex-col gap-1.5 w-[70%]" aria-label="Waiting for the AI">
      <div className="h-2.5 rounded bg-bg-3 animate-pulse" />
      <div className="h-2.5 rounded bg-bg-3 animate-pulse w-4/5" />
    </div>
  )
}

/**
 * AI editing panel. Every action here is a real model call that edits the
 * structured design (one element, one section, the theme, or the whole page);
 * there are no canned or simulated edits. All results go through undo.
 */
export function AgentPanel() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 'intro', role: 'agent', text: 'Select an element or section on the canvas to edit just that part, or choose Theme or Whole page. Every request here is sent to the AI model and edits the design data; you can undo any change.' },
  ])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [scopeOverride, setScopeOverride] = useState<Scope | null>(null)
  const [direction, setDirection] = useState('auto')
  const abortRef = useRef<AbortController | null>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const config = useConfigStore((s) => s.config)
  const activePageId = useConfigStore((s) => s.activePageId)
  const updateBlockProps = useConfigStore((s) => s.updateBlockProps)
  const updateBlock = useConfigStore((s) => s.updateBlock)
  const updateTheme = useConfigStore((s) => s.updateTheme)
  const replaceConfig = useConfigStore((s) => s.replaceConfig)
  const addBlock = useConfigStore((s) => s.addBlock)
  const updatePage = useConfigStore((s) => s.updatePage)
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId)
  const selectedNodeId = useEditorStore((s) => s.selectedNodeId)
  const lastGeneration = useEditorStore((s) => s.lastGeneration)
  const setLastGeneration = useEditorStore((s) => s.setLastGeneration)

  const blocks = config.pages && config.pages.length > 0 ? (config.pages.find((p) => p.id === activePageId) ?? config.pages[0]).blocks : config.blocks
  const block = blocks.find((b) => b.id === selectedBlockId)
  const node = block?.type === 'composition' && selectedNodeId ? findNode(block.props.root as DesignNode, selectedNodeId) : undefined
  const isRootNode = !!node && node.id === (block?.props.root as DesignNode | undefined)?.id
  const autoScope: Scope = node && !isRootNode ? 'element' : block ? 'section' : 'page'
  const scope: Scope = scopeOverride && (scopeOverride !== 'element' || node) && (scopeOverride !== 'section' || block) ? scopeOverride : autoScope
  const blockLabel = block ? (block.type === 'composition' ? String((block.props.root as DesignNode).name || 'Section') : blockMetadata.find((m) => m.type === block.type)?.label || block.type) : ''

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, busy])
  useEffect(() => setScopeOverride(null), [selectedBlockId, selectedNodeId])
  useEffect(() => () => abortRef.current?.abort(), [])

  const say = (text: string, tone?: 'error') => setMessages((m) => [...m, { id: `m-${Date.now()}-${m.length}`, role: 'agent', text, tone }])
  const modelNote = (model?: string) => (model ? ` (${model})` : '')

  async function run(text: string) {
    const instruction = text.trim()
    if (!instruction || busy) return
    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: 'user', text: instruction }])
    setInput('')
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      if (scope === 'element' && block && node) {
        const r = await refineNodeWithAI(block, node.id, instruction, controller.signal, config.theme)
        updateBlockProps(block.id, { root: r.root })
        say(`${r.explanation} Only "${nodeLabel(node)}" was changed${modelNote(r.model)}.`)
      } else if (scope === 'section' && block) {
        const r = await regenerateBlockWithAI(block, instruction, controller.signal, config.theme)
        if (r.replacementBlock) {
          updateBlock(block.id, { type: 'composition', variant: 'default', props: r.replacementBlock.props })
          say(`${r.explanation} The ${blockLabel} section was rebuilt as editable elements${modelNote(r.model)}.`)
        } else if (r.updatedProps) {
          updateBlockProps(block.id, r.updatedProps)
          say(`${r.explanation}${modelNote(r.model)}`)
        }
      } else if (scope === 'theme') {
        const r = await refineThemeWithAI(config.theme ?? {}, instruction, controller.signal)
        updateTheme(r.theme)
        say(`${r.explanation} Layout and content were not changed${modelNote(r.model)}.`)
      } else {
        const mode = getEngineMode()
        const page = config.pages?.find((p) => p.id === activePageId) ?? config.pages?.[0]
        const meta = page?.stitchMeta
        if (mode !== 'gemini' && page && meta) {
          // Page came from Stitch: redesign it on Stitch (edit_screens). No silent engine switch mid-edit.
          say('Sent to UI UX Enhancer (Google Stitch). A redesign usually takes one to three minutes.')
          const op = await stitchEditScreens(
            { projectId: meta.projectId, selectedScreenIds: [meta.screenId], prompt: instruction, deviceType: (meta.deviceType as StitchDeviceType) || 'DESKTOP' },
            { signal: controller.signal },
          )
          if (!op.bundles.length) throw new Error('Stitch did not return a redesigned screen, so nothing was changed.')
          const imp = bundleToPage(op.bundles[0], { prompt: instruction, pageId: page.id, pageName: page.name })
          updatePage(page.id, { blocks: imp.page.blocks, stitchMeta: imp.page.stitchMeta, provenance: imp.page.provenance }, 'Stitch redesign')
          say(`Redesigned on UI UX Enhancer (Google Stitch) and converted into ${imp.page.stitchMeta?.report.editableNodes ?? 0} editable elements. Undo restores the previous version.`)
        } else {
          const base = lastGeneration?.prompt || config.name
          const prompt = `${base}\n\nRevision request: ${instruction}`
          const r = await generateDesign({ prompt, mode, direction: direction === 'auto' ? undefined : direction, seed: Date.now(), signal: controller.signal })
          if (r.engine === 'synthesizer') throw new Error(r.fallbackReason || 'No live AI engine was reachable, so nothing was changed.')
          replaceConfig(r.config, 'AI redesign')
          setLastGeneration({
            prompt: base,
            source: 'ai',
            engine: r.engine,
            provider: r.provider,
            model: r.model,
            attempts: r.attempts,
            fallbackFrom: r.fallbackFrom,
            fallbackReason: r.fallbackReason,
            stitchProjectId: r.stitch?.projectId,
            direction: r.gemini?.direction,
            brief: r.gemini?.brief,
            lint: r.gemini?.lint,
            requirements: r.gemini?.requirements,
            at: Date.now(),
          })
          say(`${provenanceLine(r)}${r.fallbackReason ? ` ${r.fallbackReason}` : ''} Undo restores the previous version.`)
        }
      }
      toast.success('AI edit applied')
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') say('Cancelled. Nothing was changed.')
      else {
        const msg = err instanceof Error ? err.message : 'AI edit failed'
        say(`Not applied: ${msg}`, 'error')
        toast.error(msg)
      }
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  // Requirement check against the design as it is now (edits can fix or break it)
  const check = lastGeneration ? checkRequirements(config, extractRequirements(lastGeneration.prompt)) : null

  /**
   * Repair: adds what the request asked for and the design lacks, without
   * touching existing sections. Data widgets are inserted from the library
   * (with sample rows to replace); everything else becomes one new
   * AI-designed section.
   */
  async function repair() {
    if (!check || check.missing.length === 0 || busy || !lastGeneration) return
    const missing = check.missing
    setMessages((m) => [...m, { id: `u-${Date.now()}`, role: 'user', text: `Add the missing parts: ${missing.map((r) => r.label).join('; ')}` }])
    setBusy(true)
    const controller = new AbortController()
    abortRef.current = controller
    const insertAt = () => {
      const bs = useConfigStore.getState().getActivePageBlocks()
      const last = bs[bs.length - 1]
      const isFooter = !!last && (last.type === 'footer' || /footer/i.test(`${last.id} ${(last.props.root as DesignNode | undefined)?.name ?? ''}`))
      return isFooter ? bs.length - 1 : bs.length
    }
    const done: string[] = []
    try {
      const seen = new Set<string>()
      for (const r of missing) {
        if (!r.widget || seen.has(r.widget)) continue
        seen.add(r.widget)
        const b = createBlock(r.widget as BlockType)
        if (!b) continue
        if (r.widget === 'app-sidebar') {
          if (r.id === 'mobile') b.variant = 'bottom-tabs'
          addBlock(b, r.id === 'mobile' ? undefined : 0)
        } else addBlock(b, insertAt())
        done.push(`${r.label} (library widget with sample data to replace)`)
      }
      const rest = missing.filter((r) => !r.widget)
      if (rest.length > 0) {
        const blank = createBlock('composition')!
        const instruction = `Design a new section for this product: "${lastGeneration.prompt.slice(0, 600)}". The section must provide ${rest.map((r) => r.label).join('; ')}. Use real, specific content for this product (no invented reviews, ratings, logos or statistics). Match the existing theme.`
        const res = await regenerateBlockWithAI(blank, instruction, controller.signal, config.theme)
        const props = res.replacementBlock?.props ?? res.updatedProps
        if (!props) throw new Error('The AI response did not contain a section')
        addBlock({ ...blank, props }, insertAt())
        done.push(...rest.map((r) => r.label))
      }
      say(`Added ${done.join('; ')}. Existing sections were not changed. Undo removes each addition.`)
      toast.success('Missing parts added')
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') say('Cancelled.' + (done.length ? ` Already added: ${done.join('; ')}.` : ' Nothing was changed.'))
      else {
        const msg = err instanceof Error ? err.message : 'Repair failed'
        say(`Not fully applied: ${msg}${done.length ? ` Already added: ${done.join('; ')}.` : ''}`, 'error')
        toast.error(msg)
      }
    } finally {
      setBusy(false)
      abortRef.current = null
    }
  }

  const target =
    scope === 'element' && node ? `Element: ${nodeLabel(node)}` : scope === 'section' && block ? `Section: ${blockLabel}` : scope === 'theme' ? 'Theme (colours, type, shape)' : 'Whole page'

  return (
    <div className="flex flex-col flex-1 overflow-hidden bg-bg-1">
      <div className="p-3 border-b border-border-default flex flex-col gap-2">
        <div role="radiogroup" aria-label="What the AI should edit" className="flex rounded border border-border-default overflow-hidden">
          {(['element', 'section', 'theme', 'page'] as Scope[]).map((s) => {
            const disabled = (s === 'element' && (!node || isRootNode)) || (s === 'section' && !block)
            return (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={scope === s}
                disabled={disabled}
                onClick={() => setScopeOverride(s)}
                className={`flex-1 py-1 text-[10.5px] capitalize ${scope === s ? 'bg-indigo-500/20 text-text-0' : 'bg-bg-2 text-text-3 hover:text-text-1'} disabled:opacity-30 disabled:cursor-not-allowed`}
              >
                {s === 'page' ? 'Whole page' : s}
              </button>
            )
          })}
        </div>
        <div className="text-[11.5px] text-text-1 truncate" aria-live="polite">{target}</div>
        {scope === 'page' && (
          <label className="flex items-center gap-2 text-[11px] text-text-3">
            Direction
            <select value={direction} onChange={(e) => setDirection(e.target.value)} className="flex-1 bg-bg-2 border border-border-default rounded px-1.5 py-1 text-[11px] text-text-1" aria-label="Direction for the redesign">
              <option value="auto">Auto (different each run)</option>
              {DESIGN_DIRECTIONS.map((d) => (
                <option key={d.id} value={d.id}>{d.name}</option>
              ))}
            </select>
          </label>
        )}
        <div className="flex flex-wrap gap-1">
          {QUICK[scope].map((q) => (
            <button key={q} type="button" disabled={busy} onClick={() => run(q)} className="px-2 py-1 rounded text-[10.5px] bg-bg-2 border border-border-default text-text-2 hover:text-text-0 hover:bg-bg-3 disabled:opacity-40">
              {q}
            </button>
          ))}
        </div>
      </div>

      {check && check.met.length + check.missing.length > 0 && (
        <section aria-label="What the request asked for" className="border-b border-border-default px-3 py-2 text-[11px] text-text-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-text-1">
              Request coverage: {check.met.length} of {check.met.length + check.missing.length}
            </span>
            {check.missing.length > 0 && (
              <button type="button" disabled={busy} onClick={repair} className="px-2 py-1 rounded text-[10.5px] bg-bg-2 border border-border-default text-text-0 hover:bg-bg-3 disabled:opacity-40">
                Add the missing parts
              </button>
            )}
          </div>
          <ul className="mt-1.5 space-y-0.5" aria-label="Requirements">
            {check.missing.map((r) => (
              <li key={r.id} className="text-text-0"><span className="text-status-red">Missing:</span> {r.label}</li>
            ))}
            {check.met.map((r) => (
              <li key={r.id}><span className="text-text-3">Found:</span> {r.label}</li>
            ))}
          </ul>
          <p className="mt-1 text-text-3">Checked by rules in code, not by AI, so a result can be wrong.</p>
        </section>
      )}

      {lastGeneration && (
        <details className="border-b border-border-default px-3 py-2 text-[11px] text-text-2">
          <summary className="cursor-pointer text-text-1">
            Last generation:{' '}
            {lastGeneration.engine === 'stitch'
              ? 'UI UX Enhancer (Google Stitch)'
              : lastGeneration.source === 'ai'
                ? `${lastGeneration.engine === 'ai' && lastGeneration.provider ? lastGeneration.provider : 'Gemini'}${modelNote(lastGeneration.model)}${lastGeneration.fallbackFrom ? ' as backup' : ''}`
                : 'offline rule-based synthesizer (not AI)'}
            {lastGeneration.direction ? `, ${lastGeneration.direction.name}` : ''}
          </summary>
          <div className="mt-2 space-y-2">
            {lastGeneration.attempts && lastGeneration.attempts.length > 0 && (
              <div>
                <div className="text-text-3 uppercase tracking-wider text-[9.5px] mb-1">Engine attempts, in order</div>
                <ul className="space-y-0.5">
                  {lastGeneration.attempts.map((a, i) => (
                    <li key={i}>
                      {a.engine === 'stitch' ? 'UI UX Enhancer (Stitch)' : 'Gemini engine'}: {a.ok ? `succeeded in ${Math.round(a.ms / 100) / 10}s` : a.skipped ? `skipped (${a.error})` : `failed (${a.error})`}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {lastGeneration.withImage && <p>Built from a reference image by Gemini.</p>}
            {lastGeneration.stitchText && lastGeneration.stitchText.length > 0 && (
              <div>
                <div className="text-text-3 uppercase tracking-wider text-[9.5px] mb-1">Stitch's own notes (as written by Stitch)</div>
                {lastGeneration.stitchText.map((t, i) => <p key={i}>{t}</p>)}
              </div>
            )}
            {lastGeneration.stitchSuggestions && lastGeneration.stitchSuggestions.length > 0 && (
              <p>Stitch suggested next: {lastGeneration.stitchSuggestions.join(' / ')}. Use them in the Enhancer tab.</p>
            )}
            {lastGeneration.direction && (
              <p>
                Direction {lastGeneration.direction.source === 'user' ? 'chosen by you' : 'sampled for variety'}: {lastGeneration.direction.name}.
                {lastGeneration.direction.moves?.length ? ` Suggested moves: ${lastGeneration.direction.moves.join(' ')}` : ''}
              </p>
            )}
            {lastGeneration.brief && (
              <div>
                <div className="text-text-3 uppercase tracking-wider text-[9.5px] mb-1">Model's design brief (as written by the model)</div>
                <dl className="grid grid-cols-[72px_1fr] gap-x-2 gap-y-0.5">
                  {Object.entries(lastGeneration.brief).map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-text-3">{k}</dt>
                      <dd className="text-text-1">{Array.isArray(v) ? v.join(', ') : String(v)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}
            {lastGeneration.lint && (
              <div>
                <div className="text-text-3 uppercase tracking-wider text-[9.5px] mb-1">Rule-based checks (code, not AI)</div>
                {lastGeneration.lint.fixes.length === 0 && lastGeneration.lint.warnings.length === 0 && <p>No issues found by the rules.</p>}
                <ul className="list-disc pl-4 space-y-0.5">
                  {lastGeneration.lint.fixes.map((f, i) => <li key={`f${i}`}>Fixed: {f}</li>)}
                  {lastGeneration.lint.warnings.map((w, i) => <li key={`w${i}`}>Warning: {w}</li>)}
                </ul>
              </div>
            )}
            {lastGeneration.fallbackReason && <p>Why AI was not used: {lastGeneration.fallbackReason}</p>}
          </div>
        </details>
      )}

      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2.5">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`max-w-[94%] px-3 py-2 rounded-md text-[12.5px] leading-relaxed ${
              m.role === 'user' ? 'self-end bg-bg-3 text-text-0' : m.tone === 'error' ? 'self-start bg-status-red/10 text-text-0 border border-status-red/30' : 'self-start bg-bg-2 text-text-0 border border-border-default'
            }`}
          >
            {m.text}
          </div>
        ))}
        {busy && <Pending />}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-2.5 border-t border-border-default bg-bg-1">
        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault()
            run(input)
          }}
        >
          <input
            type="text"
            aria-label="Ask AI to change the design"
            placeholder={scope === 'element' ? 'Describe the change to this element' : scope === 'section' ? 'Describe the change to this section' : scope === 'theme' ? 'Describe the new look' : 'Describe how to redesign the page'}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy}
            className="flex-1 min-w-0 px-3 py-2 rounded-md border border-border-default bg-bg-2 text-text-0 text-[13px] outline-none focus:border-indigo-500 placeholder:text-text-3"
          />
          {busy ? (
            <button type="button" onClick={() => abortRef.current?.abort()} className="px-3 rounded-md border border-border-default text-[12px] text-text-1 hover:bg-bg-3">
              Cancel
            </button>
          ) : (
            <button type="submit" className="shrink-0 px-3 rounded-md bg-indigo-600 text-white text-[12px] font-medium hover:bg-indigo-700" aria-label="Send message">
              Apply
            </button>
          )}
        </form>
      </div>
    </div>
  )
}
