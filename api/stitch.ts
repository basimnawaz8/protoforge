import type { VercelRequest, VercelResponse } from '@vercel/node'
import { handleStitchAction } from '../src/lib/stitch-server'

// vercel.json gives this function 60 s. Long Stitch calls are reported as
// pending before that and the browser polls for the result.
const DEADLINE_MS = 58_000

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' })
  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : {}
  const controller = new AbortController()
  const kill = setTimeout(() => controller.abort(), DEADLINE_MS)
  try {
    const result = await handleStitchAction(process.env.STITCH_API_KEY, body, { signal: controller.signal, deadlineMs: DEADLINE_MS })
    return res.status(result.status).json(result.body)
  } finally {
    clearTimeout(kill)
  }
}
