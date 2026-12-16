import { beforeEach, describe, expect, it } from 'vitest'
import { handleStitchAction } from '@/lib/stitch-server'
import { parseRpcBody, resetStitchSessions } from '@/lib/stitch/mcp'
import { createFakeStitch } from './helpers/fake-stitch'

// All tests here run against an in-memory MOCK of the Stitch MCP server.
const KEY = 'AIzaFAKE-test-key-0123456789abcdefghij'

beforeEach(() => resetStitchSessions())

describe('Stitch backend: configuration and secrets', () => {
  it('reports status without needing a key, and never returns the key', async () => {
    const r = await handleStitchAction(undefined, { action: 'status' })
    expect(r.body).toMatchObject({ configured: false })
    const ok = await handleStitchAction(KEY, { action: 'status' })
    expect(ok.body.configured).toBe(true)
    expect(JSON.stringify(ok.body)).not.toContain(KEY)
  })

  it('refuses every Stitch action without STITCH_API_KEY', async () => {
    const r = await handleStitchAction('', { action: 'listProjects' })
    expect(r.status).toBe(503)
    expect(r.body.code).toBe('MISSING_KEY')
  })

  it('sends the key only as X-Goog-Api-Key, performs the MCP handshake and reuses the session', async () => {
    const fake = createFakeStitch()
    await handleStitchAction(KEY, { action: 'listProjects' }, { fetchImpl: fake.fetchImpl })
    await handleStitchAction(KEY, { action: 'listProjects' }, { fetchImpl: fake.fetchImpl })
    expect(fake.rpcMethods.filter((m) => m === 'initialize')).toHaveLength(1)
    expect(fake.calls.every((c) => c.headers['x-goog-api-key'] === KEY && c.headers['mcp-session-id'] === 'sess-1')).toBe(true)
  })

  it('works with a stateless server that does not support initialize', async () => {
    const fake = createFakeStitch({ sessionId: null })
    const r = await handleStitchAction(KEY, { action: 'listProjects' }, { fetchImpl: fake.fetchImpl })
    expect(r.status).toBe(200)
    expect(fake.calls[0].headers['mcp-session-id']).toBeUndefined()
  })

  it('redacts the key if an upstream error echoes it, and classifies rate limits', async () => {
    const fake = createFakeStitch({ toolErrors: { list_projects: 'RESOURCE_EXHAUSTED: rate limit exceeded' }, echoKeyInErrors: true })
    const r = await handleStitchAction(KEY, { action: 'listProjects' }, { fetchImpl: fake.fetchImpl })
    expect(r.status).toBe(429)
    expect(r.body.code).toBe('RATE_LIMITED')
    expect(r.body.retryable).toBe(true)
    expect(String(r.body.error)).not.toContain(KEY)
    expect(String(r.body.error)).toContain('[redacted]')
  })

  it('maps HTTP auth failures to AUTH_FAILED', async () => {
    const fake = createFakeStitch({ httpStatus: { list_projects: 401 } })
    const r = await handleStitchAction(KEY, { action: 'listProjects' }, { fetchImpl: fake.fetchImpl })
    expect(r.status).toBe(401)
    expect(r.body.code).toBe('AUTH_FAILED')
  })
})

