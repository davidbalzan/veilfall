import { launchGameBrowser } from './browser.mjs'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { fresh, train } from '../src/vale/campaign.js'
import { journeyFor, geography } from '../src/vale/expanse.js'
import { key, decode, encode } from '../src/vale/saves.js'

const server = process.env.VEILFALL_LIVE
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4502 } })
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 1080, height: 720 }, reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e.message)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text())
  })
  page.setDefaultTimeout(75000)
  const road = () => page.waitForSelector('body.ready.roaming #reedford')
  const route = (id) => page.locator('[data-route=' + id + ']').click()
  const save = async () => decode(await page.evaluate((k) => localStorage.getItem(k), key))
  const initial = train({ ...fresh(25), phase: 'won', wins: 1 }, 0, 'power')
  initial.journey = {
    ...journeyFor(initial),
    ...{ x: geography(25).town.x, z: -56, active: true, between: true },
  }
  await page.addInitScript(
    ({ key, raw }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, raw)
    },
    { key, raw: encode(initial) },
  )
  await page.goto(server?.resolvedUrls.local[0] ?? 'https://veilfall.davidbalzan.com/')
  await page.locator('[data-menu=resume]').click()
  await road()
  await page.screenshot({ path: 'test-results/reedford.png' })
  await page.keyboard.press('r')
  await page.waitForSelector('#ferry[open]')
  await page.screenshot({ path: 'test-results/crossing.png' })
  await route('challenge')
  await page.waitForSelector('body.ready:not(.roaming) [data-action="retreat?"]')
  const patrol = await save()
  assert.ok(patrol.reserve)
  assert.equal(patrol.reserve.index, 1)
  await page.reload()
  await page.locator('[data-menu=resume]').click()
  await page.waitForSelector('body.ready:not(.roaming) [data-action="retreat?"]')
  assert.deepEqual(await save(), patrol)
  await page.locator('[data-action="retreat?"]').click()
  await page.locator('[data-action=returnRoad]').click()
  await road()
  assert.deepEqual((await save()).units, initial.units)
  console.log('Patrol, reload, retreat and suspended battle passed')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('#reedford').click()
  await route('path')
  await page.waitForSelector('[data-route=recover]')
  await route('recover')
  await page.waitForSelector('[data-route=sail]')
  await page.screenshot({ path: 'test-results/landing.png' })
  await route('sail')
  assert.equal((await save()).journey.reedford.stage, 'shortcut')
  await page.keyboard.press('Escape')
  await page.waitForSelector('body.ready:not(.roaming) #actions .ability')
  const resumed = await save()
  assert.equal(resumed.journey.active, false)
  assert.deepEqual(resumed.units, initial.units)
  assert.ok(resumed.journey.z < -120)
  assert.deepEqual(errors, [])
  console.log('Landing, ferry, mobile and returning to campaign passed')
} finally {
  await browser.close()
  await server?.close()
}
