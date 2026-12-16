/**
 * Shared backend handler for POST /api/stitch (Vite dev middleware, Vercel
 * and Netlify all call this). STITCH_API_KEY stays on the server: the
 * browser sends an `action` plus arguments and never sees the key.
 *
 * Every action maps onto an official Stitch MCP tool (see
 * docs/STITCH_FEATURE_MATRIX.md). Long operations (generate, edit, variants)
 * return `pending: true` when they outlive the host's time limit; the
 * browser then calls `pollScreens`, as the Stitch tool instructions advise
 * ("don't retry, poll get_screen/list_screens").
 */
import {
  callStitchTool,
  cleanAssetId,
  cleanProjectId,
  cleanScreenId,
  computeContentHash,
  downloadStitchScreenBundle,
  extractId,
  extractOutputExtras,
  extractScreensFromResponse,
  redactSecrets,
  screenHtmlRef,
  screenIsReady,
  stitchRestPost,
  StitchError,
  utf8ToBase64,
  type TransportOptions,
} from './stitch/mcp'
import type {
  StitchDesignSystemAsset,
  StitchDesignTheme,
  StitchOperationResult,
  StitchProject,
  StitchScreen,
  StitchScreenBundle,
} from './stitch/types'

export interface StitchHandlerResult {
  status: number
  body: Record<string, unknown>
}

export interface StitchHandlerOptions {
  /** Aborts when the client goes away. */
  signal?: AbortSignal
  /**
   * How long this host lets one request run. Long Stitch calls are cut a
   * few seconds before it and reported as pending instead of failing.
   */
  deadlineMs?: number
  endpoint?: string
  fetchImpl?: typeof fetch
}

const DEVICE = ['MOBILE', 'DESKTOP', 'TABLET', 'AGNOSTIC']
const MODELS = ['GEMINI_3_8_FLASH', 'GEMINI_3_5_FLASH_LITE']
const RANGES = ['REFINE', 'EXPLORE', 'REIMAGINE']
const ASPECTS = ['LAYOUT', 'COLOR_SCHEME', 'IMAGES', 'TEXT_FONT', 'TEXT_CONTENT']
const IMAGE_MIME = ['image/png', 'image/jpeg', 'image/webp']
const MAX_PROMPT = 5000
const MAX_HTML = 2_000_000
const MAX_IMAGE_B64 = 7_000_000

const bad = (error: string): StitchHandlerResult => ({ status: 400, body: { error, code: 'VALIDATION_ERROR', retryable: false } })
const pick = (v: unknown, allowed: string[]) => (typeof v === 'string' && allowed.includes(v) ? v : undefined)
const text = (v: unknown, max = MAX_PROMPT) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function deviceArgs(body: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  const d = pick(body.deviceType, DEVICE)
  const m = pick(body.modelId, MODELS)
  if (d) out.deviceType = d
  if (m) out.modelId = m
  return out
}

async function projectTheme(apiKey: string, projectId: string, t: TransportOptions): Promise<StitchDesignTheme | undefined> {
  const project = await callStitchTool<StitchProject>(apiKey, 'get_project', { name: `projects/${projectId}` }, t).catch(() => null)
  return project?.designTheme
}

/** Screen id -> html file name, so an in-place edit (same id, new file) is noticed. */
async function screenSnapshot(apiKey: string, projectId: string, t: TransportOptions): Promise<Record<string, string>> {
  const listed = await callStitchTool<{ screens?: StitchScreen[] }>(apiKey, 'list_screens', { projectId }, t).catch(() => ({ screens: [] as StitchScreen[] }))
  const snap: Record<string, string> = {}
  for (const s of listed.screens ?? []) snap[extractId(s.name, `projects/${projectId}/screens/`)] = screenHtmlRef(s) ?? ''
  return snap
}

function isOurTimeout(err: unknown, internal: AbortSignal, outer?: AbortSignal): boolean {
  if (outer?.aborted) return false
  if (internal.aborted) return true
  return err instanceof StitchError && (err.status === 504 || err.code === 'NETWORK_ERROR' || /timeout|deadline/i.test(err.message))
}

