import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { handleStitchAction } from '@/lib/stitch-server'
import { importStitchHtml } from '@/lib/stitch/import'

/**
 * LIVE tests against the real Google Stitch service. Skipped unless
 * LIVE_STITCH=1 and STITCH_API_KEY is set (in the environment or .env.local).
 * They create a real project and spend Stitch quota.
 *   $env:LIVE_STITCH='1'; npx vitest run tests/stitch-live.test.ts
 */
function key(): string | undefined {
  if (process.env.STITCH_API_KEY) return process.env.STITCH_API_KEY
  const f = new URL('../.env.local', import.meta.url)
  if (!existsSync(f)) return undefined
  const m = /^STITCH_API_KEY=(.+)$/m.exec(readFileSync(f, 'utf8'))
  return m?.[1].trim()
}
const KEY = key()
const live = process.env.LIVE_STITCH === '1' && !!KEY

describe.skipIf(!live)('Stitch LIVE', () => {
  it('lists projects', async () => {
    const r = await handleStitchAction(KEY, { action: 'listProjects' })
    console.log('listProjects', r.status, r.status === 200 ? `${(r.body.projects as unknown[]).length} projects` : r.body)
    expect(r.status).toBe(200)
  }, 60_000)

  it.skipIf(process.env.LIVE_STITCH_GENERATE !== '1')('generates a screen and converts it', async () => {
    const started = Date.now()
    let r = await handleStitchAction(KEY, { action: 'generate', prompt: 'A one-page website for a small neighbourhood bakery: hero with photo, opening hours, three signature breads with prices, and a contact form', projectTitle: 'ProtoForge live test', deviceType: 'DESKTOP' }, { deadlineMs: 290_000 })
    console.log('generate', r.status, Math.round((Date.now() - started) / 1000), 's', r.status !== 200 ? r.body : { pending: r.body.pending, bundles: (r.body.bundles as unknown[])?.length, extras: r.body.extras })
    expect(r.status).toBe(200)
    for (let i = 0; i < 12 && r.body.pending; i++) {
      await new Promise((res) => setTimeout(res, 20_000))
      const p = await handleStitchAction(KEY, { action: 'pollScreens', projectId: r.body.projectId, knownScreens: r.body.knownScreens, expected: 1 })
      console.log('poll', i + 1, p.status, p.body.pending)
      if (p.status === 200 && !p.body.pending) r = { status: 200, body: { ...r.body, ...p.body, pending: false } }
    }
    const bundles = r.body.bundles as { html: string; projectId: string; screenId: string; screenshotDataUrl?: string }[]
    expect(bundles.length).toBeGreaterThan(0)
    const b = bundles[0]
    const out = new URL('../test-results/stitch-live-screen.html', import.meta.url)
    const { mkdirSync, writeFileSync } = await import('node:fs')
    mkdirSync(new URL('../test-results/', import.meta.url), { recursive: true })
    writeFileSync(out, b.html)
    const imp = importStitchHtml(b.html)
    console.log('import', { project: b.projectId, screen: b.screenId, sections: imp.blocks.length, editable: imp.report.editableNodes, fallback: imp.report.fallbackNodes, unsupported: imp.report.unsupported.map((u) => u.tag), unmappedTotal: imp.report.unmappedClassTotal, topUnmapped: imp.report.unmappedClasses.slice(0, 15), notes: imp.report.notes, placeholderIcons: imp.report.placeholderIcons })
    expect(imp.blocks.length).toBeGreaterThan(0)
  }, 600_000)
})
