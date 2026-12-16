/**
 * Unified design engine: UI UX Enhancer (Google Stitch) first, ProtoForge's
 * Gemini + multi-provider chain as backup.
 *
 * Rules this module enforces:
 *  - Every result says which engine actually produced it (`engine`), and
 *    every attempt is listed, so the UI never credits Stitch for Gemini work.
 *  - Automatic fallback only happens for whole-design generation, which
 *    produces a new document; it never runs in the middle of an edit.
 *  - Stitch generation is never re-sent after a timeout (Stitch's guidance);
 *    the client polls instead. Only failures before Stitch accepted the
 *    request are retried, once.
 */
import type { PageConfig, SiteConfig, StitchScreenMeta, ThemeConfig } from '@/blocks/types'
import { generateSiteConfig, type GenerationResult } from '@/lib/generate-site'
import { importStitchHtml } from '@/lib/stitch/import'
import {
  checkStitchStatus,
  stitchGenerateScreen,
  StitchApiError,
  type StitchDeviceType,
  type StitchModelId,
  type StitchOutputExtras,
  type StitchProgress,
  type StitchScreenBundle,
} from '@/lib/stitch-client'

export type EngineMode = 'auto' | 'stitch' | 'gemini'
export type EngineId = 'stitch' | 'gemini'

/** User-facing names. Stitch is presented as "UI UX Enhancer" with its real name alongside. */
export const ENGINE_NAMES: Record<EngineId, string> = {
  stitch: 'UI UX Enhancer (Google Stitch)',
  gemini: 'Gemini engine (with backup AI providers)',
}
export const ENGINE_MODE_LABELS: Record<EngineMode, string> = {
  auto: 'Auto: UI UX Enhancer, Gemini as backup',
  stitch: 'UI UX Enhancer only',
  gemini: 'Gemini only',
}

const MODE_KEY = 'protoforge-engine-mode'
export function getEngineMode(): EngineMode {
  try {
    const v = localStorage.getItem(MODE_KEY)
    return v === 'stitch' || v === 'gemini' || v === 'auto' ? v : 'auto'
  } catch {
    return 'auto'
  }
}
export const ENGINE_MODE_EVENT = 'protoforge-engine-mode-changed'
export function setEngineMode(mode: EngineMode) {
  try {
    localStorage.setItem(MODE_KEY, mode)
  } catch {
    // storage unavailable: the choice lasts for this session only
  }
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(ENGINE_MODE_EVENT))
}

export interface EngineStatus {
  engine: EngineId
  phase: 'checking' | 'generating' | 'polling' | 'importing' | 'fallback' | 'retrying'
  message: string
  attempt?: number
  maxAttempts?: number
}

export interface EngineAttempt {
  engine: EngineId
  ok: boolean
  ms: number
  error?: string
  code?: string
  skipped?: boolean
}

export interface EngineRequest {
  prompt: string
  mode: EngineMode
  /** Reference image (Image-to-UI). Stitch's API takes text only, so this always uses Gemini. */
  image?: { mimeType: string; data: string }
  direction?: string
  seed?: number
  deviceType?: StitchDeviceType
  modelId?: StitchModelId
  /** Add the screen to an existing Stitch project instead of creating one. */
  stitchProjectId?: string
  designSystem?: string
  signal?: AbortSignal
  onStatus?: (s: EngineStatus) => void
}

export interface EngineResult {
  config: SiteConfig
  /** Which engine produced `config`. 'synthesizer' = offline rules, not AI. */
  engine: 'stitch' | 'gemini' | 'ai' | 'synthesizer'
  provider?: string
  model?: string
  attempts: EngineAttempt[]
  fallbackFrom?: 'stitch'
  fallbackReason?: string
  stitch?: { projectId: string; screenIds: string[]; extras?: StitchOutputExtras; polls: number }
  gemini?: GenerationResult
}

// ---------------------------------------------------------------------------
// Stitch bundle -> ProtoForge page
// ---------------------------------------------------------------------------

/** Original HTML larger than this is not stored with the page (localStorage limits). */
const MAX_STORED_SOURCE = 250_000

export interface BundleImport {
  page: PageConfig
  theme: Partial<ThemeConfig>
  title?: string
}