/**
 * Runs generate/edit/variants. Returns finished bundles, or pending + the
 * screen snapshot taken before the call so pollScreens can find the result.
 */
async function longOperation(
  apiKey: string,
  tool: 'generate_screen_from_text' | 'edit_screens' | 'generate_variants',
  args: Record<string, unknown>,
  projectId: string,
  expected: number,
  o: StitchHandlerOptions,
): Promise<StitchOperationResult & { knownScreens: Record<string, string> }> {
  const base: TransportOptions = { endpoint: o.endpoint, fetchImpl: o.fetchImpl, signal: o.signal }
  const knownScreens = await screenSnapshot(apiKey, projectId, base)

  const internal = new AbortController()
  const onOuter = () => internal.abort()
  o.signal?.addEventListener('abort', onOuter)
  const budget = o.deadlineMs ? Math.max(5_000, o.deadlineMs - 6_000) : undefined
  const timer = budget ? setTimeout(() => internal.abort(), budget) : undefined
  try {
    const res = await callStitchTool<Record<string, unknown>>(apiKey, tool, args, { ...base, signal: internal.signal })
    const extras = extractOutputExtras(res)
    const screens = extractScreensFromResponse(res)
    if (screens.length === 0) return { projectId, bundles: [], pending: true, knownScreens, expected, extras }
    const theme = await projectTheme(apiKey, projectId, base)
    const ready = screens.filter(screenIsReady)
    const bundles = await Promise.all(ready.map((s) => downloadStitchScreenBundle(apiKey, projectId, s, theme, base)))
    const pending = ready.length < Math.min(expected, screens.length)
    return { projectId, bundles, pending, knownScreens, expected, extras }
  } catch (err) {
    if (isOurTimeout(err, internal.signal, o.signal)) return { projectId, bundles: [], pending: true, knownScreens, expected }
    throw err
  } finally {
    if (timer) clearTimeout(timer)
    o.signal?.removeEventListener('abort', onOuter)
  }
}

function opBody(r: StitchOperationResult & { knownScreens: Record<string, string> }): Record<string, unknown> {
  return {
    projectId: r.projectId,
    bundles: r.bundles,
    pending: !!r.pending,
    knownScreens: r.knownScreens,
    expected: r.expected,
    extras: r.extras,
  }
}

