import { test, expect, type Page, type Locator } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Canvas interaction tests with REAL pointer and keyboard input in Chromium,
// against the local build. Only /api/generate is mocked (hand-written
// fixtures, not AI output); everything after that is the real editor.
test.skip(!!process.env.LIVE_BASE_URL, 'runs against the local build only')

const fixture = (name: string) => readFileSync(fileURLToPath(new URL(`./fixtures/${name}.json`, import.meta.url)), 'utf8')

async function open(page: Page, name: string) {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort())
  await page.route('**/api/generate', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: fixture(name) }))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await page.getByLabel('Describe the app or website you want to prototype').fill('test')
  await page.getByLabel('Design engine').selectOption('gemini')
  await page.getByTestId('generate-button').click()
  await expect(page).toHaveURL(/\/editor/)
}

const canvas = (page: Page) => page.getByRole('region', { name: /Site preview/ })
const node = (page: Page, id: string) => canvas(page).locator(`[data-node-id="${id}"]`)
const box = async (l: Locator) => (await l.boundingBox())!

/** Real mouse drag with intermediate moves, so pointermove handlers run. */
async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, steps = 12) {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)
  await page.mouse.up()
}
const center = (b: { x: number; y: number; width: number; height: number }) => ({ x: b.x + b.width / 2, y: b.y + b.height / 2 })
const childIds = (page: Page, parentId: string) =>
  node(page, parentId).evaluate((el) => Array.from(el.children).map((c) => (c as HTMLElement).dataset.nodeId).filter(Boolean))

test('drag an element to reorder it within its container, then undo', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'intro-title')).toBeVisible({ timeout: 20_000 })
  expect(await childIds(page, 'intro-copy')).toEqual(['intro-eyebrow', 'intro-title', 'intro-lead', 'intro-cta'])

  // Drag the button above the eyebrow
  const cta = await box(node(page, 'intro-cta'))
  const eyebrow = await box(node(page, 'intro-eyebrow'))
  await page.mouse.move(center(cta).x, center(cta).y)
  await page.mouse.down()
  await page.mouse.move(center(cta).x, center(cta).y - 20, { steps: 4 })
  await page.mouse.move(eyebrow.x + 40, eyebrow.y + 3, { steps: 10 })
  await expect(page.getByTestId('drop-indicator')).toBeVisible()
  await page.mouse.up()
  await expect.poll(() => childIds(page, 'intro-copy')).toEqual(['intro-cta', 'intro-eyebrow', 'intro-title', 'intro-lead'])
  await expect(page.getByTestId('drop-indicator')).toHaveCount(0)

  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => childIds(page, 'intro-copy')).toEqual(['intro-eyebrow', 'intro-title', 'intro-lead', 'intro-cta'])
})

test('drag an element into another container and into another section', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'intro-title')).toBeVisible({ timeout: 20_000 })

  // Reparent: the menu title into the menu list (dropped between the two items)
  await node(page, 'menu-list').scrollIntoViewIfNeeded()
  const title = await box(node(page, 'menu-title'))
  const m2 = await box(node(page, 'm2'))
  await drag(page, center(title), { x: m2.x + m2.width / 2, y: m2.y + 2 })
  await expect.poll(() => childIds(page, 'menu-list')).toEqual(['m1', 'menu-title', 'm2'])

  // Across sections: the booking button into the intro copy column
  const go = await box(node(page, 'book-go'))
  await node(page, 'book-go').scrollIntoViewIfNeeded()
  const goNow = await box(node(page, 'book-go'))
  void go
  await page.mouse.move(center(goNow).x, center(goNow).y)
  await page.mouse.down()
  await page.mouse.move(center(goNow).x, center(goNow).y - 30, { steps: 4 })
  await node(page, 'intro-lead').scrollIntoViewIfNeeded().catch(() => {})
  // wheel-scroll while dragging so the target is on screen
  await page.mouse.wheel(0, -3000)
  const lead = await box(node(page, 'intro-lead'))
  await page.mouse.move(lead.x + 30, lead.y + lead.height - 3, { steps: 10 })
  await page.mouse.up()
  await expect.poll(() => childIds(page, 'intro-copy')).toContain('book-go')
  await expect.poll(() => childIds(page, 'book-root')).not.toContain('book-go')

  // One undo restores both sections
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(() => childIds(page, 'book-root')).toContain('book-go')
  await expect.poll(() => childIds(page, 'intro-copy')).not.toContain('book-go')
})

