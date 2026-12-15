import { launchGameBrowser } from './browser.mjs'
import { preview } from 'vite'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { key, decode, encode } from '../src/vale/saves.js'
import { fresh } from '../src/vale/campaign.js'

const server = await preview({ preview: { host: '127.0.0.1', port: 4500 } })
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.setDefaultTimeout(75000)
  const load = () => page.waitForSelector('body.ready #actions .ability')
  const current = () => page.evaluate((k) => localStorage.getItem(k), key)
  const send = (text) =>
    page
      .locator('#load-file')
      .setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(text) })
  await page.addInitScript((k) => {
    if (!localStorage.getItem(k)) localStorage.setItem(k, '{bad')
  }, key)
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('[data-menu=new]').click()
  await page.locator('[data-menu=begin]').click()
  await load()
  await page.locator('#save-alert').click()
  assert.equal(await current(), '{bad')
  await send('{invalid')
  await page.waitForSelector('#file-error:not(:empty)')
  const incoming = fresh(308)
  incoming.round = 5
  incoming.units[0].ap = 1
  incoming.log = ['<b>Plain text</b>']
  await send(encode(incoming))
  await page.waitForSelector('#confirm-import')
  await page.screenshot({ path: 'test-results/files.png' })
  await page.locator('#cancel-import').click()
  assert.equal(await current(), '{bad')
  await send(encode(incoming))
  await page.locator('#confirm-import').click()
  await load()
  assert.deepEqual(decode(await current()), incoming)
  assert.equal(await page.evaluate((k) => localStorage.getItem(k + '.backup'), key), '{bad')
  await page.locator('nav [data-action=journal]').click()
  await page.locator('[data-action=history]').click()
  assert.equal(await page.locator('dialog .copy p').first().textContent(), incoming.log[0])
  await page.locator('dialog [data-action=close]').first().click()
  await page.locator('[data-action=settings]').click()
  await page.locator('[data-action=files]').click()
  const download = page.waitForEvent('download')
  await page.locator('#export').click()
  const data = await readFile(await (await download).path(), 'utf8')
  assert.deepEqual(decode(data), incoming)
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : getContext.call(this, type, ...args)
    }
  })
  await page.reload()
  await page.locator('[data-menu=resume]').click()
  await page.locator('#recover').click()
  const recovery = page.waitForEvent('download')
  await page.locator('#export').click()
  const recovered = await readFile(await (await recovery).path(), 'utf8')
  assert.deepEqual(decode(recovered), incoming)
  console.log('WebGL unavailable, campaign recovered')
  assert.deepEqual(errors, [])
  console.log('Damaged save, import preview, cancel, backup, safe log and download passed')
} finally {
  await browser.close()
  await server.close()
}
