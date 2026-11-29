// Netlify cuts off a function response after ~30s with no bytes sent, but
// Gemini often needs 20-50s. So we answer immediately with a streamed JSON
// body: a space every few seconds (JSON ignores leading whitespace), then the
// result. Errors are sent in the body as {"error": "..."} because the 200
// status has already gone out.
export function streamJson(work: () => Promise<unknown>): Response {
  const encoder = new TextEncoder()
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      const ping = setInterval(() => controller.enqueue(encoder.encode(' ')), 4000)
      controller.enqueue(encoder.encode(' '))
      try {
        const result = await work()
        controller.enqueue(encoder.encode(JSON.stringify(result)))
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        controller.enqueue(encoder.encode(JSON.stringify({ error: message })))
      } finally {
        clearInterval(ping)
        controller.close()
      }
    },
  })
  return new Response(body, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } })
}