test('an element cannot be dropped inside itself', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'intro-title')).toBeVisible({ timeout: 20_000 })
  const list = await box(node(page, 'menu-list'))
  const inner = await box(node(page, 'm1-n'))
  await page.mouse.move(list.x + 4, list.y + 4)
  await page.mouse.down()
  await page.mouse.move(center(inner).x, center(inner).y, { steps: 10 })
  await page.mouse.up()
  // menu-list is still a direct child of menu-root, and m1 still inside it
  await expect.poll(() => childIds(page, 'menu-root')).toContain('menu-list')
  await expect.poll(() => childIds(page, 'menu-list')).toContain('m1')
})

test('drag an element from the library into a section', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'book-title')).toBeVisible({ timeout: 20_000 })
  await page.getByRole('button', { name: 'Components' }).click()
  const before = await childIds(page, 'book-root')
  await page.getByRole('list', { name: 'Elements' }).getByRole('listitem').filter({ hasText: 'Button' }).dragTo(node(page, 'book-date'))
  await expect.poll(async () => (await childIds(page, 'book-root')).length).toBe(before.length + 1)
  // the new element is selected and visible in the inspector
  await expect(page.getByRole('tree', { name: 'Elements in this section' })).toBeVisible()
})

test('drag a section by its handle to reorder sections', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'book-title')).toBeVisible({ timeout: 20_000 })
  const order = () => page.locator('[data-section-id]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.sectionId))
  expect(await order()).toEqual(['nav', 'intro', 'menu', 'book'])
  await node(page, 'menu-title').hover()
  const grip = page.locator('[data-section-grip="menu"]')
  await expect(grip).toBeVisible()
  const g = await box(grip)
  const intro = await box(page.locator('[data-section-id="intro"]'))
  await drag(page, center(g), { x: intro.x + 200, y: intro.y + 10 })
  await expect.poll(order).toEqual(['nav', 'menu', 'intro', 'book'])
})

test('resize an element with its handle: model, inspector and a single undo step', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'intro-cta')).toBeVisible({ timeout: 20_000 })
  await node(page, 'intro-cta').click()
  const frame = page.getByTestId('selection-frame')
  await expect(frame).toBeVisible()
  const start = await box(node(page, 'intro-cta'))
  const handle = page.locator('[data-handle="e"]')
  const h = await box(handle)
  await drag(page, center(h), { x: center(h).x + 121, y: center(h).y })
  await expect.poll(async () => Math.round((await box(node(page, 'intro-cta'))).width)).toBeGreaterThan(Math.round(start.width) + 100)
  // snapped to the 4 px grid and written to the model, shown in the inspector
  const w = await page.getByLabel('Width', { exact: true }).inputValue()
  expect(w).toMatch(/^\d+px$/)
  expect(parseInt(w) % 4).toBe(0)
  // the whole drag is one undo step
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect.poll(async () => Math.round((await box(node(page, 'intro-cta'))).width)).toBe(Math.round(start.width))

  // vertical resize of the image sets a fixed height
  await node(page, 'intro-img').click()
  const s = page.locator('[data-handle="s"]')
  const sb = await box(s)
  const imgBefore = await box(node(page, 'intro-img'))
  await drag(page, center(sb), { x: center(sb).x, y: center(sb).y - 80 })
  await expect.poll(async () => Math.round((await box(node(page, 'intro-img'))).height)).toBeLessThan(Math.round(imgBefore.height) - 60)
  await expect(page.getByLabel('Height', { exact: true })).toHaveValue(/px$/)
})

test('resizing inside an equal-column grid changes the column span', async ({ page }) => {
  await open(page, 'canvas-grid-handwritten')
  await expect(node(page, 'room-a')).toBeVisible({ timeout: 20_000 })
  await node(page, 'room-a').click({ position: { x: 5, y: 60 } })
  await expect(page.getByTestId('selection-frame')).toContainText('Garden room')
  const one = await box(node(page, 'room-a'))
  const h = await box(page.locator('[data-handle="e"]'))
  await drag(page, center(h), { x: center(h).x + one.width + 10, y: center(h).y })
  await expect(page.getByLabel('Column span')).toHaveValue('2')
  await expect.poll(async () => (await box(node(page, 'room-a'))).width).toBeGreaterThan(one.width * 1.8)
})

