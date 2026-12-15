import { preview } from 'vite'
import { launchGameBrowser } from './browser.mjs'
import assert from 'node:assert/strict'

// Run after npm run build:score or use VEILFALL_LIVE=1 for the hosted release.
const server = process.env.VEILFALL_LIVE
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4592 } })
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' })
  const issues = []
  page.on('pageerror', (err) => {
    console.error(err.message)
    issues.push(err.message)
  })
  page.on('response', (r) => {
    if (r.status() >= 400) issues.push([r.status(), new URL(r.url()).pathname])
  })
  await page.addInitScript(() => {
    window.tracks = []
    const media = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (audio) {
      const node = media.call(this, audio)
      const connect = node.connect.bind(node)
      node.connect = function (gain) {
        tracks.push(audio)
        if (!audio.src.includes('main-theme')) {
          window.vale = audio
          window.valeGain = gain.gain
        }
        return connect(gain)
      }
      return node
    }
  })
  await page.goto(server?.resolvedUrls.local[0] ?? 'https://veilfall.davidbalzan.com/')
  await page.waitForSelector('[data-menu=music]')
  assert.equal(await page.evaluate(() => tracks.length), 0)
  const click = (id) => page.locator('[data-menu="' + id + '"]').click()
  const battle = () => page.waitForSelector('body.ready:not(.roaming) #actions .ability', { timeout: 75000 })
  const roam = () => page.waitForSelector('body.ready.roaming #return', { timeout: 75000 })
  await click('music')
  await page.waitForFunction(() => tracks[0]?.currentTime > 0.25)
  assert.ok(await page.evaluate(() => tracks[0].loop && Math.abs(tracks[0].duration - 204) < 1))
  await click('music')
  await page.waitForFunction(() => tracks[0].paused)
  await click('music')
  await page.waitForFunction(() => !tracks[0].paused)
  await click('new')
  await click('party')
  await click('begin')
  await battle()
  await page.waitForFunction(() => tracks[0].paused)
  assert.equal(await page.evaluate(() => tracks.length), 1)
  console.log('Title fades and no travel score in battle')
  await page.locator('[data-action=explore]').click()
  await roam()
  await page.waitForFunction(() => window.vale?.currentTime > 0.25 && valeGain.value > 0.2)
  const info = await page.evaluate(() => ({
    duration: vale.duration,
    loop: vale.loop,
    gain: valeGain.value,
    region: document.querySelector('.travel-title h1').textContent,
  }))
  console.log(info)
  assert.ok(info.loop && Math.abs(info.duration - 249) < 1.5)
  await page.evaluate(() => {
    vale.currentTime = vale.duration - 0.75
  })
  await page.waitForFunction(() => vale.currentTime < 1 && vale.currentTime > 0.03 && !vale.paused)
  await page.locator('#travel-sound').click()
  await page.waitForFunction(() => vale.paused)
  await page.locator('#travel-sound').click()
  await page.waitForFunction(() => !vale.paused && valeGain.value > 0.25)
  console.log('Loop and map mute/unmute passed')
  await page.locator('#return').click()
  await battle()
  await page.waitForFunction(() => vale.paused && valeGain.value < 0.01)
  assert.equal(await page.evaluate(() => tracks.length), 2)
  console.log('Battle fade passed')
  await page.locator('nav [data-action=settings]').click()
  await page.locator('[data-action=travelMusic]').click()
  await page.locator('.primary[data-action=close]').click()
  await page.keyboard.press('m')
  await roam()
  await page.waitForTimeout(1600)
  assert.ok(await page.evaluate(() => vale.paused))
  await page.keyboard.press('Escape')
  await battle()
  await page.locator('nav [data-action=settings]').click()
  await page.locator('[data-action=travelMusic]').click()
  await page.locator('.primary[data-action=close]').click()
  await page.keyboard.press('m')
  await roam()
  await page.waitForFunction(() => !vale.paused && valeGain.value > 0.25)
  assert.equal(await page.evaluate(() => tracks.length), 2)
  await page.reload()
  await click('resume')
  await roam()
  await page.waitForFunction(() => window.vale?.currentTime > 0.25)
  assert.equal(await page.evaluate(() => tracks.length), 1)
  assert.deepEqual(issues, [])
  console.log('Separate travel preference and stream reuse passed')
} finally {
  await browser.close()
  await server?.close()
}
