import { launchGameBrowser } from './browser.mjs'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { fresh } from '../src/vale/campaign.js'

const server = process.env.VEILFALL_LIVE
  ? null
  : await preview({ preview: { host: '127.0.0.1', port: 4499 } })
const url = server?.resolvedUrls.local[0] ?? 'https://veilfall.davidbalzan.com/'
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
    hasTouch: true,
  })
  page.setDefaultTimeout(75000)
  const errors = [],
    audioRequests = []
  page.on('pageerror', (error) => {
    errors.push(error.message)
    console.error(error.message)
  })
  page.on('request', (req) => {
    if (req.url().includes('/audio/')) audioRequests.push(req.url())
    if (req.url().includes('elevenlabs.io')) errors.push('Unexpected vendor request')
  })
  // Observe actual decoded buffers reaching the Web Audio graph, even on a silent CI machine.
  await page.addInitScript((initial) => {
    if (!localStorage.getItem('veilfall.abbey.1'))
      localStorage.setItem('veilfall.abbey.1', JSON.stringify(initial))
    window.clips = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      window.clips.push(this)
      return start.apply(this, args)
    }
  }, fresh(0))
  const ready = () => page.waitForSelector('body.ready #actions .ability')
  const tap = (action) =>
    page
      .locator('[data-action="' + action + '"]')
      .first()
      .tap()
  await page.goto(url)
  await page.locator('[data-menu=mute]').click()
  await page.locator('[data-menu=resume]').click()
  await ready()
  await tap('settings')
  await page.screenshot({ path: 'test-results/audio-settings.png' })
  assert.equal(await page.locator('[data-action=sound]').getAttribute('aria-pressed'), 'false')
  await tap('close')
  await tap('move')
  await tap('cancelTarget')
  assert.deepEqual(audioRequests, [])
  await page.reload()
  await page.locator('[data-menu=resume]').click()
  await ready()
  await tap('settings')
  assert.equal(await page.locator('[data-action=sound]').getAttribute('aria-pressed'), 'false')
  await tap('sound')
  await tap('close')
  await tap('journal')
  await page.waitForFunction(
    () => clips.some((c) => c.loop) && clips.some((c) => !c.loop && c.buffer.duration > 4),
  )
  assert.ok(audioRequests.some((u) => u.endsWith('/chapter-1.mp3')))
  assert.ok(audioRequests.some((u) => u.endsWith('/vale.mp3')))
  assert.ok(await page.evaluate(() => clips.every((c) => c.context.state === 'running')))
  await page.screenshot({ path: 'test-results/voice-journal.png' })
  await tap('readStory')
  await page.getByText('Play narration', { exact: true }).waitFor()
  await tap('readStory')
  await page.waitForFunction(() => clips.filter((c) => !c.loop && c.buffer.duration > 4).length === 2)
  await tap('close')
  await tap('settings')
  await tap('narration')
  await tap('ambience')
  await tap('close')
  await tap('guard')
  await page.waitForFunction(() => document.querySelector('.turnnote').textContent.includes('5 actions'))
  assert.ok(audioRequests.some((u) => u.endsWith('/guard.mp3')))
  await page.waitForFunction(
    () => clips.some((c) => !c.loop && c.buffer.duration > 0.9 && c.buffer.duration < 1.1),
    null,
    { timeout: 5000 },
  )
  await tap('explore')
  await page.waitForSelector('body.ready.roaming #travel-sound')
  await page.locator('#travel-sound').tap()
  assert.equal(await page.locator('#travel-sound').innerText(), 'Enable sound')
  await page.locator('#return').tap()
  await ready()
  const preferences = await page.evaluate(() => JSON.parse(localStorage.getItem('veilfall.abbey.1.prefs')))
  assert.equal(preferences.sound, false)
  assert.equal(preferences.ambience, false)
  assert.equal(preferences.narration, false)
  // Check the shipped audio separately from the player's muted session.
  if (server) {
    const clips = await page.evaluate(async () => {
      const context = new OfflineAudioContext(2, 1, 44100)
      const names = [
        ...Array.from({ length: 18 }, (_, i) => 'chapter-' + (i + 1)),
        'vale',
        'march',
        'cinders',
        'bite',
        'burst',
        'click',
        'die',
        'discovery',
        'guard',
        'heal',
        'impact',
        'lift',
        'loss',
        'slam',
        'spell',
        'step',
        'win',
      ]
      const result = []
      for (const name of names) {
        const response = await fetch('/audio/' + name + '.mp3')
        const buffer = await context.decodeAudioData(await response.arrayBuffer())
        let peak = 0
        for (let i = 0; i < buffer.numberOfChannels; i++) {
          for (const sample of buffer.getChannelData(i)) peak = Math.max(peak, Math.abs(sample))
        }
        result.push({ name, duration: buffer.duration, peak })
      }
      return result
    })
    for (const { name, duration, peak } of clips) {
      assert.ok(peak > 0.05 && peak < 0.98, name)
      if (['vale', 'march', 'cinders'].includes(name)) assert.ok(duration > 30, name)
    }
    console.log(clips.length, 'campaign clips decoded with headroom')
  }
  assert.deepEqual(errors, [])
  console.log(url, 'Muted startup, reload, narration, replay, ambience, combat and world mute passed')
} finally {
  await browser.close()
  await server?.close()
}
