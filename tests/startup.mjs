import { launchGameBrowser } from './browser.mjs'
import { preview } from 'vite'

const server = await preview({
  build: { outDir: process.env.BENCH_DIR || 'dist' },
  preview: { host: '127.0.0.1', port: 4512 },
})
const browser = await launchGameBrowser()
try {
  const samples = []
  for (let i = 0; i < 5; i++) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await context.newPage()
    const cdp = await context.newCDPSession(page)
    await cdp.send('Network.enable')
    await cdp.send('Network.setCacheDisabled', { cacheDisabled: true })
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 80,
      downloadThroughput: 2500000,
      uploadThroughput: 2500000,
    })
    let bytes = 0
    cdp.on('Network.loadingFinished', ({ encodedDataLength }) => {
      bytes += encodedDataLength
    })
    await page.goto(server.resolvedUrls.local[0], { waitUntil: 'domcontentloaded', timeout: 90000 })
    await page.locator('[data-menu=new]').click()
    await page.locator('[data-menu=begin]').click()
    await page.waitForSelector('body.ready #actions .ability:enabled', { timeout: 90000 })
    if (!i)
      console.log(
        'Renderer',
        await page.evaluate(() => {
          const gl = document.querySelector('canvas').getContext('webgl2')
          const ext = gl.getExtension('WEBGL_debug_renderer_info')
          return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unavailable'
        }),
      )
    const sample = { ms: Math.round(await page.evaluate(() => performance.now())), bytes }
    console.log(sample)
    samples.push(sample)
    await page.keyboard.press('1')
    await page.waitForSelector('#picker')
    await context.close()
  }
  console.log('Median visit by time', samples.sort((a, b) => a.ms - b.ms)[2])
} finally {
  await browser.close()
  await server.close()
}
