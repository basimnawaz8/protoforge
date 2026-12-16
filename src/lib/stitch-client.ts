/**
 * Browser side of the UI UX Enhancer (Google Stitch) integration.
 *
 * Every call goes to our own backend at POST /api/stitch, which holds
 * STITCH_API_KEY. Nothing here ever sees or sends the key.
 */
import type {
  StitchCreativeRange,
  StitchDesignSystemAsset,
  StitchDesignTheme,
  StitchDeviceType,
  StitchModelId,
  StitchOutputExtras,
  StitchProject,
  StitchScreen,
  StitchScreenBundle,
  StitchScreenInstance,
  StitchVariantAspect,
} from './stitch/types'

export type * from './stitch/types'

/** Browser-side error with the backend's classification. */
export class StitchApiError extends Error {
  readonly status: number
  readonly retryable: boolean
  readonly code?: string
  readonly body?: Record<string, unknown>
  constructor(message: string, status: number, retryable: boolean, code?: string, body?: Record<string, unknown>) {
    super(message)
    this.name = 'StitchApiError'
    this.status = status
    this.retryable = retryable
    this.code = code
    this.body = body
  }
}

export type StitchFetch = typeof fetch
let fetchImpl: StitchFetch = (...args) => fetch(...args)
/** Tests swap the transport. */
export function setStitchFetch(f: StitchFetch | null) {
  fetchImpl = f ?? ((...args) => fetch(...args))
}

export async function callStitchApi<T = Record<string, unknown>>(action: string, payload: Record<string, unknown> = {}, signal?: AbortSignal): Promise<T> {
  let res: Response
  try {
    res = await fetchImpl('/api/stitch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload }),
      signal,
    })
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err
    throw new StitchApiError('The UI UX Enhancer backend (/api/stitch) could not be reached.', 503, true, 'BACKEND_UNREACHABLE')
  }
  const contentType = res.headers.get('content-type') || ''
  if (!contentType.includes('application/json')) {
    throw new StitchApiError('The UI UX Enhancer backend (/api/stitch) is not available on this server.', res.status || 503, false, 'NO_BACKEND')
  }
  const data = (await res.json()) as Record<string, unknown>
  if (!res.ok || typeof data.error === 'string') {
    throw new StitchApiError(
      typeof data.error === 'string' ? data.error : `UI UX Enhancer request failed (${res.status})`,
      res.status,
      Boolean(data.retryable) || res.status === 429 || res.status === 502 || res.status === 503 || res.status === 504,
      typeof data.code === 'string' ? data.code : undefined,
      data,
    )
  }
  return data as T
}

export interface StitchStatus {
  configured: boolean
  /** False when there is no /api/stitch at all (static hosting). */
  backend: boolean
  error?: string
}

let statusCache: { at: number; value: StitchStatus } | null = null
export async function checkStitchStatus(signal?: AbortSignal, maxAgeMs = 30_000): Promise<StitchStatus> {
  if (statusCache && Date.now() - statusCache.at < maxAgeMs) return statusCache.value
  let value: StitchStatus
  try {
    const r = await callStitchApi<{ configured: boolean }>('status', {}, signal)
    value = { configured: !!r.configured, backend: true }
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') throw err
    value = { configured: false, backend: !(err instanceof StitchApiError && (err.code === 'NO_BACKEND' || err.code === 'BACKEND_UNREACHABLE')), error: err instanceof Error ? err.message : String(err) }
  }
  statusCache = { at: Date.now(), value }
  return value
}
export function clearStitchStatusCache() {
  statusCache = null
}

// ---------------------------------------------------------------------------
// Long operations with polling
// ---------------------------------------------------------------------------

interface OpResponse {
  projectId: string
  bundles: StitchScreenBundle[]
  pending: boolean
  knownScreens?: Record<string, string>
  expected?: number
  extras?: StitchOutputExtras
}

export interface StitchProgress {
  phase: 'request' | 'polling'
  attempt: number
  maxAttempts: number
  message: string
}