test('resizing in the phone view writes a mobile override and leaves desktop alone', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'intro-cta')).toBeVisible({ timeout: 20_000 })
  await node(page, 'intro-cta').click()
  const desktopW = await page.getByLabel('Width', { exact: true }).inputValue()
  await page.getByLabel('Mobile', { exact: true }).click()
  await node(page, 'intro-cta').click()
  const h = await box(page.locator('[data-handle="e"]'))
  await drag(page, center(h), { x: center(h).x - 40, y: center(h).y })
  await expect(page.getByLabel('Width', { exact: true })).toHaveValue(/px$/)
  await expect(page.getByText(/overrid/i).first()).toBeVisible()
  await page.getByLabel('Desktop', { exact: true }).click()
  await node(page, 'intro-cta').click()
  await expect(page.getByLabel('Width', { exact: true })).toHaveValue(desktopW)
})

test('context menu and shortcuts: duplicate, copy and paste, group, ungroup, delete, bring forward', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'book-title')).toBeVisible({ timeout: 20_000 })
  const kids = () => childIds(page, 'book-root')
  const n0 = (await kids()).length

  await node(page, 'book-title').click({ button: 'right' })
  const menu = page.getByRole('menu', { name: 'Element actions' })
  await expect(menu).toBeVisible()
  await menu.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect.poll(async () => (await kids()).length).toBe(n0 + 1)

  // copy and paste with the keyboard (selection is the duplicate)
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Control+v')
  await expect.poll(async () => (await kids()).length).toBe(n0 + 2)

  // group then ungroup the date field
  await node(page, 'book-date').click()
  await expect(page.getByTestId('selection-frame')).toContainText('Date')
  await page.keyboard.press('Control+g')
  await expect.poll(async () => (await kids()).includes('book-date')).toBe(false)
  await page.keyboard.press('Control+Shift+g')
  await expect.poll(async () => (await kids()).includes('book-date')).toBe(true)

  // bring forward moves it one place later among its siblings (in-flow layout)
  const before = await kids()
  await node(page, 'book-date').click()
  await page.keyboard.press(']')
  const after = await kids()
  expect(after.indexOf('book-date')).toBe(before.indexOf('book-date') + 1)

  // delete from the menu
  await node(page, 'book-date').click({ button: 'right' })
  await page.getByRole('menu', { name: 'Element actions' }).getByRole('menuitem', { name: 'Delete' }).click()
  await expect.poll(async () => (await kids()).includes('book-date')).toBe(false)
})

test('rename a layer from the structure tree and with F2', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'book-title')).toBeVisible({ timeout: 20_000 })
  await node(page, 'book-title').click()
  const tree = page.getByRole('tree', { name: 'Elements in this section' })
  await tree.getByRole('treeitem', { name: /Book a sitting/ }).dblclick()
  await page.getByLabel('Rename layer').fill('Booking heading')
  await page.keyboard.press('Enter')
  await expect(tree.getByRole('treeitem', { name: /Booking heading/ })).toBeVisible()
  await expect(page.getByTestId('selection-frame')).toContainText('Booking heading')

  await node(page, 'book-go').click()
  await page.keyboard.press('F2')
  await expect(page.getByLabel('Layer name')).toBeFocused()
})

test('free positioning: absolute element with z-index from the inspector', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'intro-cta')).toBeVisible({ timeout: 20_000 })
  await node(page, 'intro-cta').click()
  await page.getByLabel('Position', { exact: true }).selectOption('absolute')
  await page.getByLabel('Offset top').fill('0')
  await page.getByLabel('Offset right').fill('0')
  await page.getByLabel('Z index').fill('3')
  await page.getByLabel('Z index').press('Tab')
  const cs = await node(page, 'intro-cta').evaluate((el) => { const s = getComputedStyle(el); return { position: s.position, z: s.zIndex, right: s.right } })
  expect(cs).toEqual({ position: 'absolute', z: '3', right: '0px' })
})

