import { preview } from 'vite'
import { launchGameBrowser } from './browser.mjs'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { fresh, train } from '../src/vale/campaign.js'
import { beginPatrol } from '../src/vale/reedford.js'
import { journeyFor } from '../src/vale/expanse.js'
import { key, encode, decode } from '../src/vale/saves.js'

const oldBuild = process.argv[2]
assert.ok(oldBuild, 'Pass the path to the isolated 0.2 rollback build')
assert.match(await readFile(oldBuild + '/index.html', 'utf8'), /Veilfall/)
const serve = (outDir) =>
  preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 4515, strictPort: true } })
const browser = await launchGameBrowser()
let server
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(75000)
  const state = train({ ...fresh(5), phase: 'won', wins: 1 }, 0, 'power')
  state.journey = { ...journeyFor(state), active: true, reedford: { stage: 'tracked', clock: 0.21 } }
  const patrol = beginPatrol(state)
  const saved = encode(patrol)
  server = await serve(oldBuild)
  const url = server.resolvedUrls.local[0]
  await page.goto(url + 'crest.svg')
  await page.evaluate(([key, save]) => localStorage.setItem(key, save), [key, saved])
  await page.goto(url)
  await page.waitForSelector('body.ready #actions .ability')
  const read = (name) => page.evaluate((k) => localStorage.getItem(k), name)
  assert.ok(await read('veilfall.rollback.02'))
  assert.equal(await read(key), saved)
  await page.goto('about:blank')
  await server.close()
  server = await serve('dist')
  await page.goto(url)
  await page.locator('[data-menu=resume]').click()
  await page.waitForSelector('body.ready [data-action="retreat?"]')
  assert.deepEqual(decode(await read(key)), patrol)
  console.log('Same-origin rollback and return preserved the patrol and suspended campaign')
} finally {
  await browser.close()
  await server?.close()
}