export interface PollOptions {
  signal?: AbortSignal
  onProgress?: (p: StitchProgress) => void
  /** Delay between polls; Stitch's guidance is about 30 s, we start sooner. */
  intervalMs?: number
  maxAttempts?: number
  /** Injected in tests. */
  sleep?: (ms: number, signal?: AbortSignal) => Promise<void>
}

function defaultSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('Aborted', 'AbortError'))
    }, { once: true })
  })
}

export interface StitchOperation {
  projectId: string
  bundles: StitchScreenBundle[]
  extras?: StitchOutputExtras
  /** Number of polls it took (0 when the first response already had the result). */
  polls: number
}

async function runOperation(action: string, payload: Record<string, unknown>, opts: PollOptions = {}): Promise<StitchOperation> {
  opts.onProgress?.({ phase: 'request', attempt: 0, maxAttempts: opts.maxAttempts ?? 12, message: 'Sent to UI UX Enhancer (Google Stitch). This can take a few minutes.' })
  const first = await callStitchApi<OpResponse>(action, payload, opts.signal)
  if (!first.pending && first.bundles.length) return { projectId: first.projectId, bundles: first.bundles, extras: first.extras, polls: 0 }

  const sleep = opts.sleep ?? defaultSleep
  const max = opts.maxAttempts ?? 12
  const expected = first.expected ?? 1
  let bundles = first.bundles
  for (let attempt = 1; attempt <= max; attempt++) {
    opts.onProgress?.({ phase: 'polling', attempt, maxAttempts: max, message: `Still generating on Stitch. Checking for the result (${attempt} of ${max}).` })
    await sleep(attempt === 1 ? Math.min(10_000, opts.intervalMs ?? 15_000) : opts.intervalMs ?? 15_000, opts.signal)
    const polled = await callStitchApi<OpResponse>('pollScreens', { projectId: first.projectId, knownScreens: first.knownScreens ?? {}, expected }, opts.signal)
    if (polled.bundles.length > bundles.length) bundles = polled.bundles
    if (!polled.pending) return { projectId: first.projectId, bundles, extras: first.extras, polls: attempt }
  }
  if (bundles.length) return { projectId: first.projectId, bundles, extras: first.extras, polls: max }
  throw new StitchApiError(
    `Stitch has not finished after ${max} checks. The design may still appear in your Stitch project ${first.projectId}; use "Import from Stitch" to bring it in later.`,
    504,
    true,
    'STILL_RUNNING',
    { projectId: first.projectId },
  )
}

export interface GenerateScreenParams {
  prompt: string
  projectId?: string
  projectTitle?: string
  deviceType?: StitchDeviceType
  modelId?: StitchModelId
  designSystem?: string
}

export function stitchGenerateScreen(params: GenerateScreenParams, opts?: PollOptions): Promise<StitchOperation> {
  return runOperation('generate', { ...params }, opts)
}

export function stitchEditScreens(
  params: { projectId: string; selectedScreenIds: string[]; prompt: string; deviceType?: StitchDeviceType; modelId?: StitchModelId },
  opts?: PollOptions,
): Promise<StitchOperation> {
  return runOperation('editScreens', { ...params }, opts)
}

export function stitchGenerateVariants(
  params: {
    projectId: string
    selectedScreenIds: string[]
    prompt: string
    variantCount?: number
    creativeRange?: StitchCreativeRange
    aspects?: StitchVariantAspect[]
    deviceType?: StitchDeviceType
    modelId?: StitchModelId
  },
  opts?: PollOptions,
): Promise<StitchOperation> {
  return runOperation('generateVariants', { ...params }, opts)
}

// ---------------------------------------------------------------------------
// Projects, screens, design systems
// ---------------------------------------------------------------------------

