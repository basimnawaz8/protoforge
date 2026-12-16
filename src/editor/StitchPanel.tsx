import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { useConfigStore } from '@/store/configStore'
import { bundleToPage } from '@/lib/design-engine'
import { importStitchHtml } from '@/lib/stitch/import'
import { themeToStitch } from '@/lib/stitch/theme-sync'
import { exportSiteToHTML } from '@/lib/export-html'
import { preloadIconSvgs } from '@/lib/composition/export'
import {
  checkStitchStatus,
  stitchApplyDesignSystem,
  stitchDeleteProject,
  stitchDownloadScreen,
  stitchEditScreens,
  stitchGenerateScreen,
  stitchGenerateVariants,
  stitchGetProject,
  stitchListDesignSystems,
  stitchListProjects,
  stitchListScreens,
  stitchRenameProject,
  stitchSaveDesignSystem,
  stitchUpdateScreen,
  stitchUploadDesignMd,
  type StitchCreativeRange,
  type StitchDesignSystemAsset,
  type StitchDeviceType,
  type StitchModelId,
  type StitchProject,
  type StitchScreen,
  type StitchScreenBundle,
  type StitchStatus,
  type StitchVariantAspect,
} from '@/lib/stitch-client'
import { STITCH_ASPECTS, STITCH_DEVICE_TYPES, STITCH_MODELS } from '@/lib/stitch/types'
import type { PageConfig, SiteConfig, ThemeConfig } from '@/blocks/types'

// ---------------------------------------------------------------------------
// Small UI pieces (design policy: no gradients, no glass, skeletons for loading)
// ---------------------------------------------------------------------------

function Section({ title, children, open = false, testId }: { title: string; children: ReactNode; open?: boolean; testId?: string }) {
  return (
    <details open={open} className="border-b border-border-default group" data-testid={testId}>
      <summary className="px-3 py-2.5 text-[11.5px] font-semibold text-text-1 cursor-pointer select-none hover:bg-bg-2">{title}</summary>
      <div className="px-3 pb-3 flex flex-col gap-2 text-[11.5px] text-text-2">{children}</div>
    </details>
  )
}
function Btn({ children, onClick, disabled, primary, danger, testId }: { children: ReactNode; onClick: () => void; disabled?: boolean; primary?: boolean; danger?: boolean; testId?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      data-testid={testId}
      className={`px-2.5 py-1.5 rounded-md text-[11.5px] font-medium disabled:opacity-40 disabled:cursor-not-allowed ${
        primary ? 'bg-green text-on-accent hover:bg-green-dim' : danger ? 'border border-status-red/50 text-status-red hover:bg-status-red/10' : 'border border-border-default text-text-1 hover:bg-bg-3'
      }`}
    >
      {children}
    </button>
  )
}
function Skeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-1.5" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-7 rounded bg-bg-3 animate-pulse" style={{ width: `${92 - i * 9}%` }} />
      ))}
    </div>
  )
}
const inputCls = 'w-full bg-bg-2 border border-border-default rounded-md px-2 py-1.5 text-[12px] text-text-0 placeholder:text-text-3'

