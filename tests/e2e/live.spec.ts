import { test, expect, type Page } from '@playwright/test'

// LIVE tests against a deployed site: real Gemini, real images, real fonts.
// Run with:  LIVE_BASE_URL=https://protoforge-hci.netlify.app npx playwright test live
// Each generation uses the deployed site's Gemini quota (rate-limited per IP).
test.skip(!process.env.LIVE_BASE_URL, 'set LIVE_BASE_URL to run live tests')
test.describe.configure({ mode: 'serial' })
test.setTimeout(180_000)

const PROMPTS = [
  'A premium fashion ecommerce website with editorial photography, serif typography and a warm luxury aesthetic.',
  'A Japanese ramen restaurant website with a reservation workflow, menu and food imagery.',
]

async function generate(page: Page, prompt: string) {
  await page.goto('/')
  await page.getByLabel('Describe the app or website you want to prototype').fill(prompt)
  await page.getByRole('button', { name: 'Forge Prototype' }).click()
  await expect(page.getByText(/Prototype generated live by Gemini|Gemini was not used/)).toBeVisible({ timeout: 150_000 })
}

for (const prompt of PROMPTS) {
  test(`live: ${prompt.slice(0, 40)}...`, async ({ page }, info) => {
    await generate(page, prompt)
    await expect(page.getByText(/Prototype generated live by Gemini/), 'generation should come from Gemini, not the offline synthesizer').toBeVisible()

    const region = page.getByRole('region', { name: /Site preview/ })
    await page.keyboard.press('p') // preview mode
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(2000)

    // Images: every <img> on the canvas should have loaded
    const images = await region.locator('img').evaluateAll((imgs) =>
      (imgs as HTMLImageElement[]).map((i) => ({ src: i.currentSrc || i.src, ok: i.complete && i.naturalWidth > 0 })),
    )
    const broken = images.filter((i) => !i.ok)
    await info.attach('images.json', { body: JSON.stringify(images, null, 2), contentType: 'application/json' })

    // Fonts: the theme's display and body fonts should actually be loaded.
    // Faces load lazily once text uses them, so wait for pending loads first.
    await page.evaluate(async () => { await document.fonts.ready })
    const fonts = await region.evaluate((el) => {
      const style = getComputedStyle(el)
      const families = ['--font-display', '--font-sans'].map((v) => style.getPropertyValue(v).split(',')[0].replace(/["']/g, '').trim())
      return families.map((f) => ({ family: f, loaded: document.fonts.check(`16px "${f}"`) && [...document.fonts].some((ff) => ff.family.replace(/["']/g, '') === f && ff.status === 'loaded') }))
    })
    const fontDebug = await page.evaluate((fams) => ({
      links: [...document.querySelectorAll('link[href*="fonts.googleapis"]')].map((l) => (l as HTMLLinkElement).href),
      faces: [...document.fonts].filter((ff) => fams.includes(ff.family.replace(/["']/g, ''))).map((ff) => `${ff.family} ${ff.weight} ${ff.style} ${ff.status}`),
      headings: [...document.querySelectorAll('[aria-label*="Site preview"] h1, [aria-label*="Site preview"] h2')].slice(0, 3).map((h) => getComputedStyle(h).fontFamily),
    }), fonts.map((f) => f.family))
    console.log('FONT DEBUG', JSON.stringify({ fonts, ...fontDebug }))
    await info.attach('fonts.json', { body: JSON.stringify(fonts, null, 2), contentType: 'application/json' })
    await info.attach('screenshot.png', { body: await page.screenshot({ fullPage: true }), contentType: 'image/png' })

    expect(images.length, 'design should include images').toBeGreaterThan(0)
    expect(broken, `broken images: ${broken.map((b) => b.src).join(', ')}`).toEqual([])
    for (const f of fonts) expect(f.loaded, `font not loaded: ${f.family}`).toBe(true)
  })
}