export function bundleToPage(bundle: StitchScreenBundle, opts: { prompt?: string; pageName?: string; pageId?: string } = {}): BundleImport {
  const idPrefix = `st-${bundle.screenId.slice(0, 10)}-${Date.now().toString(36).slice(-4)}`
  const imported = importStitchHtml(bundle.html, { idPrefix })
  const tooBig = bundle.html.length > MAX_STORED_SOURCE
  const meta: StitchScreenMeta = {
    projectId: bundle.projectId,
    screenId: bundle.screenId,
    screenName: bundle.screenName,
    title: bundle.title,
    deviceType: bundle.deviceType,
    htmlFileName: bundle.htmlFileName,
    screenshotFileName: bundle.screenshotFileName,
    sourceHtml: tooBig ? undefined : bundle.html,
    sourceTruncated: tooBig || undefined,
    sourceHtmlHash: bundle.htmlHash,
    importedAt: new Date().toISOString(),
    prompt: opts.prompt,
    report: imported.report,
  }
  const name = opts.pageName || bundle.title || imported.title || 'Stitch screen'
  const page: PageConfig = {
    id: opts.pageId ?? `page-${idPrefix}`,
    name: name.slice(0, 60),
    path: `/${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'screen'}`,
    blocks: imported.blocks,
    stitchMeta: meta,
    provenance: { engine: 'stitch', model: 'Google Stitch', prompt: opts.prompt, at: meta.importedAt },
  }
  return { page, theme: imported.theme, title: imported.title }
}

/** Builds a whole prototype from one or more Stitch screens. */
export function bundlesToConfig(bundles: StitchScreenBundle[], prompt?: string): SiteConfig {
  const imports = bundles.map((b, i) => bundleToPage(b, { prompt, pageId: i === 0 ? 'page-home' : undefined }))
  if (imports[0]) imports[0].page.path = '/'
  const pages = imports.map((x) => x.page)
  return {
    name: (imports[0]?.title || bundles[0]?.title || prompt?.split(/\s+/).slice(0, 4).join(' ') || 'Stitch prototype').slice(0, 60),
    pages,
    blocks: pages[0]?.blocks ?? [],
    theme: imports[0]?.theme,
    stitch: bundles[0] ? { projectId: bundles[0].projectId } : undefined,
  }
}

// ---------------------------------------------------------------------------
// Engines
// ---------------------------------------------------------------------------

function describe(err: unknown): { message: string; code?: string; retryable: boolean } {
  if (err instanceof StitchApiError) return { message: err.message, code: err.code, retryable: err.retryable }
  if (err instanceof Error) return { message: err.message, retryable: false }
  return { message: String(err), retryable: false }
}

/**
 * Only retry when the request provably never reached our backend (so Stitch
 * never saw it). Any failure after that could mean Stitch already started
 * generating, and Stitch's guidance is not to re-send generation.
 */
function retryBeforeAccept(err: unknown): boolean {
  return err instanceof StitchApiError && err.code === 'BACKEND_UNREACHABLE'
}

async function runStitch(req: EngineRequest, attempts: EngineAttempt[]): Promise<EngineResult> {
  const started = Date.now()
  const onProgress = (p: StitchProgress) =>
    req.onStatus?.({ engine: 'stitch', phase: p.phase === 'polling' ? 'polling' : 'generating', message: p.message, attempt: p.attempt, maxAttempts: p.maxAttempts })
  const params = {
    prompt: req.prompt,
    projectId: req.stitchProjectId,
    projectTitle: req.prompt.split(/\s+/).slice(0, 6).join(' '),
    deviceType: req.deviceType ?? 'DESKTOP',
    modelId: req.modelId,
    designSystem: req.designSystem,
  }
  let op
  try {
    op = await stitchGenerateScreen(params, { signal: req.signal, onProgress })
  } catch (err) {
    if (!retryBeforeAccept(err) || req.signal?.aborted) throw err
    req.onStatus?.({ engine: 'stitch', phase: 'retrying', message: `UI UX Enhancer did not answer (${describe(err).message}). Trying once more.` })
    await new Promise((r) => setTimeout(r, 2000))
    op = await stitchGenerateScreen(params, { signal: req.signal, onProgress })
  }
  req.onStatus?.({ engine: 'stitch', phase: 'importing', message: 'Converting the Stitch screen into editable elements.' })
  const config = bundlesToConfig(op.bundles.slice(0, 1), req.prompt)
  if (!config.pages?.[0]?.blocks.length) throw new StitchApiError('The Stitch screen could not be converted into any editable sections.', 422, false, 'EMPTY_IMPORT')
  attempts.push({ engine: 'stitch', ok: true, ms: Date.now() - started })
  return {
    config,
    engine: 'stitch',
    model: 'Google Stitch',
    attempts,
    stitch: { projectId: op.projectId, screenIds: op.bundles.map((b) => b.screenId), extras: op.extras, polls: op.polls },
  }
}

async function runGemini(req: EngineRequest, attempts: EngineAttempt[]): Promise<EngineResult> {
  const started = Date.now()
  req.onStatus?.({ engine: 'gemini', phase: 'generating', message: req.image ? 'Gemini is reading the reference image and building the layout.' : 'Gemini is generating the layout.' })
  const r = await generateSiteConfig(req.prompt, req.signal, { direction: req.direction, seed: req.seed, image: req.image })
  attempts.push({ engine: 'gemini', ok: r.source !== 'synthesizer', ms: Date.now() - started, error: r.source === 'synthesizer' ? r.fallbackReason || 'No live AI provider answered' : undefined })
  const engine: EngineResult['engine'] = r.source === 'synthesizer' ? 'synthesizer' : !r.provider || r.provider === 'gemini' ? 'gemini' : 'ai'
  const at = new Date().toISOString()
  const pages = (r.config.pages ?? []).map((p) => ({ ...p, provenance: { engine, provider: r.provider, model: r.model, prompt: req.prompt, at } }))
  return { config: { ...r.config, pages }, engine, provider: r.provider, model: r.model, attempts, gemini: r }
}

