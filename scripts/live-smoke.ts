// LIVE test: calls the real Gemini API. Usage: GEMINI_API_KEY=... npx vite-node scripts/live-smoke.ts "prompt"
import { generateSiteConfig } from '../src/lib/ai-design-engine'
const prompt = process.argv[2] || 'A fintech analytics dashboard for a small business owner tracking cash flow'
const t = Date.now()
const out = await generateSiteConfig(prompt)
console.log(JSON.stringify({ source: out.source, model: out.model, fallback: out.fallbackReason, ms: Date.now() - t, name: out.config.name, blocks: out.config.blocks.map((b: any) => b.type + ':' + b.variant), theme: out.config.theme }, null, 1))
