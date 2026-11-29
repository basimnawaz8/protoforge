// LIVE benchmark: calls the real Gemini API for 10 prompts, saves the raw
// layout JSON, the exported HTML and a summary. Not a unit test.
// Usage: GEMINI_API_KEY=... npx vite-node scripts/live-benchmark.ts [outDir]
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { generateSiteConfig } from '../src/lib/ai-design-engine'
import { exportSiteToHTML } from '../src/lib/export-html'

export const BENCHMARK_PROMPTS: { id: string; prompt: string }[] = [
  { id: '01-fintech', prompt: 'A fintech analytics dashboard with account balances, transaction tables, charts, navigation, filters and a compact professional design.' },
  { id: '02-fashion', prompt: 'A premium fashion ecommerce website with editorial photography, asymmetrical layouts, serif typography and a warm luxury aesthetic.' },
  { id: '03-restaurant', prompt: 'A Japanese ramen restaurant website with a reservation workflow, menu, food imagery and an immersive visual style.' },
  { id: '04-kanban', prompt: 'A project management application with a Kanban board, task priorities, team activity and a sidebar.' },
  { id: '05-architecture', prompt: 'A minimalist architecture portfolio with large project imagery, unusual editorial typography and generous whitespace.' },
  { id: '06-travel', prompt: 'A travel booking interface with search, destination cards, filters, travel details and booking information.' },
  { id: '07-education', prompt: 'An online learning dashboard with courses, progress, lessons, learning statistics and navigation.' },
  { id: '08-healthcare', prompt: 'A healthcare appointment interface with appointments, provider cards, patient navigation and a clear accessible design.' },
  { id: '09-fitness', prompt: 'A mobile-first fitness application screen with workout activity, progress, charts and navigation.' },
  { id: '10-saas', prompt: 'A high-conversion SaaS marketing page with hero demo, feature bento grid, metrics, transparent pricing and CTA.' },
  // Held-out prompts: not mentioned anywhere in the generation prompt, used to
  // check that variety is not just the prompt's own examples played back.
  { id: '11-library', prompt: 'A neighbourhood library app where members reserve books, see due dates and join reading clubs.' },
  { id: '12-bikeshare', prompt: 'An admin console for a city bike-share operator monitoring stations, bikes needing repair and daily rides.' },
  { id: '13-vinyl', prompt: 'A landing page for an independent vinyl record shop that also hosts weekend listening sessions.' },
  { id: '14-plantcare', prompt: 'A mobile app screen for a plant-care companion that reminds you to water plants and diagnoses leaf problems.' },
  { id: '15-wedding', prompt: "A wedding planner's client portal with budget, guest list, vendor bookings and a timeline." },
]

const outDir = process.argv[2] || 'benchmark-out'
const only = process.argv[3]
mkdirSync(outDir, { recursive: true })
const summary: unknown[] = []

for (const { id, prompt } of BENCHMARK_PROMPTS) {
  if (only && !id.startsWith(only)) continue
  const t = Date.now()
  try {
    const out = await generateSiteConfig(prompt)
    const ms = Date.now() - t
    writeFileSync(join(outDir, `${id}.json`), JSON.stringify(out.config, null, 2))
    writeFileSync(join(outDir, `${id}.html`), exportSiteToHTML(out.config))
    const row = {
      id, source: out.source, model: out.model, fallbackReason: out.fallbackReason, ms,
      name: out.config.name,
      blocks: out.config.blocks.map((b) => `${b.type}:${b.variant}`),
      accent: out.config.theme?.accent, bg0: out.config.theme?.bg0,
      fonts: [out.config.theme?.fontDisplay, out.config.theme?.fontSans],
      radius: out.config.theme?.radius,
    }
    summary.push(row)
    console.log(JSON.stringify(row))
  } catch (err) {
    summary.push({ id, error: String(err) })
    console.log(id, 'ERROR', String(err))
  }
}
writeFileSync(join(outDir, only ? `summary-${only}.json` : 'summary.json'), JSON.stringify(summary, null, 2))
