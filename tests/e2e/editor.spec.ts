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
  await page.getByRole('button', { name: 'Generate design' }).click()
  await expect(page).toHaveURL(/\/editor/)
}

const canvas = (page: Page) => page.getByRole('region', { name: /Site preview/ })

test('prompt to prototype: renders the generated app with a sidebar beside the content', async ({ page }) => {
  await mockApi(page)
  await generate(page, 'A project management app with a kanban board')

  await expect(page.getByText(/Generated live by Gemini \(mock-model\)/)).toBeVisible({ timeout: 20_000 })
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
  // The fixture asks for Inter, which the design rules replace with Instrument Sans
  expect(bodyFont).toContain('Instrument Sans')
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

test('composition: select an element, edit it in the inspector, undo, and see phone layout', async ({ page }) => {
  // Hand-written fixture in the composition schema (not AI output)
  await mockApi(page, { generate: fixture('composition-handwritten') })
  await generate(page, 'An omakase counter in Kyoto')
  const region = canvas(page)
  const title = region.getByText('Eight seats facing the Kamo river')
  await expect(title).toBeVisible({ timeout: 20_000 })

  // Element-level selection opens the element inspector
  await title.click()
  await expect(page.getByRole('tree', { name: 'Elements in this section' })).toBeVisible()
  const text = page.getByLabel('Text', { exact: true })
  await expect(text).toHaveValue('Eight seats facing the Kamo river')
  await text.fill('Six seats, one counter')
  await expect(region.getByText('Six seats, one counter')).toBeVisible()

  // Typography control changes the rendered element
  await page.getByLabel('Font size').fill('30')
  await expect.poll(() => region.getByText('Six seats, one counter').evaluate((el) => getComputedStyle(el).fontSize)).toBe('30px')

  // One undo step reverts the size, another the text (typing is coalesced)
  await page.getByRole('button', { name: 'Undo' }).click()
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(region.getByText('Eight seats facing the Kamo river')).toBeVisible()

  // Grid sections collapse to one column at phone width
  const img = region.getByRole('img', { name: /Chef slicing/ })
  const desktopTitle = await region.getByText('Eight seats facing the Kamo river').boundingBox()
  const desktopImg = await img.boundingBox()
  expect(desktopImg!.x).toBeGreaterThan(desktopTitle!.x + 100)
  await page.getByLabel('Mobile', { exact: true }).click()
  await expect.poll(async () => {
    const t = await region.getByText('Eight seats facing the Kamo river').boundingBox()
    const i = await img.boundingBox()
    return i && t ? i.y > t.y : false
  }).toBe(true)
})

test('composition: inline double-click editing and node delete with the keyboard', async ({ page }) => {
  await mockApi(page, { generate: fixture('composition-handwritten') })
  await generate(page, 'An omakase counter in Kyoto')
  const region = canvas(page)
  const lead = region.getByText(/Two sittings a night/)
  await expect(lead).toBeVisible({ timeout: 20_000 })
  await lead.dblclick()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Dinner at 18:00 only')
  await page.keyboard.press('Escape')
  await expect(region.getByText('Dinner at 18:00 only')).toBeVisible()

  await region.getByText('Shirako with ponzu').click()
  await page.keyboard.press('Delete')
  await expect(region.getByText('Shirako with ponzu')).toHaveCount(0)
})


test('theme library: palette, type scale with one undo step, save and re-apply a theme', async ({ page }) => {
  await mockApi(page, { generate: fixture('composition-handwritten') })
  await generate(page, 'An omakase counter in Kyoto')
  const region = canvas(page)
  const title = region.getByText('Eight seats facing the Kamo river')
  await expect(title).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Design', exact: true }).click()

  // Save the starting theme
  await page.getByText('Saved themes', { exact: true }).click()
  await page.getByLabel('Name for the current theme').fill('Kyoto start')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  await expect(page.getByLabel('Saved themes').getByLabel('Theme name')).toHaveValue('Kyoto start')
  const bgBefore = await region.evaluate((el) => getComputedStyle(el).getPropertyValue('--color-bg-0').trim())

  // Apply a dark palette from the library
  await page.getByText(/Palette library/).click()
  await page.getByLabel('Light or dark palettes').selectOption('dark')
  await page.getByLabel('Search palettes').fill('teal')
  await page.getByRole('list', { name: 'Palettes' }).getByRole('listitem').first().click()
  await expect(page.getByText(/Applied palette: teal/)).toBeVisible()
  await expect.poll(() => region.evaluate((el) => getComputedStyle(el).getPropertyValue('--color-bg-0').trim())).not.toBe(bgBefore)

  // Type scale slider changes heading size; dragging is coalesced into one undo step
  const sizeBefore = await title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))
  const slider = page.getByRole('slider', { name: 'Type scale ratio' })
  await slider.focus()
  for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowRight')
  await expect.poll(() => title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThan(sizeBefore)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize))).toBe(sizeBefore)

  // Re-applying the saved theme restores the original colours
  await page.getByLabel('Saved themes').getByRole('button', { name: 'Apply' }).click()
  const bgAfter = await region.evaluate((el) => getComputedStyle(el).getPropertyValue('--color-bg-0').trim())
  expect(bgAfter).toBe(bgBefore)
})