export async function stitchListProjects(params: { pageToken?: string; filter?: 'view=owned' | 'view=shared' } = {}, signal?: AbortSignal) {
  const r = await callStitchApi<{ projects: StitchProject[]; nextPageToken?: string }>('listProjects', params, signal)
  return { projects: r.projects ?? [], nextPageToken: r.nextPageToken || '' }
}
export async function stitchGetProject(projectId: string, signal?: AbortSignal): Promise<StitchProject> {
  return (await callStitchApi<{ project: StitchProject }>('getProject', { projectId }, signal)).project
}
export async function stitchCreateProject(title: string, signal?: AbortSignal) {
  return callStitchApi<{ project: StitchProject; projectId: string }>('createProject', { title }, signal)
}
export async function stitchRenameProject(projectId: string, title: string, signal?: AbortSignal) {
  return (await callStitchApi<{ project: StitchProject }>('updateProject', { projectId, title }, signal)).project
}
export async function stitchDeleteProject(projectId: string, confirm: string, signal?: AbortSignal) {
  return callStitchApi<{ deleted: boolean }>('deleteProject', { projectId, confirm }, signal)
}
export async function stitchListScreens(projectId: string, signal?: AbortSignal): Promise<StitchScreen[]> {
  return (await callStitchApi<{ screens: StitchScreen[] }>('listScreens', { projectId }, signal)).screens ?? []
}
export async function stitchDownloadScreen(projectId: string, screenId: string, signal?: AbortSignal, includeScreenshot = true): Promise<StitchScreenBundle> {
  return (await callStitchApi<{ bundle: StitchScreenBundle }>('downloadScreen', { projectId, screenId, includeScreenshot }, signal)).bundle
}

export interface UpdateScreenResult {
  updated: boolean
  conflict?: boolean
  remoteHash?: string
  remoteHtml?: string
  previousHtml?: string
  previousHash?: string
}

/**
 * Overwrites a Stitch screen's HTML. The backend refuses unless
 * `confirmOverwrite` is true, and answers 409 (returned here as
 * `{ conflict: true }`) when the remote screen no longer matches the hash
 * recorded at import, unless `force` is set after the user reviewed it.
 */
export async function stitchUpdateScreen(
  params: { projectId: string; screenId: string; html: string; expectedRemoteHash?: string; force?: boolean },
  signal?: AbortSignal,
): Promise<UpdateScreenResult> {
  try {
    return await callStitchApi<UpdateScreenResult>('updateScreen', { ...params, confirmOverwrite: true }, signal)
  } catch (err) {
    if (err instanceof StitchApiError && err.status === 409 && err.body) {
      return { updated: false, conflict: true, remoteHash: err.body.remoteHash as string | undefined, remoteHtml: err.body.remoteHtml as string | undefined }
    }
    throw err
  }
}

export async function stitchUploadScreen(params: { projectId: string; mimeType: string; dataBase64: string; title?: string }, signal?: AbortSignal) {
  return (await callStitchApi<{ screens: StitchScreen[] }>('uploadScreen', params, signal)).screens ?? []
}

export async function stitchListDesignSystems(projectId?: string, signal?: AbortSignal): Promise<StitchDesignSystemAsset[]> {
  return (await callStitchApi<{ designSystems: StitchDesignSystemAsset[] }>('listDesignSystems', { projectId }, signal)).designSystems ?? []
}
export async function stitchSaveDesignSystem(
  params: { projectId: string; designSystem: { displayName: string; theme: StitchDesignTheme }; assetName?: string; apply?: boolean; screenInstances?: StitchScreenInstance[] },
  signal?: AbortSignal,
) {
  return callStitchApi<{ assetName: string; applied: number }>('saveDesignSystem', params, signal)
}
export async function stitchApplyDesignSystem(params: { projectId: string; assetId: string; screenInstances: StitchScreenInstance[] }, signal?: AbortSignal) {
  return callStitchApi<{ applied: number }>('applyDesignSystem', params, signal)
}
export async function stitchUploadDesignMd(projectId: string, designMd: string, signal?: AbortSignal) {
  return callStitchApi<{ uploaded: boolean; designSystemCreated: boolean }>('uploadDesignMd', { projectId, designMd }, signal)
}