describe('Stitch backend: generation', () => {
  it('creates a project, generates a screen and downloads HTML + screenshot', async () => {
    const fake = createFakeStitch({ sse: true })
    const r = await handleStitchAction(KEY, { action: 'generate', prompt: 'A ramen restaurant site', deviceType: 'DESKTOP', modelId: 'GEMINI_3_8_FLASH' }, { fetchImpl: fake.fetchImpl })
    expect(r.status).toBe(200)
    const body = r.body as { pending: boolean; bundles: { html: string; htmlHash: string; screenshotDataUrl?: string; projectId: string }[]; extras: { text: string[]; suggestions: string[]; designSystemAsset?: string } }
    expect(body.pending).toBe(false)
    expect(body.bundles).toHaveLength(1)
    expect(body.bundles[0].html).toContain('Tonkotsu Lane')
    expect(body.bundles[0].htmlHash).toMatch(/^[0-9a-f]{64}$/)
    expect(body.bundles[0].screenshotDataUrl).toMatch(/^data:image\/png;base64,/)
    expect(body.extras.text).toContain('Here is your screen.')
    expect(body.extras.suggestions).toContain('Add a menu page')
    expect(body.extras.designSystemAsset).toBe('assets/15996705518239280238')
    const gen = fake.calls.find((c) => c.tool === 'generate_screen_from_text')!
    expect(gen.args).toMatchObject({ prompt: 'A ramen restaurant site', deviceType: 'DESKTOP', modelId: 'GEMINI_3_8_FLASH' })
    expect(fake.calls.filter((c) => c.tool === 'generate_screen_from_text')).toHaveLength(1)
  })

  it('drops invalid enum values instead of forwarding them', async () => {
    const fake = createFakeStitch()
    await handleStitchAction(KEY, { action: 'generate', prompt: 'x', deviceType: 'WATCH', modelId: 'GPT' }, { fetchImpl: fake.fetchImpl })
    const gen = fake.calls.find((c) => c.tool === 'generate_screen_from_text')!
    expect(gen.args.deviceType).toBeUndefined()
    expect(gen.args.modelId).toBeUndefined()
  })

  it('reports a slow generation as pending (never re-sends it) and finds it by polling', async () => {
    const fake = createFakeStitch({ slowGeneration: true })
    const first = await handleStitchAction(KEY, { action: 'generate', prompt: 'slow', projectTitle: 'Slow' }, { fetchImpl: fake.fetchImpl, deadlineMs: 6_100 })
    expect(first.body.pending).toBe(true)
    expect(first.body.bundles).toEqual([])
    const poll = await handleStitchAction(KEY, { action: 'pollScreens', projectId: first.body.projectId, knownScreens: first.body.knownScreens, expected: 1 }, { fetchImpl: fake.fetchImpl })
    expect(poll.body.pending).toBe(false)
    expect((poll.body.bundles as unknown[]).length).toBe(1)
    expect(fake.calls.filter((c) => c.tool === 'generate_screen_from_text')).toHaveLength(1)
  }, 15_000)

  it('edits a screen and generates variants with validated options', async () => {
    const fake = createFakeStitch()
    const gen = await handleStitchAction(KEY, { action: 'generate', prompt: 'base' }, { fetchImpl: fake.fetchImpl })
    const b = (gen.body.bundles as { projectId: string; screenId: string }[])[0]
    const edit = await handleStitchAction(KEY, { action: 'editScreens', projectId: b.projectId, selectedScreenIds: [`projects/${b.projectId}/screens/${b.screenId}`], prompt: 'darker' }, { fetchImpl: fake.fetchImpl })
    expect((edit.body.bundles as { html: string }[])[0].html).toContain('Tonkotsu Lane Edited')
    expect(fake.calls.find((c) => c.tool === 'edit_screens')!.args.selectedScreenIds).toEqual([b.screenId])

    const v = await handleStitchAction(KEY, { action: 'generateVariants', projectId: b.projectId, selectedScreenIds: [b.screenId], prompt: 'try', variantCount: 9, creativeRange: 'REIMAGINE', aspects: ['LAYOUT', 'BOGUS'] }, { fetchImpl: fake.fetchImpl })
    const call = fake.calls.find((c) => c.tool === 'generate_variants')!
    expect(call.args.variantOptions).toEqual({ variantCount: 5, creativeRange: 'REIMAGINE', aspects: ['LAYOUT'] })
    expect((v.body.bundles as unknown[]).length).toBe(5)
  })
})

