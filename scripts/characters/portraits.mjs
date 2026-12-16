import { writeFileSync } from 'node:fs'
import { createServer } from 'vite'
import { launchGameBrowser } from '../../tests/browser.mjs'
const server = await createServer({ server: { host: '127.0.0.1', port: 4566 } })
await server.listen()
const browser = await launchGameBrowser()
try {
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.goto(server.resolvedUrls.local[0] + 'scripts/characters/studio.html')
  await page.waitForFunction(() => window.renderPortrait !== undefined)
  for (const key of ['ranger', 'guard', 'seer']) {
    const data = await page.evaluate((key) => window.renderPortrait(key), key)
    writeFileSync('public/portraits/' + key + '.png', Buffer.from(data.split(',')[1], 'base64'))
  }
} finally {
  await browser.close()
  await server.close()
}
