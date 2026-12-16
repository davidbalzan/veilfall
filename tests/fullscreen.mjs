import assert from 'node:assert/strict'
import { preview } from 'vite'
import { launchGameBrowser } from './browser.mjs'

const server = await preview({ preview: { host: '127.0.0.1', port: 4597 } })
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(server.resolvedUrls.local[0])
  const menu = page.locator('#welcome [data-fullscreen]')
  const settings = page.locator('dialog[open] [data-fullscreen]')
  const help = page.locator('#display-help')
  const check = async (on) => {
    await page.waitForFunction((on) => {
      const expected = on ? 'Exit fullscreen' : 'Enter fullscreen'
      return (
        document.fullscreenElement === (on ? document.documentElement : null) &&
        document.querySelector('#welcome [data-fullscreen]')?.getAttribute('aria-label') === expected
      )
    }, on)
    if (await settings.count()) assert.equal(await settings.getAttribute('aria-pressed'), String(on))
  }
  await check(false)
  await page.addStyleTag({ content: ':root { --safe-top: 47px; --safe-bottom: 34px; }' })
  const hit = await menu.boundingBox()
  assert.ok(hit.y >= 47 && hit.width >= 44 && hit.height >= 44)
  await menu.tap()
  await check(true)
  await page.locator('[data-menu=settings]').tap()
  await settings.tap()
  await check(false)
  await settings.tap()
  await check(true)
  await page.getByRole('button', { name: 'Done' }).tap()
  await page.evaluate(() => document.exitFullscreen())
  await check(false)
  await page.keyboard.press('f')
  await check(true)
  await page.keyboard.press('f')
  await check(false)

  // Simulate denied permission, then a browser without either fullscreen API.
  await page.evaluate(() => {
    document.documentElement.requestFullscreen = () => Promise.reject(new TypeError('Denied'))
  })
  await menu.tap()
  await help.waitFor()
  assert.match(await help.innerText(), /Add to Home Screen/)
  await help.locator('button').tap()
  await help.waitFor({ state: 'detached' })
  await check(false)
  await page.evaluate(() => {
    Object.defineProperties(document.documentElement, {
      requestFullscreen: { value: undefined },
      webkitRequestFullscreen: { value: undefined },
    })
  })
  await page.setViewportSize({ width: 844, height: 390 })
  await page.addStyleTag({
    content: ':root { --safe-top: 0px; --safe-right: 45px; --safe-left: 45px; --safe-bottom: 21px; }',
  })
  const wide = await menu.boundingBox()
  assert.ok(wide.x + wide.width <= 844 - 45)
  await page.locator('[data-menu=settings]').tap()
  await settings.tap()
  await help.waitFor()
  await page.keyboard.press('Escape')
  await help.waitFor({ state: 'detached' })
  assert.ok(await settings.isVisible())
  await check(false)

  const manifest = await page.evaluate(async () => {
    const link = document.querySelector('link[rel=manifest]')
    return (await fetch(link.href)).json()
  })
  assert.equal(manifest.display, 'fullscreen')
  for (const entry of manifest.icons) {
    const size = await page.evaluate(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      return image.naturalWidth + 'x' + image.naturalHeight
    }, entry.src)
    assert.equal(size, entry.sizes)
  }
  assert.deepEqual(errors, [])
  console.log('Fullscreen touch controls, browser exit, keyboard, mobile fallback and icons passed')
} finally {
  await browser.close()
  await server.close()
}