describe('Stitch backend: guarded writes', () => {
  async function setup() {
    const fake = createFakeStitch()
    const gen = await handleStitchAction(KEY, { action: 'generate', prompt: 'base' }, { fetchImpl: fake.fetchImpl })
    const b = (gen.body.bundles as { projectId: string; screenId: string; htmlHash: string }[])[0]
    return { fake, b }
  }

  it('refuses to overwrite a screen without explicit confirmation', async () => {
    const { fake, b } = await setup()
    const r = await handleStitchAction(KEY, { action: 'updateScreen', projectId: b.projectId, screenId: b.screenId, html: '<p>new</p>', expectedRemoteHash: b.htmlHash }, { fetchImpl: fake.fetchImpl })
    expect(r.status).toBe(428)
    expect(fake.calls.some((c) => c.tool === 'update_screen')).toBe(false)
  })

  it('detects a conflict when the remote screen changed after import', async () => {
    const { fake, b } = await setup()
    fake.projects.get(b.projectId)!.screens[0].html = '<p>changed on Stitch</p>'
    const r = await handleStitchAction(KEY, { action: 'updateScreen', projectId: b.projectId, screenId: b.screenId, html: '<p>mine</p>', expectedRemoteHash: b.htmlHash, confirmOverwrite: true }, { fetchImpl: fake.fetchImpl })
    expect(r.status).toBe(409)
    expect(r.body.remoteHtml).toBe('<p>changed on Stitch</p>')
    expect(fake.calls.some((c) => c.tool === 'update_screen')).toBe(false)
    const forced = await handleStitchAction(KEY, { action: 'updateScreen', projectId: b.projectId, screenId: b.screenId, html: '<p>mine</p>', expectedRemoteHash: b.htmlHash, confirmOverwrite: true, force: true }, { fetchImpl: fake.fetchImpl })
    expect(forced.body.updated).toBe(true)
    expect(forced.body.previousHtml).toBe('<p>changed on Stitch</p>')
  })

  it('overwrites when the hash matches, sending base64 HTML and keeping the previous version', async () => {
    const { fake, b } = await setup()
    const r = await handleStitchAction(KEY, { action: 'updateScreen', projectId: b.projectId, screenId: b.screenId, html: '<p>café</p>', expectedRemoteHash: b.htmlHash, confirmOverwrite: true }, { fetchImpl: fake.fetchImpl })
    expect(r.status).toBe(200)
    const call = fake.calls.find((c) => c.tool === 'update_screen')!
    expect(Buffer.from(String(call.args.htmlCodeBase64), 'base64').toString('utf8')).toBe('<p>café</p>')
    expect(call.args.updateMask).toEqual(['html_code'])
    expect(String(r.body.previousHtml)).toContain('Tonkotsu Lane')
  })

  it('requires a typed confirmation before deleting a project', async () => {
    const { fake, b } = await setup()
    const no = await handleStitchAction(KEY, { action: 'deleteProject', projectId: b.projectId, confirm: 'yes' }, { fetchImpl: fake.fetchImpl })
    expect(no.status).toBe(428)
    const yes = await handleStitchAction(KEY, { action: 'deleteProject', projectId: b.projectId, confirm: `DELETE ${b.projectId}` }, { fetchImpl: fake.fetchImpl })
    expect(yes.body.deleted).toBe(true)
  })
})