export async function handleStitchAction(
  apiKey: string | undefined,
  rawBody: Record<string, unknown>,
  options: StitchHandlerOptions | AbortSignal = {},
): Promise<StitchHandlerResult> {
  const o: StitchHandlerOptions = options instanceof AbortSignal ? { signal: options } : options
  const t: TransportOptions = { endpoint: o.endpoint, fetchImpl: o.fetchImpl, signal: o.signal }
  const body = rawBody && typeof rawBody === 'object' ? rawBody : {}
  const action = typeof body.action === 'string' ? body.action : ''

  if (action === 'status') {
    return { status: 200, body: { configured: Boolean(apiKey && apiKey.trim()), engine: 'Google Stitch (MCP)' } }
  }
  if (!apiKey || !apiKey.trim()) {
    return {
      status: 503,
      body: { error: 'UI UX Enhancer is not set up: STITCH_API_KEY is missing on the server. Add it to .env.local and restart the dev server.', code: 'MISSING_KEY', retryable: false },
    }
  }

  try {
    switch (action) {
      // ----- Projects ------------------------------------------------------
      case 'listProjects': {
        const args: Record<string, unknown> = {}
        if (body.filter === 'view=shared' || body.filter === 'view=owned') args.filter = body.filter
        if (typeof body.pageToken === 'string' && body.pageToken) args.pageToken = body.pageToken
        args.pageSize = Math.min(100, Math.max(1, Number(body.pageSize) || 50))
        const res = await callStitchTool<{ projects?: StitchProject[]; nextPageToken?: string; next_page_token?: string }>(apiKey, 'list_projects', args, t)
        return { status: 200, body: { projects: res.projects ?? [], nextPageToken: res.nextPageToken || res.next_page_token || '' } }
      }
      case 'getProject': {
        const projectId = cleanProjectId(body.projectId)
        if (!projectId) return bad('projectId is required')
        const project = await callStitchTool<StitchProject>(apiKey, 'get_project', { name: `projects/${projectId}` }, t)
        return { status: 200, body: { project } }
      }
      case 'createProject': {
        const title = text(body.title, 120) || 'ProtoForge prototype'
        const project = await callStitchTool<StitchProject>(apiKey, 'create_project', { title }, t)
        return { status: 200, body: { project, projectId: extractId(project.name, 'projects/') } }
      }
      case 'updateProject': {
        const projectId = cleanProjectId(body.projectId)
        if (!projectId) return bad('projectId is required')
        const args: Record<string, unknown> = { name: `projects/${projectId}` }
        const mask: string[] = []
        if (typeof body.title === 'string' && body.title.trim()) {
          args.title = body.title.trim().slice(0, 120)
          mask.push('title')
        }
        const vis = pick(body.visibility, ['PUBLIC', 'PRIVATE'])
        if (vis) {
          args.visibility = vis
          mask.push('visibility')
        }
        if (!mask.length) return bad('Nothing to update (title or visibility)')
        args.updateMask = mask
        const project = await callStitchTool<StitchProject>(apiKey, 'update_project', args, t)
        return { status: 200, body: { project } }
      }
      case 'deleteProject': {
        const projectId = cleanProjectId(body.projectId)
        if (!projectId) return bad('projectId is required')
        // Irreversible on Stitch's side: the browser must send the typed confirmation.
        if (body.confirm !== `DELETE ${projectId}`) return { status: 428, body: { error: 'Deleting a Stitch project cannot be undone. Confirmation is required.', code: 'CONFIRMATION_REQUIRED' } }
        await callStitchTool(apiKey, 'delete_project', { name: `projects/${projectId}` }, t)
        return { status: 200, body: { deleted: true } }
      }

      // ----- Screens -------------------------------------------------------
      case 'listScreens': {
        const projectId = cleanProjectId(body.projectId)
        if (!projectId) return bad('projectId is required')
        const res = await callStitchTool<{ screens?: StitchScreen[] }>(apiKey, 'list_screens', { projectId }, t)
        return { status: 200, body: { screens: res.screens ?? [] } }
      }
      case 'getScreen': {
        const projectId = cleanProjectId(body.projectId)
        const screenId = cleanScreenId(body.screenId)
        if (!projectId || !screenId) return bad('projectId and screenId are required')
        const screen = await callStitchTool<StitchScreen>(apiKey, 'get_screen', { name: `projects/${projectId}/screens/${screenId}` }, t)
        return { status: 200, body: { screen } }
      }
      case 'downloadScreen': {
        const projectId = cleanProjectId(body.projectId)
        const screenId = cleanScreenId(body.screenId)
        if (!projectId || !screenId) return bad('projectId and screenId are required')
        const [screen, theme] = await Promise.all([
          callStitchTool<StitchScreen>(apiKey, 'get_screen', { name: `projects/${projectId}/screens/${screenId}` }, t),
          projectTheme(apiKey, projectId, t),
        ])
        const bundle = await downloadStitchScreenBundle(apiKey, projectId, screen, theme, { ...t, includeScreenshot: body.includeScreenshot !== false })
        return { status: 200, body: { bundle } }
      }

      // ----- Generation ----------------------------------------------------
      case 'generate': {
        const prompt = text(body.prompt)
        if (!prompt) return bad('prompt is required')
        let projectId = cleanProjectId(body.projectId)
        if (!projectId) {
          const title = text(body.projectTitle, 120) || prompt.split(/\s+/).slice(0, 6).join(' ')
          const created = await callStitchTool<StitchProject>(apiKey, 'create_project', { title }, t)
          projectId = extractId(created.name, 'projects/')
          if (!projectId) throw new StitchError('Stitch did not return a project id', 502, true)
        }
        const args: Record<string, unknown> = { projectId, prompt, ...deviceArgs(body) }
        const ds = typeof body.designSystem === 'string' && /^assets\/\d+$/.test(body.designSystem) ? body.designSystem : undefined
        if (ds) args.designSystem = ds
        const r = await longOperation(apiKey, 'generate_screen_from_text', args, projectId, 1, o)
        return { status: 200, body: opBody(r) }
      }
      case 'editScreens': {
        const projectId = cleanProjectId(body.projectId)
        const ids = Array.isArray(body.selectedScreenIds) ? body.selectedScreenIds.map(cleanScreenId).filter(Boolean).slice(0, 10) : []
        const prompt = text(body.prompt)
        if (!projectId || !ids.length || !prompt) return bad('projectId, selectedScreenIds and prompt are required')
        const r = await longOperation(apiKey, 'edit_screens', { projectId, selectedScreenIds: ids, prompt, ...deviceArgs(body) }, projectId, ids.length, o)
        return { status: 200, body: opBody(r) }
      }
      case 'generateVariants': {
        const projectId = cleanProjectId(body.projectId)
        const ids = Array.isArray(body.selectedScreenIds) ? body.selectedScreenIds.map(cleanScreenId).filter(Boolean).slice(0, 10) : []
        const prompt = text(body.prompt)
        if (!projectId || !ids.length || !prompt) return bad('projectId, selectedScreenIds and prompt are required')
        const variantCount = Math.min(5, Math.max(1, Math.round(Number(body.variantCount) || 3)))
        const variantOptions: Record<string, unknown> = { variantCount, creativeRange: pick(body.creativeRange, RANGES) ?? 'EXPLORE' }
        const aspects = Array.isArray(body.aspects) ? body.aspects.filter((a): a is string => typeof a === 'string' && ASPECTS.includes(a)) : []
        if (aspects.length) variantOptions.aspects = aspects
        const r = await longOperation(apiKey, 'generate_variants', { projectId, selectedScreenIds: ids, prompt, variantOptions, ...deviceArgs(body) }, projectId, variantCount * ids.length, o)
        return { status: 200, body: opBody(r) }
      }
      case 'pollScreens': {
        const projectId = cleanProjectId(body.projectId)
        if (!projectId) return bad('projectId is required')
        const known = body.knownScreens && typeof body.knownScreens === 'object' ? (body.knownScreens as Record<string, string>) : {}
        const expected = Math.max(1, Math.min(25, Number(body.expected) || 1))
        const listed = await callStitchTool<{ screens?: StitchScreen[] }>(apiKey, 'list_screens', { projectId }, t)
        const changed = (listed.screens ?? []).filter((s) => {
          const id = extractId(s.name, `projects/${projectId}/screens/`)
          const html = screenHtmlRef(s) ?? ''
          return !(id in known) || (html && known[id] !== html)
        })
        const ready = changed.filter(screenIsReady)
        const failed = changed.filter((s) => s.screenMetadata?.status === 'FAILED')
        if (failed.length && !ready.length) {
          return { status: 502, body: { error: `Stitch reported the generation failed${failed[0].screenMetadata?.statusMessage ? `: ${failed[0].screenMetadata.statusMessage}` : ''}`, retryable: true } }
        }
        const theme = ready.length ? await projectTheme(apiKey, projectId, t) : undefined
        const bundles: StitchScreenBundle[] = []
        for (const s of ready.slice(0, expected)) bundles.push(await downloadStitchScreenBundle(apiKey, projectId, s, theme, t))
        return { status: 200, body: { projectId, bundles, pending: bundles.length < expected, expected } }
      }

      // ----- Sync back (destructive, guarded) ------------------------------
      case 'updateScreen': {
        const projectId = cleanProjectId(body.projectId)
        const screenId = cleanScreenId(body.screenId)
        const html = typeof body.html === 'string' ? body.html : ''
        if (!projectId || !screenId || !html) return bad('projectId, screenId and html are required')
        if (html.length > MAX_HTML) return bad('HTML is too large to sync (limit 2 MB)')
        if (body.confirmOverwrite !== true) {
          return { status: 428, body: { error: 'Overwriting a Stitch screen replaces its HTML. Confirmation is required.', code: 'CONFIRMATION_REQUIRED' } }
        }
        const name = `projects/${projectId}/screens/${screenId}`
        const current = await callStitchTool<StitchScreen>(apiKey, 'get_screen', { name }, t)
        const currentBundle = await downloadStitchScreenBundle(apiKey, projectId, current, undefined, { ...t, includeScreenshot: false }).catch(() => null)
        const remoteHash = currentBundle?.htmlHash
        const expectedRemoteHash = typeof body.expectedRemoteHash === 'string' ? body.expectedRemoteHash : ''
        if (!body.force && (!expectedRemoteHash || (remoteHash && remoteHash !== expectedRemoteHash))) {
          return {
            status: 409,
            body: {
              updated: false,
              conflict: true,
              remoteHash,
              remoteHtml: currentBundle?.html,
              error: expectedRemoteHash
                ? 'The Stitch screen changed after you imported it. Review the difference before overwriting.'
                : 'No import snapshot to compare with. Re-import the screen or confirm a forced overwrite.',
              code: 'CONFLICT',
            },
          }
        }
        await callStitchTool(apiKey, 'update_screen', { name, htmlCodeBase64: utf8ToBase64(html), updateMask: ['html_code'] }, t)
        return { status: 200, body: { updated: true, conflict: false, remoteHash: await computeContentHash(html), previousHtml: currentBundle?.html, previousHash: remoteHash } }
      }
      case 'uploadScreen': {
        // REST screens:batchCreate (used by the official SDK's project.upload): adds an image or HTML file as a new screen.
        const projectId = cleanProjectId(body.projectId)
        const mimeType = typeof body.mimeType === 'string' ? body.mimeType : ''
        const data = typeof body.dataBase64 === 'string' ? body.dataBase64.replace(/^data:[^;]+;base64,/, '') : ''
        if (!projectId || !data) return bad('projectId and dataBase64 are required')
        if (![...IMAGE_MIME, 'text/html'].includes(mimeType)) return bad('Only PNG, JPEG, WEBP or HTML can be uploaded')
        if (data.length > MAX_IMAGE_B64) return bad('File is too large (limit about 5 MB)')
        const isHtml = mimeType === 'text/html'
        const file = { fileContentBase64: data, mimeType }
        const screen: Record<string, unknown> = { screenType: isHtml ? 'DOCUMENT' : 'IMAGE', isCreatedByClient: true, ...(isHtml ? { htmlCode: file } : { screenshot: file }) }
        const title = text(body.title, 120)
        if (title) screen.title = title
        const raw = await stitchRestPost<{ results?: { screen?: StitchScreen }[] }>(apiKey, `projects/${projectId}/screens:batchCreate`, { parent: `projects/${projectId}`, requests: [{ screen }], createScreenInstances: true }, t)
        const screens = (raw.results ?? []).map((r) => r.screen).filter((s): s is StitchScreen => !!s)
        return { status: 200, body: { screens } }
      }

      // ----- Design systems ------------------------------------------------
      case 'listDesignSystems': {
        const projectId = cleanProjectId(body.projectId)
        const res = await callStitchTool<{ designSystems?: StitchDesignSystemAsset[] }>(apiKey, 'list_design_systems', projectId ? { projectId } : {}, t)
        return { status: 200, body: { designSystems: res.designSystems ?? [] } }
      }
      case 'saveDesignSystem': {
        // create_design_system, then update_design_system (as the tool instructions require), optionally apply.
        const projectId = cleanProjectId(body.projectId)
        const designSystem = body.designSystem as { displayName?: string; theme?: StitchDesignTheme } | undefined
        if (!projectId || !designSystem?.theme) return bad('projectId and designSystem.theme are required')
        const ds = { displayName: text(designSystem.displayName, 80) || 'ProtoForge theme', theme: designSystem.theme }
        let assetName = typeof body.assetName === 'string' && /^assets\/\d+$/.test(body.assetName) ? body.assetName : ''
        if (!assetName) {
          const created = await callStitchTool<{ name?: string }>(apiKey, 'create_design_system', { projectId, designSystem: ds }, t)
          assetName = created.name ?? ''
          if (!assetName) throw new StitchError('Stitch did not return a design system id', 502, true)
        }
        const updated = await callStitchTool<StitchDesignSystemAsset>(apiKey, 'update_design_system', { name: assetName, projectId, designSystem: ds }, t)
        let applied = 0
        const instances = Array.isArray(body.screenInstances) ? (body.screenInstances as { id?: string; sourceScreen?: string }[]).filter((s) => s?.id && s?.sourceScreen) : []
        if (instances.length && body.apply === true) {
          await callStitchTool(apiKey, 'apply_design_system', { projectId, assetId: cleanAssetId(assetName), selectedScreenInstances: instances.map((s) => ({ id: s.id, sourceScreen: s.sourceScreen })) }, t)
          applied = instances.length
        }
        return { status: 200, body: { assetName, designSystem: updated, applied } }
      }
      case 'applyDesignSystem': {
        const projectId = cleanProjectId(body.projectId)
        const assetId = cleanAssetId(body.assetId)
        const instances = Array.isArray(body.screenInstances) ? (body.screenInstances as { id?: string; sourceScreen?: string }[]).filter((s) => s?.id && s?.sourceScreen) : []
        if (!projectId || !assetId || !instances.length) return bad('projectId, assetId and screenInstances are required')
        const res = await callStitchTool<Record<string, unknown>>(apiKey, 'apply_design_system', { projectId, assetId, selectedScreenInstances: instances.map((s) => ({ id: s.id, sourceScreen: s.sourceScreen })) }, t)
        return { status: 200, body: { applied: instances.length, extras: extractOutputExtras(res) } }
      }
      case 'uploadDesignMd': {
        const projectId = cleanProjectId(body.projectId)
        const designMd = typeof body.designMd === 'string' ? body.designMd : ''
        if (!projectId || !designMd.trim()) return bad('projectId and designMd are required')
        if (designMd.length > 200_000) return bad('DESIGN.md is too large (limit 200 KB)')
        await callStitchTool(apiKey, 'upload_design_md', { projectId, designMdBase64: utf8ToBase64(designMd) }, t)
        // The tool instructions say to create the design system from the uploaded file next.
        // That needs the screen instance the upload created, read from the project.
        const project = await callStitchTool<StitchProject>(apiKey, 'get_project', { name: `projects/${projectId}` }, t)
        const inst = [...(project.screenInstances ?? [])].reverse().find((s) => s.id && s.sourceScreen)
        let created = false
        if (inst?.id && inst.sourceScreen) {
          await callStitchTool(apiKey, 'create_design_system_from_design_md', { projectId, selectedScreenInstance: { id: inst.id, sourceScreen: inst.sourceScreen } }, t)
          created = true
        }
        return { status: 200, body: { uploaded: true, designSystemCreated: created } }
      }

      default:
        return bad(`Unknown Stitch action: ${action || '(none)'}`)
    }
  } catch (err) {
    if (err instanceof StitchError) {
      const status = err.code === 'MISSING_KEY' ? 503 : err.status && err.status >= 400 && err.status < 600 ? err.status : err.code === 'RATE_LIMITED' ? 429 : 502
      return { status, body: { error: redactSecrets(err.message, apiKey), retryable: err.retryable, code: err.code } }
    }
    if (err instanceof Error && err.name === 'AbortError') {
      return { status: 499, body: { error: 'Request cancelled', code: 'CANCELLED', retryable: false } }
    }
    return { status: 500, body: { error: redactSecrets(err instanceof Error ? err.message : 'Stitch request failed', apiKey), retryable: true } }
  }
}