/**
 * Generates a new design with the selected engine policy. Throws when the
 * chosen engine(s) fail; the error message lists every attempt.
 */
export async function generateDesign(req: EngineRequest): Promise<EngineResult> {
  const attempts: EngineAttempt[] = []
  if (req.mode === 'gemini') return runGemini(req, attempts)

  // Image-to-UI: the Stitch API has no image input
  if (req.image) {
    if (req.mode === 'stitch') throw new StitchApiError('UI UX Enhancer (Stitch) cannot read reference images through its API. Switch to Auto or Gemini for Image-to-UI.', 400, false, 'UNSUPPORTED')
    attempts.push({ engine: 'stitch', ok: false, ms: 0, skipped: true, error: 'Stitch API accepts text prompts only', code: 'UNSUPPORTED' })
    const r = await runGemini(req, attempts)
    return { ...r, fallbackFrom: 'stitch', fallbackReason: 'Reference images are handled by Gemini; the Stitch API takes text prompts only.' }
  }

  req.onStatus?.({ engine: 'stitch', phase: 'checking', message: 'Checking UI UX Enhancer.' })
  const status = await checkStitchStatus(req.signal)
  if (!status.configured) {
    const reason = status.backend ? 'UI UX Enhancer is not set up (STITCH_API_KEY is missing on the server).' : 'The UI UX Enhancer backend is not available on this server.'
    if (req.mode === 'stitch') throw new StitchApiError(reason, 503, false, 'MISSING_KEY')
    attempts.push({ engine: 'stitch', ok: false, ms: 0, skipped: true, error: reason, code: 'MISSING_KEY' })
    req.onStatus?.({ engine: 'gemini', phase: 'fallback', message: `${reason} Using the Gemini engine.` })
    const r = await runGemini(req, attempts)
    return { ...r, fallbackFrom: 'stitch', fallbackReason: reason }
  }

  const started = Date.now()
  try {
    return await runStitch(req, attempts)
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err
    const d = describe(err)
    attempts.push({ engine: 'stitch', ok: false, ms: Date.now() - started, error: d.message, code: d.code })
    if (req.mode === 'stitch') throw err
    const reason =
      d.code === 'RATE_LIMITED'
        ? `UI UX Enhancer hit a usage limit: ${d.message}`
        : d.code === 'STILL_RUNNING'
          ? `UI UX Enhancer is still working (the screen may still appear in Stitch project ${(err as StitchApiError).body?.projectId ?? ''}).`
          : `UI UX Enhancer failed: ${d.message}`
    req.onStatus?.({ engine: 'gemini', phase: 'fallback', message: `${reason} Switching to the Gemini engine for this new design.` })
    const r = await runGemini(req, attempts)
    return { ...r, fallbackFrom: 'stitch', fallbackReason: reason }
  }
}

export interface CompareResult {
  stitch: { ok: true; result: EngineResult } | { ok: false; error: string }
  gemini: { ok: true; result: EngineResult } | { ok: false; error: string }
}

/** Runs both engines at the same time on the same prompt, for side-by-side comparison. */
export async function generateBoth(req: Omit<EngineRequest, 'mode'>): Promise<CompareResult> {
  const [s, g] = await Promise.allSettled([
    req.image ? Promise.reject(new Error('The Stitch API takes text prompts only, so it cannot use the reference image.')) : generateDesign({ ...req, mode: 'stitch' }),
    generateDesign({ ...req, mode: 'gemini', onStatus: undefined }),
  ])
  return {
    stitch: s.status === 'fulfilled' ? { ok: true, result: s.value } : { ok: false, error: describe(s.reason).message },
    gemini: g.status === 'fulfilled' ? { ok: true, result: g.value } : { ok: false, error: describe(g.reason).message },
  }
}

/** One-line provenance for toasts and the AI panel. Never claims more than happened. */
export function provenanceLine(r: Pick<EngineResult, 'engine' | 'provider' | 'model' | 'fallbackFrom' | 'fallbackReason'>): string {
  const who =
    r.engine === 'stitch'
      ? 'UI UX Enhancer (Google Stitch)'
      : r.engine === 'gemini'
        ? `Gemini${r.model ? ` (${r.model})` : ''}`
        : r.engine === 'ai'
          ? `${r.provider ?? 'a backup AI provider'}${r.model ? ` (${r.model})` : ''}`
          : 'the offline rule-based synthesizer (not AI)'
  return `Generated by ${who}${r.fallbackFrom ? ' as the backup engine' : ''}.`
}
