import { useMemo } from 'react'
import { toast } from 'sonner'
import { X } from '@/lib/ui-icons'
import { useEditorStore } from '@/store/editorStore'
import { useConfigStore } from '@/store/configStore'
import { useProjectsStore } from '@/store/projectsStore'
import { exportSiteToHTML } from '@/lib/export-html'
import { provenanceLine, type EngineResult } from '@/lib/design-engine'
import type { SiteConfig } from '@/blocks/types'

function Preview({ config }: { config: SiteConfig }) {
  const html = useMemo(() => {
    try {
      return exportSiteToHTML(config)
    } catch {
      return '<p style="font-family:sans-serif;padding:16px">Preview could not be rendered.</p>'
    }
  }, [config])
  return (
    <div className="relative h-[340px] overflow-hidden rounded-md border border-border-default bg-bg-0">
      {/* Scaled live render of the converted design (scripts sandboxed, no same-origin access) */}
      <iframe title="Design preview" sandbox="allow-scripts" srcDoc={html} className="absolute top-0 left-0 origin-top-left border-0" style={{ width: '1280px', height: '1020px', transform: 'scale(0.333)' }} />
    </div>
  )
}

function Column({ label, side, onUse }: { label: string; side: { ok: true; result: EngineResult } | { ok: false; error: string }; onUse: (r: EngineResult) => void }) {
  if (!side.ok) {
    return (
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold text-text-0">{label}</h3>
        <div className="h-[340px] rounded-md border border-status-red/30 bg-status-red/5 p-4 text-[12px] text-text-1">Failed: {side.error}</div>
      </div>
    )
  }
  const r = side.result
  const report = r.config.pages?.[0]?.stitchMeta?.report
  const blocks = (r.config.pages ?? []).reduce((n, p) => n + p.blocks.length, 0)
  return (
    <div className="flex-1 min-w-0 flex flex-col gap-2">
      <h3 className="text-[13px] font-semibold text-text-0">{label}</h3>
      <Preview config={r.config} />
      <p className="text-[11.5px] text-text-2">{provenanceLine(r)}</p>
      <p className="text-[11.5px] text-text-3">
        {blocks} section{blocks === 1 ? '' : 's'}
        {report ? `, ${report.editableNodes} editable elements, ${report.unsupported.length} preserved/placeholder item(s)` : ''}
        {r.gemini?.direction ? `, ${r.gemini.direction.name} direction` : ''}
      </p>
      <button type="button" onClick={() => onUse(r)} className="self-start px-3 py-1.5 rounded-md bg-green text-on-accent text-[12px] font-medium hover:bg-green-dim">
        Use this design
      </button>
    </div>
  )
}

/** Side-by-side choice after "Compare both engines". Nothing replaces the canvas until the user picks. */
export function CompareModal() {
  const pending = useEditorStore((s) => s.pendingCompare)
  const setPending = useEditorStore((s) => s.setPendingCompare)
  const activeProjectId = useEditorStore((s) => s.activeProjectId)
  const replaceConfig = useConfigStore((s) => s.replaceConfig)
  const updateProjectConfig = useProjectsStore((s) => s.updateProjectConfig)
  if (!pending) return null

  const use = (r: EngineResult) => {
    replaceConfig(r.config, `Chose ${r.engine === 'stitch' ? 'UI UX Enhancer' : 'Gemini'} design`)
    if (activeProjectId) updateProjectConfig(activeProjectId, r.config)
    useEditorStore.getState().setLastGeneration({
      prompt: pending.prompt,
      source: r.engine === 'synthesizer' ? 'synthesizer' : 'ai',
      engine: r.engine,
      provider: r.provider,
      model: r.model,
      attempts: r.attempts,
      stitchProjectId: r.stitch?.projectId,
      direction: r.gemini?.direction,
      brief: r.gemini?.brief,
      lint: r.gemini?.lint,
      requirements: r.gemini?.requirements,
      at: Date.now(),
    })
    setPending(null)
    toast.success(provenanceLine(r), { description: 'Undo returns to the previous design.' })
  }

  const keepBoth = () => {
    const a = pending.result.stitch
    const b = pending.result.gemini
    if (!a.ok || !b.ok) return
    const stitchPages = (a.result.config.pages ?? []).map((p) => ({ ...p, name: `${p.name} (UI UX Enhancer)` }))
    const geminiPages = (b.result.config.pages ?? []).map((p, i) => ({ ...p, id: `${p.id}-gemini-${i}`, path: `/gemini${i ? `-${i}` : ''}`, name: `${p.name} (Gemini)` }))
    const config: SiteConfig = { ...a.result.config, pages: [...stitchPages, ...geminiPages] }
    replaceConfig(config, 'Kept both engine designs')
    if (activeProjectId) updateProjectConfig(activeProjectId, config)
    setPending(null)
    toast.success('Both designs were added as pages. Each page is labelled with the engine that made it.', {
      description: 'Pages share the theme from the UI UX Enhancer design; switch pages from the page list.',
    })
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-bg-0/80 p-4" role="dialog" aria-modal="true" aria-label="Compare engine results">
      <div className="w-full max-w-[980px] max-h-[92vh] overflow-y-auto rounded-lg border border-border-default bg-bg-1 p-5">
        <div className="flex items-start justify-between gap-4 mb-4">
          <div>
            <h2 className="text-[15px] font-display font-semibold text-text-0">Compare the two engines</h2>
            <p className="text-[12px] text-text-2 mt-0.5">Same prompt, generated at the same time. Previews are the converted, editable designs. Nothing is applied until you choose.</p>
          </div>
          <button type="button" aria-label="Close without choosing" onClick={() => setPending(null)} className="p-1.5 rounded-md text-text-3 hover:text-text-0 hover:bg-bg-3">
            <X size={14} />
          </button>
        </div>
        <div className="flex flex-col md:flex-row gap-5">
          <Column label="UI UX Enhancer (Google Stitch)" side={pending.result.stitch} onUse={use} />
          <Column label="Gemini engine" side={pending.result.gemini} onUse={use} />
        </div>
        {pending.result.stitch.ok && pending.result.gemini.ok && (
          <div className="mt-4 pt-3 border-t border-border-subtle flex justify-end">
            <button type="button" onClick={keepBoth} className="px-3 py-1.5 rounded-md border border-border-default text-[12px] text-text-1 hover:bg-bg-3">
              Keep both as separate pages
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
