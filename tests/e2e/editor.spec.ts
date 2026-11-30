import { test, expect, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// MOCKED end-to-end tests: /api/generate and /api/refine-block are answered
// from fixtures (real Gemini output saved during the live benchmark). These
// check the app's own behaviour, not AI quality. All other external requests
// (images, fonts) are blocked so results do not depend on the network.
test.skip(!!process.env.LIVE_BASE_URL, 'mocked suite runs against the local build only')

const fixture = (name: string) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`./fixtures/${name}.json`, import.meta.url)), 'utf8'))

async function mockApi(page: Page, opts: { generate?: unknown; generateStatus?: number; refine?: unknown } = {}) {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort())
  await page.route('**/api/generate', (r) =>
    r.fulfill({
      status: opts.generateStatus ?? 200,
      contentType: 'application/json',
      headers: { 'x-gemini-model': 'mock-model' },
      body: JSON.stringify(opts.generate ?? fixture('kanban-app')),
    }),
  )
  await page.route('**/api/refine-block', (r) =>
    r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(opts.refine ?? {}) }),
  )
}

async function generate(page: Page, prompt: string) {
  await page.goto('/')
  await page.getByLabel('Describe the app or website you want to prototype').fill(prompt)
  await page.getByRole('button', { name: 'Forge Prototype' }).click()
  await expect(page).toHaveURL(/\/editor/)
}

const canvas = (page: Page) => page.getByRole('region', { name: /Site preview/ })

test('prompt to prototype: renders the generated app with a sidebar beside the content', async ({ page }) => {
  await mockApi(page)
  await generate(page, 'A project management app with a kanban board')

  await expect(page.getByText('Prototype generated live by Gemini (mock-model).')).toBeVisible({ timeout: 20_000 })
  const region = canvas(page)
  await expect(region).toHaveAttribute('aria-label', /4 blocks/)

  // App shell: the navigation rail sits to the left of the first content block
  const rail = region.locator('nav').first()
  await expect(rail).toBeVisible()
  const railBox = await rail.boundingBox()
  const contentBox = await region.locator('.\\@container').first().boundingBox()
  expect(railBox && contentBox && railBox.x + railBox.width <= contentBox.x + 1).toBeTruthy()
})

test('when Gemini fails, the editor says the offline synthesizer was used and why', async ({ page }) => {
  await mockApi(page, { generate: { error: 'Gemini (gemini-3.8-flash) returned 503: busy' }, generateStatus: 502 })
  await generate(page, 'A fintech analytics dashboard')

  await expect(page.getByText(/Gemini was not used/)).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/returned 503: busy/)).toBeVisible()
  await expect(canvas(page)).toBeVisible()
})

test('edit a headline in the properties panel, then undo it', async ({ page }) => {
  await mockApi(page, { generate: fixture('vinyl-landing') })
  await generate(page, 'A landing page for a vinyl record shop')
  const region = canvas(page)
  const original = 'Analog Soul in a Digital World'
  await expect(region.getByText(original)).toBeVisible({ timeout: 20_000 })

  await region.getByText(original).click()
  const headline = page.getByLabel('Headline', { exact: true })
  await expect(headline).toHaveValue(original)
  await headline.fill('Spin Something New Tonight')
  await expect(region.getByText('Spin Something New Tonight')).toBeVisible()

  await region.click({ position: { x: 2, y: 2 } })
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(region.getByText(original)).toBeVisible()
})

test('mobile preview renders at phone width', async ({ page }) => {
  await mockApi(page)
  await generate(page, 'A project management app')
  await expect(canvas(page)).toHaveAttribute('aria-label', /4 blocks/, { timeout: 20_000 })

  await page.getByLabel('Mobile', { exact: true }).click()
  await expect(canvas(page)).toHaveAttribute('aria-label', /mobile viewport/)
  const box = await canvas(page).boundingBox()
  expect(box?.width).toBeGreaterThan(340)
  expect(box?.width).toBeLessThan(400)
})

test('export dialog offers React, HTML and JSON', async ({ page }) => {
  await mockApi(page)
  await generate(page, 'A project management app')
  await expect(canvas(page)).toHaveAttribute('aria-label', /4 blocks/, { timeout: 20_000 })

  await page.getByRole('button', { name: 'Export' }).first().click()
  await expect(page.getByText('Export Prototype')).toBeVisible()
  for (const label of [/React/i, /HTML/i, /JSON/i]) {
    await expect(page.getByRole('button', { name: label }).first()).toBeVisible()
  }
})

test('AI edit of a selected block applies the server response', async ({ page }) => {
  await mockApi(page, {
    generate: fixture('vinyl-landing'),
    refine: { updatedProps: { headline: 'Late-Night Listening Sessions' }, explanation: 'Rewrote the headline.' },
  })
  await generate(page, 'A landing page for a vinyl record shop')
  const region = canvas(page)
  await region.getByText('Analog Soul in a Digital World').click()

  await page.getByRole('button', { name: 'AI', exact: true }).click()
  const ask = page.getByLabel('Ask AI to change the design')
  await ask.fill('make the headline about late-night listening sessions')
  await ask.press('Enter')
  await expect(region.getByText('Late-Night Listening Sessions')).toBeVisible({ timeout: 20_000 })
})

test('canvas uses the theme fonts: display font for headings, body font for text', async ({ page }) => {
  await mockApi(page, { generate: fixture('vinyl-landing') })
  await generate(page, 'A landing page for a vinyl record shop')
  const region = canvas(page)
  const heading = region.getByText('Analog Soul in a Digital World')
  await expect(heading).toBeVisible({ timeout: 20_000 })

  const headingFont = await heading.evaluate((el) => getComputedStyle(el).fontFamily)
  const bodyFont = await region.locator('p').first().evaluate((el) => getComputedStyle(el).fontFamily)
  expect(headingFont).toContain('Bricolage Grotesque')
  expect(bodyFont).toContain('Inter')
})

test('images that fail to load are replaced with a placeholder, not a broken icon', async ({ page }) => {
  // mockApi blocks every external host, so all photo URLs in the fixture fail
  await mockApi(page, { generate: fixture('vinyl-landing') })
  await generate(page, 'A landing page for a vinyl record shop')
  const images = canvas(page).locator('img')
  await expect(images.first()).toBeAttached({ timeout: 20_000 })
  await expect
    .poll(() => images.evaluateAll((imgs) => (imgs as HTMLImageElement[]).filter((i) => !(i.complete && i.naturalWidth > 0)).length))
    .toBe(0)
  await expect(images.first()).toHaveAttribute('data-fallback-applied', 'true')
})