function DeviceModel({ device, setDevice, model, setModel }: { device: StitchDeviceType; setDevice: (d: StitchDeviceType) => void; model: StitchModelId | ''; setModel: (m: StitchModelId | '') => void }) {
  return (
    <div className="grid grid-cols-2 gap-1.5">
      <select aria-label="Device type" value={device} onChange={(e) => setDevice(e.target.value as StitchDeviceType)} className={inputCls}>
        {STITCH_DEVICE_TYPES.map((d) => <option key={d} value={d}>{d === 'AGNOSTIC' ? 'Any device' : d.charAt(0) + d.slice(1).toLowerCase()}</option>)}
      </select>
      <select aria-label="Stitch model" value={model} onChange={(e) => setModel(e.target.value as StitchModelId | '')} className={inputCls}>
        <option value="">Stitch default model</option>
        {STITCH_MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
    </div>
  )
}

function errText(err: unknown) {
  if (err instanceof Error && err.name === 'AbortError') return 'Cancelled.'
  return err instanceof Error ? err.message : String(err)
}

async function pageToHtml(config: SiteConfig, page: PageConfig): Promise<string> {
  const single: SiteConfig = { ...config, pages: [page], blocks: page.blocks }
  const iconSvgs = await preloadIconSvgs(single).catch(() => undefined)
  return exportSiteToHTML(single, { iconSvgs })
}

// ---------------------------------------------------------------------------
// Panel
// ---------------------------------------------------------------------------

/**
 * UI UX Enhancer: every Stitch feature its API offers, in one place. Each
 * action states whether it runs on Stitch (native) or in ProtoForge.
 */
export function StitchPanel() {
  const config = useConfigStore((s) => s.config)
  const activePageId = useConfigStore((s) => s.activePageId)
  const insertPage = useConfigStore((s) => s.insertPage)
  const updatePage = useConfigStore((s) => s.updatePage)
  const setStitchLink = useConfigStore((s) => s.setStitchLink)
  const updateTheme = useConfigStore((s) => s.updateTheme)
  const pages = config.pages ?? []
  const page = pages.find((p) => p.id === activePageId) ?? pages[0]
  const meta = page?.stitchMeta
  const projectId = meta?.projectId ?? config.stitch?.projectId

  const [status, setStatus] = useState<StitchStatus | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [progress, setProgress] = useState<string>('')
  const abortRef = useRef<AbortController | null>(null)
  const [device, setDevice] = useState<StitchDeviceType>((meta?.deviceType as StitchDeviceType) || 'DESKTOP')
  const [model, setModel] = useState<StitchModelId | ''>('')

  useEffect(() => {
    const c = new AbortController()
    checkStitchStatus(c.signal).then(setStatus).catch(() => undefined)
    return () => {
      c.abort()
      abortRef.current?.abort()
    }
  }, [])

  async function run<T>(label: string, fn: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> {
    if (busy) return undefined
    const c = new AbortController()
    abortRef.current = c
    setBusy(label)
    setProgress('')
    try {
      return await fn(c.signal)
    } catch (err) {
      const msg = errText(err)
      if (msg !== 'Cancelled.') toast.error(`UI UX Enhancer: ${msg}`, { duration: 10000 })
      return undefined
    } finally {
      setBusy(null)
      setProgress('')
      abortRef.current = null
    }
  }
  const onProgress = (p: { message: string }) => setProgress(p.message)

  function addBundles(bundles: StitchScreenBundle[], label: string, opts: { prompt?: string; suffix?: string; theme?: boolean } = {}) {
    bundles.forEach((b, i) => {
      const imp = bundleToPage(b, { prompt: opts.prompt, pageName: opts.suffix ? `${b.title || page?.name || 'Screen'} (${opts.suffix}${bundles.length > 1 ? ` ${i + 1}` : ''})` : undefined })
      insertPage(imp.page, { activate: i === 0, theme: opts.theme && i === 0 ? imp.theme : undefined, label })
    })
    if (bundles[0] && !config.stitch) setStitchLink({ projectId: bundles[0].projectId })
    const r = bundles.map((b) => b.screenId).join(', ')
    toast.success(`${bundles.length} Stitch screen${bundles.length > 1 ? 's' : ''} added as new page${bundles.length > 1 ? 's' : ''}.`, { description: `Screen ${r}. Your existing pages were not changed; Undo removes the addition.` })
  }

  const configured = status?.configured

  return (
    <div className="flex flex-col flex-1 overflow-y-auto bg-bg-1" data-testid="stitch-panel">
      <div className="p-3 border-b border-border-default">
        <div className="text-[12.5px] font-semibold text-text-0">UI UX Enhancer</div>
        <div className="text-[11px] text-text-3">Powered by Google Stitch (MCP API). Actions marked "on Stitch" run on Google's servers; the rest run in ProtoForge.</div>
        <div className="mt-2 text-[11.5px]" aria-live="polite">
          {status === null ? <div className="h-4 w-40 rounded bg-bg-3 animate-pulse" /> : configured ? <span className="text-text-1">Connected (key held on the server)</span> : <span className="text-status-yellow">{status.backend ? 'Not set up: add STITCH_API_KEY to .env.local and restart the dev server.' : 'The /api/stitch backend is not available here.'}</span>}
        </div>
        {busy && (
          <div className="mt-2 flex flex-col gap-1.5 rounded-md border border-border-default bg-bg-2 p-2" role="status">
            <div className="text-[11.5px] text-text-0">{busy}</div>
            {progress && <div className="text-[11px] text-text-2">{progress}</div>}
            <div className="h-1.5 rounded bg-bg-4 animate-pulse" />
            <button type="button" onClick={() => abortRef.current?.abort()} className="self-start text-[11px] text-text-2 underline">Stop waiting</button>
          </div>
        )}
      </div>

      {page && <ThisPage page={page} />}

      {meta && (
        <>
          <EditScreen disabled={!configured || !!busy} device={device} setDevice={setDevice} model={model} setModel={setModel} run={run} onProgress={onProgress} meta={meta} onDone={(b, prompt, replace) => {
            if (replace && page) {
              const imp = bundleToPage(b[0], { prompt, pageId: page.id, pageName: page.name })
              updatePage(page.id, { blocks: imp.page.blocks, stitchMeta: imp.page.stitchMeta, provenance: imp.page.provenance }, 'Replaced page with Stitch edit')
              toast.success('This page was replaced by the edited Stitch screen.', { description: 'Undo restores your previous version, including your own edits.' })
              if (b.length > 1) addBundles(b.slice(1), 'Add edited screens', { prompt, suffix: 'edited' })
            } else addBundles(b, 'Add edited Stitch screen', { prompt, suffix: 'edited' })
          }} />
          <Variants disabled={!configured || !!busy} device={device} model={model} run={run} onProgress={onProgress} meta={meta} onAdd={(b, prompt) => addBundles(b, 'Add Stitch variant', { prompt, suffix: 'variant' })} />
          <SyncBack disabled={!configured || !!busy} page={page!} config={config} run={run} onSynced={(patch) => updatePage(page!.id, patch, 'Record Stitch sync')} onImportRemote={(b) => addBundles([b], 'Add remote Stitch version', { suffix: 'from Stitch' })} />
          <Original page={page!} onRestore={() => {
            if (!meta.sourceHtml) return
            const imp = importStitchHtml(meta.sourceHtml, { idPrefix: `restore-${Date.now().toString(36)}` })
            updatePage(page!.id, { blocks: imp.blocks, stitchMeta: { ...meta, report: imp.report } }, 'Restore original Stitch import')
            toast.success('The page was rebuilt from the original Stitch HTML.', { description: 'Undo brings back your edited version.' })
          }} />
        </>
      )}

      <NewScreen disabled={!configured || !!busy} projectId={projectId} designSystem={config.stitch?.designSystemAsset} device={device} setDevice={setDevice} model={model} setModel={setModel} run={run} onProgress={onProgress} onDone={(b, prompt) => addBundles(b, 'Add Stitch screen', { prompt, theme: !pages.some((p) => p.stitchMeta) })} />
      <ImportProjects disabled={!configured || !!busy} run={run} onImport={(b) => addBundles(b, 'Import Stitch screens', { theme: !pages.some((p) => p.stitchMeta) })} />
      <DesignSystem disabled={!configured || !!busy} projectId={projectId} config={config} run={run} meta={meta} onSaved={(asset) => projectId && setStitchLink({ projectId, designSystemAsset: asset })} onApplyTheme={updateTheme} />
    </div>
  )
}

type Run = <T>(label: string, fn: (signal: AbortSignal) => Promise<T>) => Promise<T | undefined>

function ThisPage({ page }: { page: PageConfig }) {
  const p = page.provenance
  const meta = page.stitchMeta
  const who = !p
    ? 'Not recorded (made before engine tracking, from a template, or by hand).'
    : p.engine === 'stitch'
      ? 'UI UX Enhancer (Google Stitch), converted to editable elements by ProtoForge.'
      : p.engine === 'gemini'
        ? `Gemini${p.model ? ` (${p.model})` : ''}${p.fallbackFrom ? ', used as the backup engine' : ''}.`
        : p.engine === 'ai'
          ? `${p.provider ?? 'A backup AI provider'}${p.model ? ` (${p.model})` : ''}.`
          : p.engine === 'synthesizer'
            ? 'Offline rule-based synthesizer (not AI).'
            : 'Built by hand.'
  return (
    <Section title={`This page: ${page.name}`} open testId="stitch-this-page">
      <p><span className="text-text-3">Made by:</span> {who}</p>
      {meta ? (
        <>
          <p className="break-all"><span className="text-text-3">Stitch project / screen:</span> {meta.projectId} / {meta.screenId}</p>
          <p><span className="text-text-3">Imported:</span> {new Date(meta.importedAt).toLocaleString()}{meta.lastSync ? `; last synced back ${new Date(meta.lastSync.at).toLocaleString()}` : ''}</p>
          <Report meta={meta} />
        </>
      ) : (
        <p className="text-text-3">This page is not linked to a Stitch screen. Native Stitch editing and variants need a page that came from UI UX Enhancer. Element, section and theme edits work on every page (AI tab, Properties).</p>
      )}
    </Section>
  )
}

function Report({ meta }: { meta: NonNullable<PageConfig['stitchMeta']> }) {
  const r = meta.report
  const [raw, setRaw] = useState<number | null>(null)
  return (
    <div className="rounded-md border border-border-default bg-bg-2 p-2 flex flex-col gap-1.5" data-testid="stitch-import-report">
      <div className="text-text-0 font-medium">Import report (ProtoForge converter)</div>
      <p>{r.editableNodes} editable elements. {r.fallbackNodes} preserved or placeholder item(s). {r.droppedNodes ? `${r.droppedNodes} dropped by limits.` : 'Nothing dropped.'}</p>
      {r.unsupported.length > 0 && (
        <ul className="flex flex-col gap-1">
          {r.unsupported.map((u, i) => (
            <li key={i}>
              <span className="text-text-1">&lt;{u.tag}&gt;</span> {u.summary}{' '}
              <button type="button" className="underline text-text-2" onClick={() => setRaw(raw === i ? null : i)}>{raw === i ? 'Hide markup' : 'Show original markup'}</button>
              {raw === i && <pre className="mt-1 max-h-40 overflow-auto whitespace-pre-wrap break-all rounded bg-bg-0 p-1.5 font-mono text-[10px] text-text-2">{u.rawHtml}</pre>}
            </li>
          ))}
        </ul>
      )}
      {r.placeholderIcons.length > 0 && <p>Icons with no Phosphor match (shown as a circle, replace in Properties): {r.placeholderIcons.join(', ')}</p>}
      {r.unmappedClassTotal > 0 && (
        <details>
          <summary className="cursor-pointer">{r.unmappedClassTotal} Tailwind class use(s) had no equivalent</summary>
          <p className="mt-1 font-mono text-[10px] break-all">{r.unmappedClasses.map((c) => `${c.cls}${c.count > 1 ? ` x${c.count}` : ''}`).join('  ')}</p>
        </details>
      )}
      {r.notes.map((n, i) => <p key={i} className="text-text-3">{n}</p>)}
    </div>
  )
}

function EditScreen({ disabled, device, setDevice, model, setModel, run, onProgress, meta, onDone }: {
  disabled: boolean; device: StitchDeviceType; setDevice: (d: StitchDeviceType) => void; model: StitchModelId | ''; setModel: (m: StitchModelId | '') => void
  run: Run; onProgress: (p: { message: string }) => void; meta: NonNullable<PageConfig['stitchMeta']>; onDone: (b: StitchScreenBundle[], prompt: string, replace: boolean) => void
}) {
  const [prompt, setPrompt] = useState('')
  const [replace, setReplace] = useState(false)
  return (
    <Section title="Edit this screen on Stitch" testId="stitch-edit">
      <p className="text-text-3">Native Stitch edit (edit_screens): Stitch regenerates the whole screen from your instruction. By default the result is added as a new page so your edits here are kept.</p>
      <textarea aria-label="Instruction for Stitch" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} placeholder="e.g. Make the hero darker and add a reservation form" className={inputCls} />
      <DeviceModel device={device} setDevice={setDevice} model={model} setModel={setModel} />
      <label className="flex items-center gap-1.5"><input type="checkbox" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace this page instead (undoable)</label>
      <Btn primary disabled={disabled || !prompt.trim()} testId="stitch-edit-run" onClick={() => {
        if (replace && !window.confirm('Replace this page with the edited Stitch screen? Your local edits on this page will be replaced (Undo can bring them back).')) return
        run('Editing the screen on Stitch', async (signal) => {
          const op = await stitchEditScreens({ projectId: meta.projectId, selectedScreenIds: [meta.screenId], prompt: prompt.trim(), deviceType: device, modelId: model || undefined }, { signal, onProgress })
          if (!op.bundles.length) throw new Error('Stitch did not return an edited screen.')
          onDone(op.bundles, prompt.trim(), replace)
          setPrompt('')
        })
      }}>Edit on Stitch</Btn>
    </Section>
  )
}

function Variants({ disabled, device, model, run, onProgress, meta, onAdd }: {
  disabled: boolean; device: StitchDeviceType; model: StitchModelId | ''; run: Run; onProgress: (p: { message: string }) => void
  meta: NonNullable<PageConfig['stitchMeta']>; onAdd: (b: StitchScreenBundle[], prompt: string) => void
}) {
  const [prompt, setPrompt] = useState('Explore alternative layouts and colour schemes')
  const [count, setCount] = useState(3)
  const [range, setRange] = useState<StitchCreativeRange>('EXPLORE')
  const [aspects, setAspects] = useState<StitchVariantAspect[]>([])
  const [results, setResults] = useState<StitchScreenBundle[]>([])
  const [added, setAdded] = useState<Set<string>>(new Set())
  return (
    <Section title="Variations (on Stitch)" testId="stitch-variants">
      <p className="text-text-3">Native generate_variants: 1 to 5 alternatives of this screen. Compare them below and add the ones you want as pages.</p>
      <textarea aria-label="What to vary" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={2} className={inputCls} />
      <div className="grid grid-cols-2 gap-1.5">
        <label className="flex items-center gap-1.5">Count <input type="number" min={1} max={5} value={count} onChange={(e) => setCount(Math.min(5, Math.max(1, Number(e.target.value) || 1)))} className={`${inputCls} w-14`} aria-label="Number of variants" /></label>
        <select aria-label="Creative range" value={range} onChange={(e) => setRange(e.target.value as StitchCreativeRange)} className={inputCls}>
          <option value="REFINE">Refine (subtle)</option>
          <option value="EXPLORE">Explore (balanced)</option>
          <option value="REIMAGINE">Reimagine (radical)</option>
        </select>
      </div>
      <fieldset className="flex flex-wrap gap-x-2.5 gap-y-1">
        <legend className="text-text-3 mb-0.5">Vary only (none = everything)</legend>
        {STITCH_ASPECTS.map((a) => (
          <label key={a.id} className="flex items-center gap-1">
            <input type="checkbox" checked={aspects.includes(a.id)} onChange={(e) => setAspects((s) => (e.target.checked ? [...s, a.id] : s.filter((x) => x !== a.id)))} />
            {a.label}
          </label>
        ))}
      </fieldset>
      <Btn primary disabled={disabled || !prompt.trim()} testId="stitch-variants-run" onClick={() => run(`Generating ${count} variant${count > 1 ? 's' : ''} on Stitch`, async (signal) => {
        const op = await stitchGenerateVariants({ projectId: meta.projectId, selectedScreenIds: [meta.screenId], prompt: prompt.trim(), variantCount: count, creativeRange: range, aspects, deviceType: device, modelId: model || undefined }, { signal, onProgress })
        if (!op.bundles.length) throw new Error('Stitch did not return any variants.')
        setResults(op.bundles)
        setAdded(new Set())
      })}>Generate variants</Btn>
      {results.length > 0 && (
        <div className="flex flex-col gap-2" data-testid="stitch-variant-results">
          <div className="grid grid-cols-2 gap-1.5">
            {results.map((b, i) => (
              <figure key={b.screenId} className="rounded-md border border-border-default bg-bg-2 p-1.5 flex flex-col gap-1">
                {b.screenshotDataUrl ? <img src={b.screenshotDataUrl} alt={`Variant ${i + 1} screenshot from Stitch`} className="w-full aspect-[3/4] object-cover object-top rounded-sm" /> : <div className="w-full aspect-[3/4] rounded-sm bg-bg-3 grid place-items-center text-text-3">No screenshot</div>}
                <figcaption className="text-[10.5px] text-text-2 truncate">Variant {i + 1}{b.title ? `: ${b.title}` : ''}</figcaption>
                <Btn disabled={added.has(b.screenId)} onClick={() => { onAdd([b], prompt.trim()); setAdded((s) => new Set(s).add(b.screenId)) }}>{added.has(b.screenId) ? 'Added' : 'Add as page'}</Btn>
              </figure>
            ))}
          </div>
          <Btn onClick={() => { const rest = results.filter((b) => !added.has(b.screenId)); if (rest.length) onAdd(rest, prompt.trim()); setAdded(new Set(results.map((b) => b.screenId))) }}>Add all remaining</Btn>
        </div>
      )}
    </Section>
  )
}

function SyncBack({ disabled, page, config, run, onSynced, onImportRemote }: {
  disabled: boolean; page: PageConfig; config: SiteConfig; run: Run
  onSynced: (patch: Partial<PageConfig>) => void; onImportRemote: (b: StitchScreenBundle) => void
}) {
  const meta = page.stitchMeta!
  const [conflict, setConflict] = useState<{ remoteHash?: string; remoteHtml?: string; html: string } | null>(null)

  async function push(html: string, force: boolean, signal: AbortSignal) {
    const r = await stitchUpdateScreen({ projectId: meta.projectId, screenId: meta.screenId, html, expectedRemoteHash: meta.sourceHtmlHash, force }, signal)
    if (r.conflict) {
      setConflict({ remoteHash: r.remoteHash, remoteHtml: r.remoteHtml, html })
      toast.warning('The Stitch screen changed since you imported it. Nothing was overwritten.')
      return
    }
    setConflict(null)
    onSynced({ stitchMeta: { ...meta, sourceHtmlHash: r.remoteHash ?? meta.sourceHtmlHash, lastSync: { at: new Date().toISOString(), hash: r.remoteHash ?? '' }, previousRemoteHtml: r.previousHtml && r.previousHtml.length < 250_000 ? r.previousHtml : meta.previousRemoteHtml } })
    toast.success('Your edited page was written to the Stitch screen.', { description: 'The HTML Stitch had before is kept here, so you can put it back.' })
  }

  return (
    <Section title="Send edits back to Stitch" testId="stitch-sync">
      <p className="text-text-3">Writes this page, exported as HTML by ProtoForge, over the Stitch screen (update_screen). It replaces the screen's HTML on Stitch. ProtoForge first checks the screen still matches what you imported and asks before any overwrite.</p>
      <Btn disabled={disabled} testId="stitch-sync-run" onClick={() => {
        if (!window.confirm(`Overwrite Stitch screen ${meta.screenId} with this page? The current Stitch HTML will be saved here so it can be restored.`)) return
        run('Sending the page to Stitch', async (signal) => push(await pageToHtml(config, page), false, signal))
      }}>Send to Stitch</Btn>
      {conflict && (
        <div className="rounded-md border border-status-yellow/50 bg-status-yellow/5 p-2 flex flex-col gap-1.5" role="alert">
          <p className="text-text-0">Conflict: the Stitch screen was changed after your import (or no import snapshot exists). Choose what to do.</p>
          <div className="flex flex-wrap gap-1.5">
            <Btn onClick={() => run('Downloading the current Stitch version', async (signal) => { onImportRemote(await stitchDownloadScreen(meta.projectId, meta.screenId, signal)); setConflict(null) })}>Import the Stitch version as a new page</Btn>
            <Btn danger onClick={() => {
              if (!window.confirm('Overwrite the newer Stitch version? Its HTML will be saved here first.')) return
              run('Overwriting the Stitch screen', (signal) => push(conflict.html, true, signal))
            }}>Overwrite anyway</Btn>
            <Btn onClick={() => setConflict(null)}>Cancel</Btn>
          </div>
        </div>
      )}
      {meta.previousRemoteHtml && (
        <Btn disabled={disabled} onClick={() => {
          if (!window.confirm('Put the previous Stitch HTML back on the Stitch screen?')) return
          run('Restoring the previous Stitch version', (signal) => push(meta.previousRemoteHtml!, true, signal))
        }}>Restore the Stitch version from before my last sync</Btn>
      )}
    </Section>
  )
}

function Original({ page, onRestore }: { page: PageConfig; onRestore: () => void }) {
  const meta = page.stitchMeta!
  const [show, setShow] = useState(false)
  return (
    <Section title="Original Stitch version" testId="stitch-original">
      {meta.sourceHtml ? (
        <>
          <p className="text-text-3">The HTML Stitch returned at import is stored with the page, so the original can always be recovered.</p>
          <div className="flex flex-wrap gap-1.5">
            <Btn onClick={() => setShow((s) => !s)}>{show ? 'Hide original' : 'View original'}</Btn>
            <Btn onClick={() => window.confirm('Rebuild this page from the original Stitch HTML? Your edits can be brought back with Undo.') && onRestore()}>Restore original import</Btn>
          </div>
          {show && (
            <div className="relative h-[300px] overflow-hidden rounded-md border border-border-default bg-bg-0">
              <iframe title="Original Stitch HTML" sandbox="allow-scripts" srcDoc={meta.sourceHtml} className="absolute top-0 left-0 origin-top-left border-0" style={{ width: 1280, height: 1400, transform: 'scale(0.2)' }} />
            </div>
          )}
        </>
      ) : (
        <p>The original HTML was too large to store in the browser ({meta.sourceTruncated ? 'over 250 KB' : 'not stored'}). Re-download it from Stitch with "Import from Stitch".</p>
      )}
    </Section>
  )
}

function NewScreen({ disabled, projectId, designSystem, device, setDevice, model, setModel, run, onProgress, onDone }: {
  disabled: boolean; projectId?: string; designSystem?: string; device: StitchDeviceType; setDevice: (d: StitchDeviceType) => void; model: StitchModelId | ''; setModel: (m: StitchModelId | '') => void
  run: Run; onProgress: (p: { message: string }) => void; onDone: (b: StitchScreenBundle[], prompt: string) => void
}) {
  const [prompt, setPrompt] = useState('')
  return (
    <Section title={projectId ? 'Add a screen to this Stitch project' : 'Generate a screen with Stitch'} testId="stitch-new-screen">
      <p className="text-text-3">{projectId ? `Native generate_screen_from_text in project ${projectId}${designSystem ? ', using its saved design system' : ''}, for multi-screen flows. Added as a new page.` : 'Creates a Stitch project and a first screen. Added as a new page.'}</p>
      <textarea aria-label="Describe the new screen" value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} placeholder="e.g. Checkout screen with order summary and card form" className={inputCls} />
      <DeviceModel device={device} setDevice={setDevice} model={model} setModel={setModel} />
      <Btn primary disabled={disabled || !prompt.trim()} testId="stitch-new-run" onClick={() => run('Generating a screen on Stitch', async (signal) => {
        const op = await stitchGenerateScreen({ prompt: prompt.trim(), projectId, deviceType: device, modelId: model || undefined, designSystem }, { signal, onProgress })
        onDone(op.bundles.slice(0, 1), prompt.trim())
        if (op.extras?.suggestions?.length) toast(`Stitch suggests: ${op.extras.suggestions.slice(0, 2).join(' / ')}`)
        setPrompt('')
      })}>UI UX Enhancer</Btn>
    </Section>
  )
}

