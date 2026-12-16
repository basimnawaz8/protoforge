import { defineConfig } from 'vitest/config'
import { loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

function readJsonBody(req: NodeJS.ReadableStream): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)))
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8').trim()
      if (!raw) return resolve({})
      try {
        resolve(JSON.parse(raw) as Record<string, unknown>)
      } catch (err) {
        reject(err)
      }
    })
    req.on('error', reject)
  })
}

function localBackendApiPlugin(): Plugin {
  return {
    name: 'protoforge-local-api',
    configureServer(server) {
      const env = { ...process.env, ...loadEnv(server.config.mode, process.cwd(), '') }

      // Local stand-in for api/stitch.ts. STITCH_API_KEY comes from .env.local
      // (loadEnv with an empty prefix reads non-VITE_ variables server-side only;
      // they are never added to the client bundle).
      server.middlewares.use('/api/stitch', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        const controller = new AbortController()
        res.on('close', () => {
          if (!res.writableEnded) controller.abort()
        })
        // Stitch generations can take a few minutes; the SDK's own timeout is 300 s.
        const deadlineMs = 290_000
        const timer = setTimeout(() => controller.abort(), deadlineMs)
        try {
          const body = await readJsonBody(req)
          const mod = await server.ssrLoadModule('/src/lib/stitch-server.ts')
          const result = await mod.handleStitchAction(env.STITCH_API_KEY, body, { signal: controller.signal, deadlineMs })
          res.statusCode = result.status
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify(result.body))
        } catch (err) {
          res.statusCode = 500
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Stitch local proxy failed' }))
        } finally {
          clearTimeout(timer)
        }
      })

      server.middlewares.use('/api/generate', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          const body = await readJsonBody(req)
          const [providersMod, promptMod] = await Promise.all([
            server.ssrLoadModule('/src/lib/ai-providers.ts'),
            server.ssrLoadModule('/src/lib/generation-prompt.ts'),
          ])
          const providers = providersMod.resolveProvidersFromEnv(env)
          if (providers.length === 0) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'No backend AI provider key configured in .env.local' }))
            return
          }
          const prompt = typeof body.prompt === 'string' ? body.prompt : ''
          if (!prompt.trim()) {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'prompt is required' }))
            return
          }
          const image = promptMod.parseReferenceImage(body.image)
          const { text: userText, pick } = promptMod.buildGenerationUserText({
            prompt,
            direction: typeof body.direction === 'string' ? body.direction.slice(0, 40) : undefined,
            seed: typeof body.seed === 'number' && Number.isFinite(body.seed) ? body.seed : undefined,
            withImage: !!image,
          })
          const result = await providersMod.runProviderChain(providers, {
            system: promptMod.GENERATION_PROMPT,
            user: userText,
            temperature: image ? 0.4 : 0.9,
            maxOutputTokens: 20000,
            deadlineMs: 60_000,
            images: image ? [image] : undefined,
          })
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(
            JSON.stringify({
              ...(JSON.parse(result.text) as object),
              _provider: result.provider,
              _model: result.model,
              _direction: { id: pick.direction.id, name: pick.direction.name, source: pick.source, moves: pick.moves },
            }),
          )
        } catch (err) {
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Generation failed' }))
        }
      })

      server.middlewares.use('/api/refine-block', async (req, res, next) => {
        if (req.method !== 'POST') return next()
        try {
          const body = await readJsonBody(req)
          const [providersMod, refineMod] = await Promise.all([
            server.ssrLoadModule('/src/lib/ai-providers.ts'),
            server.ssrLoadModule('/src/lib/block-refine-prompt.ts'),
          ])
          const providers = providersMod.resolveProvidersFromEnv(env)
          if (providers.length === 0) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ error: 'No backend AI provider key configured in .env.local' }))
            return
          }
          const userText = refineMod.buildRefinePrompt(body)
          const result = await providersMod.runProviderChain(providers, {
            user: userText,
            temperature: 0.7,
            maxOutputTokens: 12000,
            deadlineMs: 45_000,
          })
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ...(JSON.parse(result.text) as object), _provider: result.provider, _model: result.model }))
        } catch (err) {
          res.statusCode = 502
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'AI edit failed' }))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localBackendApiPlugin()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
