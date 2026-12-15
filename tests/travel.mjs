import { launchGameBrowser } from './browser.mjs'
import { preview } from 'vite'
import { fresh } from '../src/vale/campaign.js'
import assert from 'node:assert/strict'
const server = await preview({ preview: { host: '127.0.0.1', port: 4498 } })
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' })
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.stack)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  const initial = fresh(25)
  initial.units[0].ap = 1
  initial.units[1].hp = 11
  initial.round = 3
  const key = 'veilfall.abbey.1'
  await page.addInitScript(
    ({ key, initial }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(initial))
    },
    { key, initial },
  )
  const state = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), key)
  const ready = () => page.waitForSelector('body.ready.roaming #roam[data-chunks="25"] #seek')
  await page.goto(server.resolvedUrls.local[0])
  await page.locator('[data-menu=resume]').click()
  await page.locator('body.ready [data-action=explore]').click()
  await ready()
  await page.screenshot({ path: 'test-results/travel.png' })
  await page.locator('#seek').click()
  await page.waitForFunction(
    () =>
      document.querySelector('#navigate')?.textContent !== 'Stop travel' &&
      document.querySelector('#roam').dataset.region === '-1,0' &&
      document.querySelector('#discoveries').textContent.startsWith('1 '),
  )
  const after = await state()
  assert.deepEqual(after.journey.found, ['-1,0'])
  assert.equal(after.gold, 2)
  assert.ok(after.journey.x < 0)
  assert.deepEqual(after.units, initial.units)
  console.log('Region crossing and discovery passed')
  await page.reload()
  await page.locator('[data-menu=resume]').click()
  await ready()
  assert.deepEqual((await state()).journey, after.journey)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(1400)
  await page.screenshot({ path: 'test-results/travel-mobile.png' })
  await page.locator('#between').check()
  await page.locator('#return').click()
  await page.waitForSelector('body.ready:not(.roaming) .ability')
  const resumed = await state()
  assert.equal(resumed.journey.active, false)
  assert.deepEqual(resumed.units, initial.units)
  assert.equal(resumed.round, 3)
  assert.equal(resumed.gold, 2)
  await page.keyboard.press('m')
  await ready()
  await page.keyboard.press('Escape')
  await page.waitForSelector('body.ready:not(.roaming) .ability')
  assert.deepEqual(await state(), resumed)
  // A victory with travel enabled should put the party on the road to
  // the next battle after choosing an upgrade.
  const victory = { ...resumed, phase: 'won', wins: 1 }
  await page.evaluate(({ key, victory }) => localStorage.setItem(key, JSON.stringify(victory)), {
    key,
    victory,
  })
  await page.reload()
  await page.locator('[data-menu=resume]').click()
  await page.locator('[data-action=learn-power]').click()
  await ready()
  const next = await state()
  assert.equal(next.index, 1)
  assert.equal(next.journey.active, true)
  assert.equal(next.journey.z, 4)
  assert.deepEqual(next.journey.found, after.journey.found)
  await page.keyboard.down('w')
  await page.waitForFunction(() => document.querySelector('#roam').dataset.region.endsWith(',-1'))
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await page.waitForSelector('body.ready:not(.roaming) .ability')
  assert.ok((await state()).journey.z < 0)
  assert.deepEqual(errors, [])
  console.log('Resume saved world, mobile, battle restoration and shortcuts passed')
} finally {
  await browser.close()
  await server.close()
}