function ImportProjects({ disabled, run, onImport }: { disabled: boolean; run: Run; onImport: (b: StitchScreenBundle[]) => void }) {
  const [projects, setProjects] = useState<StitchProject[] | null>(null)
  const [next, setNext] = useState('')
  const [filter, setFilter] = useState<'view=owned' | 'view=shared'>('view=owned')
  const [open, setOpen] = useState<string | null>(null)
  const [screens, setScreens] = useState<StitchScreen[] | null>(null)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const id = (name: string) => name.split('/').pop() ?? name

  async function load(append = false) {
    setLoading(true)
    try {
      const r = await stitchListProjects({ filter, pageToken: append ? next : undefined })
      setProjects((p) => (append && p ? [...p, ...r.projects] : r.projects))
      setNext(r.nextPageToken)
    } catch (err) {
      toast.error(`UI UX Enhancer: ${errText(err)}`)
    } finally {
      setLoading(false)
    }
  }
  async function openProject(pid: string) {
    setOpen(pid)
    setScreens(null)
    setPicked(new Set())
    try {
      setScreens(await stitchListScreens(pid))
    } catch (err) {
      toast.error(`UI UX Enhancer: ${errText(err)}`)
      setScreens([])
    }
  }

  return (
    <Section title="Import from Stitch (projects and screens)" testId="stitch-import">
      <div className="flex gap-1.5">
        <select aria-label="Which projects" value={filter} onChange={(e) => setFilter(e.target.value as typeof filter)} className={inputCls}>
          <option value="view=owned">My projects</option>
          <option value="view=shared">Shared with me</option>
        </select>
        <Btn disabled={disabled || loading} onClick={() => load()} testId="stitch-list-projects">List</Btn>
      </div>
      {loading && <Skeleton />}
      {projects && !loading && projects.length === 0 && <p>No projects found.</p>}
      {projects && (
        <ul className="flex flex-col gap-1">
          {projects.map((p) => {
            const pid = id(p.name)
            return (
              <li key={p.name} className="rounded-md border border-border-default">
                <button type="button" onClick={() => (open === pid ? setOpen(null) : openProject(pid))} className="w-full text-left px-2 py-1.5 hover:bg-bg-2">
                  <span className="text-text-0">{p.title || 'Untitled project'}</span> <span className="text-text-3 text-[10.5px]">{pid}</span>
                </button>
                {open === pid && (
                  <div className="px-2 pb-2 flex flex-col gap-1.5">
                    {screens === null ? <Skeleton rows={2} /> : screens.length === 0 ? <p>No screens.</p> : (
                      <>
                        {screens.map((s) => {
                          const sid = id(s.name)
                          const hasHtml = !!s.htmlCode?.name
                          return (
                            <label key={s.name} className={`flex items-center gap-1.5 ${hasHtml ? '' : 'opacity-50'}`} title={hasHtml ? undefined : 'Image or in-progress screen: no HTML to import'}>
                              <input type="checkbox" disabled={!hasHtml} checked={picked.has(sid)} onChange={(e) => setPicked((x) => { const n = new Set(x); if (e.target.checked) n.add(sid); else n.delete(sid); return n })} />
                              <span className="truncate">{s.title || sid}</span>
                              <span className="text-text-3 text-[10px] ml-auto">{s.deviceType?.toLowerCase()}</span>
                            </label>
                          )
                        })}
                        <Btn primary disabled={disabled || picked.size === 0} onClick={() => run(`Importing ${picked.size} screen${picked.size > 1 ? 's' : ''}`, async (signal) => {
                          const bundles: StitchScreenBundle[] = []
                          for (const sid of picked) bundles.push(await stitchDownloadScreen(pid, sid, signal, false))
                          onImport(bundles)
                          setPicked(new Set())
                        })}>Import selected as pages</Btn>
                        <ProjectAdmin project={p} onRenamed={(t) => setProjects((ps) => ps?.map((x) => (x.name === p.name ? { ...x, title: t } : x)) ?? null)} onDeleted={() => { setProjects((ps) => ps?.filter((x) => x.name !== p.name) ?? null); setOpen(null) }} run={run} disabled={disabled} />
                      </>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {next && !loading && <Btn onClick={() => load(true)}>Load more</Btn>}
    </Section>
  )
}

function ProjectAdmin({ project, onRenamed, onDeleted, run, disabled }: { project: StitchProject; onRenamed: (t: string) => void; onDeleted: () => void; run: Run; disabled: boolean }) {
  const pid = project.name.split('/').pop() ?? project.name
  const [title, setTitle] = useState(project.title ?? '')
  return (
    <details className="mt-1">
      <summary className="cursor-pointer text-text-3">Manage project on Stitch</summary>
      <div className="mt-1.5 flex flex-col gap-1.5">
        <div className="flex gap-1.5">
          <input aria-label="Project title" value={title} onChange={(e) => setTitle(e.target.value)} className={inputCls} />
          <Btn disabled={disabled || !title.trim() || title === project.title} onClick={() => run('Renaming the Stitch project', async (signal) => { await stitchRenameProject(pid, title.trim(), signal); onRenamed(title.trim()); toast.success('Project renamed on Stitch.') })}>Rename</Btn>
        </div>
        <Btn danger disabled={disabled} onClick={() => {
          const typed = window.prompt(`Deleting a Stitch project cannot be undone and removes it from Stitch for good. Type DELETE ${pid} to confirm.`)
          if (typed !== `DELETE ${pid}`) return
          run('Deleting the Stitch project', async (signal) => { await stitchDeleteProject(pid, typed, signal); onDeleted(); toast.success('Project deleted on Stitch. Pages already imported here are kept.') })
        }}>Delete project on Stitch</Btn>
      </div>
    </details>
  )
}

function DesignSystem({ disabled, projectId, config, run, meta, onSaved, onApplyTheme }: {
  disabled: boolean; projectId?: string; config: SiteConfig; run: Run; meta?: PageConfig['stitchMeta']
  onSaved: (asset: string) => void; onApplyTheme: (t: Partial<ThemeConfig>) => void
}) {
  const [systems, setSystems] = useState<StitchDesignSystemAsset[] | null>(null)
  const [designMd, setDesignMd] = useState('')
  const [applyHere, setApplyHere] = useState(false)
  const mapping = useMemo(() => themeToStitch(config.theme ?? {}), [config.theme])
  if (!projectId) {
    return (
      <Section title="Design system sync (on Stitch)">
        <p>Generate or import a Stitch screen first. Design systems belong to a Stitch project.</p>
      </Section>
    )
  }
  async function instancesForPage(signal: AbortSignal) {
    if (!meta) return []
    const project = await stitchGetProject(projectId!, signal)
    return (project.screenInstances ?? []).filter((s) => s.sourceScreen?.endsWith(`/screens/${meta.screenId}`) && s.id)
  }
  return (
    <Section title="Design system sync (on Stitch)" testId="stitch-design-system">
      <p className="text-text-3">Sends this prototype's theme (colours, fonts, corner radius) to Stitch as a design system, so new Stitch screens match it. Optionally re-styles this screen on Stitch (apply_design_system); re-import it afterwards to see the change here.</p>
      {mapping.notes.map((n, i) => <p key={i} className="text-status-yellow">{n}</p>)}
      <label className="flex items-center gap-1.5"><input type="checkbox" checked={applyHere} disabled={!meta} onChange={(e) => setApplyHere(e.target.checked)} /> Also apply it to this page's Stitch screen</label>
      <Btn primary disabled={disabled} testId="stitch-save-ds" onClick={() => run('Saving the design system on Stitch', async (signal) => {
        const instances = applyHere ? await instancesForPage(signal) : []
        if (applyHere && !instances.length) toast.warning('This screen was not found on the Stitch canvas, so the design system was saved but not applied.')
        const r = await stitchSaveDesignSystem({ projectId, designSystem: { displayName: `${config.name} theme`.slice(0, 80), theme: mapping.theme }, assetName: config.stitch?.designSystemAsset, apply: instances.length > 0, screenInstances: instances }, signal)
        onSaved(r.assetName)
        toast.success(`Design system saved on Stitch${r.applied ? ' and applied to this screen' : ''}.`, { description: 'New screens added to this project will use it.' })
      })}>Save theme as Stitch design system</Btn>
      <div className="flex gap-1.5">
        <Btn disabled={disabled} onClick={() => run('Listing design systems', async (signal) => setSystems(await stitchListDesignSystems(projectId, signal)))}>List design systems</Btn>
      </div>
      {systems && (
        <ul className="flex flex-col gap-1">
          {systems.length === 0 && <li>None yet.</li>}
          {systems.map((s) => (
            <li key={s.name} className="rounded-md border border-border-default p-1.5 flex flex-col gap-1">
              <span className="text-text-0">{s.designSystem?.displayName || s.name}</span>
              <div className="flex flex-wrap gap-1.5">
                <Btn disabled={disabled} onClick={() => { onSaved(s.name); toast.success('New screens will use this design system.') }}>Use for new screens</Btn>
                {meta && <Btn disabled={disabled} onClick={() => run('Applying the design system on Stitch', async (signal) => {
                  const inst = await instancesForPage(signal)
                  if (!inst.length) throw new Error('This screen was not found on the Stitch canvas.')
                  await stitchApplyDesignSystem({ projectId, assetId: s.name.replace(/^assets\//, ''), screenInstances: inst }, signal)
                  toast.success('Applied on Stitch. Use "Import from Stitch" to bring the re-styled screen in as a new page.')
                })}>Apply to this screen</Btn>}
                {s.designSystem?.theme?.customColor && <Btn onClick={() => onApplyTheme({ accent: s.designSystem!.theme!.customColor as string })}>Use its primary colour here</Btn>}
              </div>
            </li>
          ))}
        </ul>
      )}
      <label className="flex flex-col gap-1">
        <span>DESIGN.md (free-form design rules, uploaded to Stitch)</span>
        <textarea aria-label="DESIGN.md content" value={designMd} onChange={(e) => setDesignMd(e.target.value)} rows={4} placeholder="# Design rules&#10;- Warm neutrals, no gradients" className={`${inputCls} font-mono text-[11px]`} />
      </label>
      <Btn disabled={disabled || !designMd.trim()} onClick={() => run('Uploading DESIGN.md to Stitch', async (signal) => {
        const r = await stitchUploadDesignMd(projectId, designMd, signal)
        toast.success(r.designSystemCreated ? 'DESIGN.md uploaded and a design system was created from it.' : 'DESIGN.md uploaded. Stitch did not report a new design system.')
      })}>Upload DESIGN.md</Btn>
    </Section>
  )
}