test('request coverage: missing requirements are reported and the repair adds them without touching existing sections', async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort())
  // The mocked model answer ignores the request (a restaurant page for a dashboard prompt)
  await page.route('**/api/generate', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: fixture('composition-handwritten') }))
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.goto('/')
  await page.getByLabel('Describe the app or website you want to prototype').fill('Admin dashboard with a chart of weekly signups')
  await page.getByLabel('Design engine').selectOption('gemini')
  await page.getByTestId('generate-button').click()
  await expect(node(page, 'intro-title')).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(/missing \d things? your request asked for/)).toBeVisible()

  await page.getByRole('button', { name: 'AI', exact: true }).click()
  const cov = page.getByRole('region', { name: 'What the request asked for' })
  await expect(cov).toContainText('Missing: a chart')
  await expect(cov).toContainText('Missing: app navigation')
  const sections = () => page.locator('[data-section-id]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.sectionId))
  const before = await sections()
  const introHtml = await node(page, 'intro-root').evaluate((el) => Array.from(el.querySelectorAll<HTMLElement>('[data-node-id]')).map((n) => `${n.dataset.nodeId}:${n.className}`).join('|') + el.innerText)

  await cov.getByRole('button', { name: 'Add the missing parts' }).click()
  await expect(cov).not.toContainText('Missing:')
  await expect(cov).toContainText(/Request coverage: (\d+) of \1/)
  const after = await sections()
  expect(after.length).toBeGreaterThan(before.length)
  for (const id of before) expect(after).toContain(id)
  expect(await node(page, 'intro-root').evaluate((el) => Array.from(el.querySelectorAll<HTMLElement>('[data-node-id]')).map((n) => `${n.dataset.nodeId}:${n.className}`).join('|') + el.innerText)).toBe(introHtml)
})

test('Edit with AI from the context menu edits only that container and keeps ids', async ({ page }) => {
  await open(page, 'composition-handwritten')
  await expect(node(page, 'intro-copy')).toBeVisible({ timeout: 20_000 })
  let sent: Record<string, unknown> | null = null
  // Mocked model answer for a container (not AI output): rewrites the copy column's text
  await page.route('**/api/refine-block', async (r) => {
    sent = r.request().postDataJSON()
    const n = sent!.node as { id: string; kind: string; style?: unknown; children: { id: string; kind: string; text?: string }[] }
    const children = n.children.map((c) => (c.kind === 'text' ? { ...c, text: `${c.text} (edited)` } : c))
    await r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ updatedNode: { ...n, id: 'something-else', children }, explanation: 'Edited the copy.' }) })
  })
  const shape = (id: string) => node(page, id).evaluate((el) => Array.from(el.querySelectorAll<HTMLElement>('[data-node-id]')).map((n) => `${n.dataset.nodeId}:${n.className}:${n.children.length === 0 ? n.textContent : ''}`).join('|'))
  const menuBefore = await shape('menu-root')
  // right-click in the gap between two children, which is the container itself
  const eb = await box(node(page, 'intro-eyebrow'))
  const tt = await box(node(page, 'intro-title'))
  await page.mouse.click(eb.x + 10, (eb.y + eb.height + tt.y) / 2, { button: 'right' })
  await expect(page.getByTestId('selection-frame')).toBeVisible()
  await page.getByRole('menu', { name: 'Element actions' }).getByRole('menuitem', { name: 'Edit with AI' }).click()
  await expect(page.getByRole('radio', { name: 'element' })).toHaveAttribute('aria-checked', 'true')
  await page.getByLabel('Ask AI to change the design').fill('Make the copy more specific')
  await page.keyboard.press('Enter')
  await expect(node(page, 'intro-lead')).toContainText('(edited)')
  expect((sent as unknown as { mode: string }).mode).toBe('node')
  // the container keeps its id, other sections are untouched, one undo restores it
  await expect(node(page, 'intro-copy')).toHaveCount(1)
  expect(await shape('menu-root')).toBe(menuBefore)
  await page.getByRole('button', { name: 'Undo' }).click()
  await expect(node(page, 'intro-lead')).not.toContainText('(edited)')
})