describe('Stitch backend: design systems and projects', () => {
  it('creates, updates and applies a design system in the documented order', async () => {
    const fake = createFakeStitch()
    const gen = await handleStitchAction(KEY, { action: 'generate', prompt: 'base' }, { fetchImpl: fake.fetchImpl })
    const pid = gen.body.projectId as string
    const proj = await handleStitchAction(KEY, { action: 'getProject', projectId: pid }, { fetchImpl: fake.fetchImpl })
    const instances = (proj.body.project as { screenInstances: unknown[] }).screenInstances
    const r = await handleStitchAction(KEY, { action: 'saveDesignSystem', projectId: pid, designSystem: { displayName: 'Mine', theme: { colorMode: 'LIGHT', customColor: '#c2410c', headlineFont: 'WORK_SANS', bodyFont: 'WORK_SANS', roundness: 'ROUND_EIGHT' } }, apply: true, screenInstances: instances }, { fetchImpl: fake.fetchImpl })
    expect(r.body.assetName).toBe('assets/1000')
    expect(r.body.applied).toBe(1)
    const order = fake.calls.map((c) => c.tool).filter((t) => t.includes('design_system'))
    expect(order).toEqual(['create_design_system', 'update_design_system', 'apply_design_system'])
    const list = await handleStitchAction(KEY, { action: 'listDesignSystems', projectId: pid }, { fetchImpl: fake.fetchImpl })
    expect((list.body.designSystems as unknown[]).length).toBe(1)
  })

  it('uploads DESIGN.md as base64 and then creates a design system from it', async () => {
    const fake = createFakeStitch()
    const gen = await handleStitchAction(KEY, { action: 'generate', prompt: 'base' }, { fetchImpl: fake.fetchImpl })
    const r = await handleStitchAction(KEY, { action: 'uploadDesignMd', projectId: gen.body.projectId, designMd: '# Rules\n- warm' }, { fetchImpl: fake.fetchImpl })
    expect(r.body).toMatchObject({ uploaded: true, designSystemCreated: true })
    const up = fake.calls.find((c) => c.tool === 'upload_design_md')!
    expect(Buffer.from(String(up.args.designMdBase64), 'base64').toString()).toBe('# Rules\n- warm')
  })

  it('lists, renames and imports screens', async () => {
    const fake = createFakeStitch()
    const gen = await handleStitchAction(KEY, { action: 'generate', prompt: 'base' }, { fetchImpl: fake.fetchImpl })
    const pid = gen.body.projectId as string
    const list = await handleStitchAction(KEY, { action: 'listProjects', filter: 'view=owned' }, { fetchImpl: fake.fetchImpl })
    expect((list.body.projects as unknown[]).length).toBe(1)
    const ren = await handleStitchAction(KEY, { action: 'updateProject', projectId: pid, title: 'Renamed' }, { fetchImpl: fake.fetchImpl })
    expect(ren.status).toBe(200)
    expect(fake.calls.find((c) => c.tool === 'update_project')!.args.updateMask).toEqual(['title'])
    const screens = await handleStitchAction(KEY, { action: 'listScreens', projectId: pid }, { fetchImpl: fake.fetchImpl })
    const sid = (screens.body.screens as { name: string }[])[0].name.split('/').pop()
    const dl = await handleStitchAction(KEY, { action: 'downloadScreen', projectId: pid, screenId: sid, includeScreenshot: false }, { fetchImpl: fake.fetchImpl })
    expect((dl.body.bundle as { html: string; screenshotDataUrl?: string }).screenshotDataUrl).toBeUndefined()
  })

  it('rejects unknown actions and bad input', async () => {
    expect((await handleStitchAction(KEY, { action: 'eval' })).status).toBe(400)
    expect((await handleStitchAction(KEY, { action: 'generate', prompt: '   ' })).status).toBe(400)
    expect((await handleStitchAction(KEY, { action: 'uploadScreen', projectId: '1', mimeType: 'application/pdf', dataBase64: 'AA==' })).status).toBe(400)
  })
})

describe('MCP response parsing', () => {
  it('picks the JSON-RPC message with the matching id out of an SSE stream', () => {
    const raw = 'event: message\ndata: {"jsonrpc":"2.0","method":"notifications/progress"}\n\nevent: message\ndata: {"jsonrpc":"2.0","id":7,"result":{"ok":1}}\n\n'
    expect(parseRpcBody(raw, 'text/event-stream', 7).result).toEqual({ ok: 1 })
  })
})
