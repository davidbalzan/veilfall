import { launchGameBrowser } from './browser.mjs'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { key, decode } from '../src/vale/saves.js'

const server = process.env.VEILFALL_LIVE
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4504 } })
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 }, reducedMotion: 'reduce' })
  const errors = [],
    clips = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (req) => {
    if (req.url().includes('/audio/')) clips.push(req.url())
  })
  page.setDefaultTimeout(75000)
  const choice = (id) => page.locator('[data-menu="' + id + '"]').click()
  const button = (id) =>
    page
      .locator('dialog[open] [data-action="' + id + '"]')
      .first()
      .click()
  const shot = async (n) => {
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: 'test-results/' + n + '.png' })
  }
  const stored = () => page.evaluate((k) => localStorage.getItem(k), key)
  const board = () => page.waitForSelector('body.ready:not(.at-title) #actions .ability')
  await page.goto(server?.resolvedUrls.local[0] ?? 'https://veilfall.davidbalzan.com/')
  await page.waitForSelector('.choices')
  await shot('welcome')
  assert.equal(await stored(), null)
  await page.keyboard.press('ArrowDown')
  assert.equal(await page.evaluate(() => document.activeElement.dataset.menu), 'load')
  await choice('settings')
  await shot('options')
  await button('sound')
  await button('close')
  await choice('load')
  assert.equal(await page.locator('#files #export').isVisible(), false)
  await page.locator('#leave-files').click()
  await choice('rules')
  await page.keyboard.press('Escape')
  await choice('credits')
  await button('close')
  await choice('new')
  await page.keyboard.press('Escape')
  assert.equal(await stored(), null)
  assert.deepEqual(clips, [])
  await page.setViewportSize({ width: 390, height: 844 })
  await shot('welcome-mobile')
  await choice('mute')
  await Promise.all([page.waitForRequest(/chapter-1\.mp3/), choice('new')])
  assert.ok(clips.some((f) => f.endsWith('/chapter-1.mp3')))
  await shot('intro-mobile')
  await choice('party')
  assert.equal(await page.locator('.company img').count(), 3)
  await shot('party-mobile')
  await choice('begin')
  await board()
  const first = await stored()
  assert.equal(decode(first).index, 0)
  await page.locator('nav [data-action=settings]').click()
  await button('home')
  await choice('new')
  await button('prologue')
  await choice('back')
  assert.equal(await stored(), first)
  assert.equal(await page.locator('main').evaluate((el) => getComputedStyle(el).opacity), '0')
  await shot('continue-mobile')
  await page.setViewportSize({ width: 1280, height: 720 })
  await choice('resume')
  await board()
  assert.equal(await stored(), first)
  await page.locator('nav [data-action=journal]').click()
  await shot('journal')
  await button('close')
  await page.reload()
  await choice('resume')
  await board()
  assert.equal(await stored(), first)
  assert.deepEqual(errors, [])
  console.log('Title, mute, introduction, party, save protection, return to menu and continue passed')
} finally {
  await browser.close()
  await server?.close()
}
