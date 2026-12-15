import { launchGameBrowser } from './browser.mjs'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { fresh, deploy } from '../src/vale/campaign.js'
import { key, decode, encode } from '../src/vale/saves.js'

const server = process.env.VEILFALL_LIVE
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4505 } })
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 800 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  page.setDefaultTimeout(45000)
  const click = (key) => page.locator('[data-action="' + key + '"]').click()
  const resume = () => page.locator('[data-menu=resume]').click()
  const save = async () => decode(await page.evaluate((k) => localStorage.getItem(k), key))
  const shot = async (n) => page.screenshot({ path: 'test-results/' + n + '.png' })
  const victory = { ...fresh(25), phase: 'won', wins: 1, gold: 20 }
  await page.addInitScript(
    ({ key, raw }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, raw)
    },
    { key, raw: encode(victory) },
  )
  await page.goto(server?.resolvedUrls.local[0] ?? 'https://veilfall.davidbalzan.com/')
  await resume()
  await page.waitForSelector('dialog[open] [data-action=camp]')
  await shot('vale-victory')
  await click('camp')
  await shot('vale-camp')
  await click('camp-read-bowl')
  await shot('vale-conversation')
  await click('camp-choose-bowl-follow')
  await click('camp-read-orchard')
  await click('camp-depart-orchard')
  await page.waitForSelector('body.ready:not(.at-title) [data-action="retreat?"]')
  const trip = await save()
  assert.equal(trip.sideId, 'orchard')
  await page.reload()
  await resume()
  await click('retreat?')
  assert.deepEqual(await save(), trip)
  await click('returnRoad')
  await page.waitForSelector('dialog[open] [data-action=camp-pack-0]')
  await page.setViewportSize({ width: 390, height: 844 })
  await click('camp-pack-0')
  await click('camp-buy-bow-0')
  await click('camp-wear-bow-0')
  await shot('vale-pack')
  assert.equal(await page.locator('dialog[open]').evaluate((d) => d.scrollWidth > d.clientWidth + 1), false)
  await click('camp')
  await click('finish')
  await click('learn-power')
  await page.waitForSelector('body.ready:not(.at-title) #actions .ability')
  const next = await save()
  assert.equal(next.camp.worn.bow, 0)
  assert.equal(next.gold, 4)
  assert.equal(next.camp.events.bowl, 'follow')
  await page.keyboard.press('c')
  await click('camp-story')
  await click('camp-read-bowl')
  assert.equal(await page.locator('.response').count(), 1)
  await click('camp')
  await page.getByRole('button', { name: 'Back to battle' }).click()
  const final = { ...deploy({ ...next, index: 17 }), phase: 'won', wins: 18 }
  await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key, raw: encode(final) })
  await page.reload()
  await resume()
  await page.waitForSelector('[data-action=camp-end-break]')
  assert.ok(await page.locator('[data-action=camp-end-rewrite]').isDisabled())
  await shot('vale-ending')
  await click('camp-end-break')
  assert.equal((await save()).camp.ending, 'break')
  await page.reload()
  await resume()
  await page.waitForSelector('dialog[data-view="The first funeral"]')
  assert.deepEqual(errors, [])
  console.log('Camp, conversation, expedition, reload, retreat, equipment, training and ending passed')
} finally {
  await browser.close()
  await server?.close()
}
