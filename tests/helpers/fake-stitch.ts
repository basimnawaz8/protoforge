/**
 * In-memory stand-in for the Stitch MCP server (https://stitch.googleapis.com/mcp),
 * used by unit tests. It speaks the same JSON-RPC shapes as the official tool
 * schemas and the @google/stitch-sdk response types. It is a MOCK: passing
 * tests against it does not prove the live service behaves the same way.
 */
import { readFileSync } from 'node:fs'

export const FIXTURE_HTML = readFileSync(new URL('../fixtures/stitch-ramen.html', import.meta.url), 'utf8')

export interface FakeScreen {
  id: string
  title: string
  html: string
  status?: 'IN_PROGRESS' | 'COMPLETE' | 'FAILED'
  file: number
}

export interface FakeOptions {
  sessionId?: string | null // null = stateless server (initialize not supported)
  sse?: boolean
  /** Make generation "take long": the tool call hangs until aborted, but the screen appears in list_screens. */
  slowGeneration?: boolean
  /** Tool name -> error text returned as an MCP tool error. */
  toolErrors?: Record<string, string>
  httpStatus?: Record<string, number>
  echoKeyInErrors?: boolean
}

export function createFakeStitch(opts: FakeOptions = {}) {
  const calls: { tool: string; args: Record<string, unknown>; headers: Record<string, string> }[] = []
  const rpcMethods: string[] = []
  const projects = new Map<string, { title: string; screens: FakeScreen[]; instances: { id: string; sourceScreen: string }[] }>()
  let fileCounter = 1
  let projectCounter = 4044680601076201931n
  const designSystems: { name: string; displayName: string }[] = []

  const screenObj = (pid: string, s: FakeScreen) => ({
    name: `projects/${pid}/screens/${s.id}`,
    title: s.title,
    deviceType: 'DESKTOP',
    htmlCode: s.status === 'IN_PROGRESS' ? undefined : { name: `projects/${pid}/files/html-${s.file}` },
    screenshot: { name: `projects/${pid}/files/png-${s.file}` },
    screenMetadata: { status: s.status ?? 'COMPLETE' },
  })

  const addScreen = (pid: string, title: string, html = FIXTURE_HTML, status: FakeScreen['status'] = 'COMPLETE') => {
    const p = projects.get(pid)!
    const s: FakeScreen = { id: `scr${p.screens.length + 1}${Math.random().toString(16).slice(2, 8)}`, title, html, status, file: fileCounter++ }
    p.screens.push(s)
    p.instances.push({ id: `inst-${s.id}`, sourceScreen: `projects/${pid}/screens/${s.id}` })
    return s
  }

  function toolResult(id: number, data: unknown) {
    return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(data) }], structuredContent: data } }
  }

  function findFile(name: string) {
    const m = /^projects\/([^/]+)\/files\/(html|png)-(\d+)$/.exec(name)
    if (!m) return null
    const p = projects.get(m[1])
    const s = p?.screens.find((x) => x.file === Number(m[3]))
    return s ? { kind: m[2], screen: s } : null
  }

  async function handleTool(tool: string, args: Record<string, unknown>, signal?: AbortSignal | null): Promise<unknown> {
    switch (tool) {
      case 'create_project': {
        const pid = String(projectCounter++)
        projects.set(pid, { title: String(args.title ?? ''), screens: [], instances: [] })
        return { name: `projects/${pid}`, title: args.title }
      }
      case 'list_projects':
        return { projects: [...projects.entries()].map(([pid, p]) => ({ name: `projects/${pid}`, title: p.title })) }
      case 'get_project': {
        const pid = String(args.name).replace('projects/', '')
        const p = projects.get(pid)
        if (!p) throw new Error('Project not found (404)')
        return { name: `projects/${pid}`, title: p.title, designTheme: { colorMode: 'LIGHT', customColor: '#c2410c' }, screenInstances: p.instances }
      }
      case 'update_project':
        return { name: args.name, title: args.title }
      case 'delete_project':
        projects.delete(String(args.name).replace('projects/', ''))
        return {}
      case 'list_screens': {
        const p = projects.get(String(args.projectId))
        return { screens: (p?.screens ?? []).map((s) => screenObj(String(args.projectId), s)) }
      }
      case 'get_screen': {
        const m = /^projects\/([^/]+)\/screens\/(.+)$/.exec(String(args.name))
        const p = m && projects.get(m[1])
        const s = p?.screens.find((x) => x.id === m![2])
        if (!s) throw new Error('Screen not found (404)')
        return screenObj(m![1], s)
      }
      case 'download_file': {
        const f = findFile(String(args.name))
        if (!f) throw new Error('File not found')
        return f.kind === 'html' ? { html: f.screen.html } : { image: 'iVBORw0KGgo=', image_metadata: { mime_type: 'image/png', width: 1, height: 1 } }
      }
      case 'generate_screen_from_text': {
        const pid = String(args.projectId)
        if (opts.slowGeneration) {
          addScreen(pid, 'Slow screen')
          await new Promise((_, reject) => signal?.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' }))))
        }
        const s = addScreen(pid, String(args.prompt).slice(0, 20))
        return { projectId: pid, outputComponents: [{ text: 'Here is your screen.' }, { design: { screens: [screenObj(pid, s)] } }, { suggestion: 'Add a menu page' }, { designSystem: { name: 'assets/15996705518239280238' } }] }
      }
      case 'edit_screens': {
        const pid = String(args.projectId)
        const s = addScreen(pid, 'Edited', FIXTURE_HTML.replace('Tonkotsu Lane', 'Tonkotsu Lane Edited'))
        return { outputComponents: [{ design: { screens: [screenObj(pid, s)] } }] }
      }
      case 'generate_variants': {
        const pid = String(args.projectId)
        const n = Number((args.variantOptions as { variantCount?: number }).variantCount ?? 3)
        const screens = Array.from({ length: n }, (_, i) => screenObj(pid, addScreen(pid, `Variant ${i + 1}`)))
        return { outputComponents: [{ design: { screens } }] }
      }
      case 'update_screen': {
        const m = /^projects\/([^/]+)\/screens\/(.+)$/.exec(String(args.name))
        const s = projects.get(m![1])!.screens.find((x) => x.id === m![2])!
        s.html = Buffer.from(String(args.htmlCodeBase64), 'base64').toString('utf8')
        s.file = fileCounter++
        return screenObj(m![1], s)
      }
      case 'list_design_systems':
        return { designSystems: designSystems.map((d) => ({ name: d.name, designSystem: { displayName: d.displayName, theme: { customColor: '#123456' } } })) }
      case 'create_design_system': {
        const name = `assets/${1000 + designSystems.length}`
        designSystems.push({ name, displayName: String((args.designSystem as { displayName?: string }).displayName) })
        return { name }
      }
      case 'update_design_system':
        return { name: args.name, designSystem: args.designSystem }
      case 'apply_design_system':
        return { outputComponents: [{ text: 'Applied.' }] }
      case 'upload_design_md':
        return {}
      case 'create_design_system_from_design_md':
        return {}
      default:
        throw new Error(`Unknown tool ${tool}`)
    }
  }

  const fetchImpl: typeof fetch = async (input, init) => {
    const url = String(input)
    const headers = Object.fromEntries(Object.entries((init?.headers ?? {}) as Record<string, string>).map(([k, v]) => [k.toLowerCase(), v]))
    if (url.includes('/v1/projects/')) {
      return new Response(JSON.stringify({ results: [{ screen: { name: 'projects/x/screens/uploaded', screenType: 'IMAGE' } }] }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    const body = JSON.parse(String(init?.body ?? '{}'))
    rpcMethods.push(body.method)
    if (body.method === 'initialize') {
      if (opts.sessionId === null) return new Response('{"error":"Method not found"}', { status: 400, headers: { 'content-type': 'application/json' } })
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'stitch' } } }), {
        status: 200,
        headers: { 'content-type': 'application/json', 'mcp-session-id': opts.sessionId ?? 'sess-1' },
      })
    }
    if (body.method === 'notifications/initialized') return new Response(null, { status: 202 })
    const tool = body.params?.name as string
    const args = (body.params?.arguments ?? {}) as Record<string, unknown>
    calls.push({ tool, args, headers })
    if (opts.httpStatus?.[tool]) return new Response(JSON.stringify({ error: { message: `HTTP failure for ${tool}` } }), { status: opts.httpStatus[tool], headers: { 'content-type': 'application/json' } })
    if (opts.toolErrors?.[tool]) {
      const text = opts.echoKeyInErrors ? `${opts.toolErrors[tool]} (key ${headers['x-goog-api-key']})` : opts.toolErrors[tool]
      return new Response(JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { isError: true, content: [{ type: 'text', text }] } }), { status: 200, headers: { 'content-type': 'application/json' } })
    }
    let payload: unknown
    try {
      payload = toolResult(body.id, await handleTool(tool, args, init?.signal))
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') throw err
      payload = { jsonrpc: '2.0', id: body.id, result: { isError: true, content: [{ type: 'text', text: err instanceof Error ? err.message : String(err) }] } }
    }
    if (opts.sse) {
      const frames = `event: message\ndata: {"jsonrpc":"2.0","method":"notifications/progress","params":{}}\n\nevent: message\ndata: ${JSON.stringify(payload)}\n\n`
      return new Response(frames, { status: 200, headers: { 'content-type': 'text/event-stream' } })
    }
    return new Response(JSON.stringify(payload), { status: 200, headers: { 'content-type': 'application/json' } })
  }

  return { fetchImpl, calls, rpcMethods, projects, addScreen }
}
