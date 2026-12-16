import type { Config } from '@netlify/functions'
import { handleStitchAction } from '../../src/lib/stitch-server'

// Netlify ends synchronous functions at about 30 s. Long Stitch calls are
// reported as pending before that and the browser polls for the result.
const DEADLINE_MS = 28_000

export default async (req: Request) => {
  if (req.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405 })
  let body: Record<string, unknown> = {}
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }
  const controller = new AbortController()
  const kill = setTimeout(() => controller.abort(), DEADLINE_MS)
  try {
    const result = await handleStitchAction(Netlify.env.get('STITCH_API_KEY'), body, { signal: controller.signal, deadlineMs: DEADLINE_MS })
    return Response.json(result.body, { status: result.status })
  } finally {
    clearTimeout(kill)
  }
}

export const config: Config = {
  path: '/api/stitch',
  method: 'POST',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 30 },
}
