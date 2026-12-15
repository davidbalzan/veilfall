import { preview } from 'vite'
import { chromium, webkit } from 'playwright'
import assert from 'node:assert/strict'
const server = await preview({ preview: { port: 4498, host: '127.0.0.1' } })
try {
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch()
    try {
      const mobile = engine === webkit
      const page = await browser.newPage({
        viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 },
        reducedMotion: mobile ? 'reduce' : 'no-preference',
      })
      page.setDefaultTimeout(10000)
      const errors = []
      page.on('pageerror', (err) => errors.push(err.message))
      const act = (key) => page.click('dialog [data-action="' + key + '"]')
      const heading = async (text) => page.locator('dialog #heading', { hasText: text }).waitFor()
      const forceDie = (value) =>
        page.evaluate((v) => {
          Math.random = () => v
        }, value)
      await page.goto(server.resolvedUrls.local[0] + 'classic.html')
      await page.waitForSelector('#go .die')
      await page.screenshot({ path: 'test-results/' + engine.name() + '.png' })
      await page.click('#go')
      await heading('Thorn Pass')
      await act('alternate')
      await heading('Rune Circle')
      await act('focus')
      await act('gold')
      await forceDie(0)
      await act('roll')
      await heading('Check failed')
      await act('close')
      await page.reload()
      assert.match(await page.locator('#hero').innerText(), /17 \/ 20/)
      await page.click('nav [data-action="inventory"]')
      await act('drink')
      await act('close')
      assert.match(await page.locator('#hero').innerText(), /20 \/ 20/)
      await forceDie(0.99)
      await page.click('.site2')
      for (const name of ['Rune Circle', 'Hollow Bridge', 'Watchtower', 'Ashen Rise', 'Cinder Gate']) {
        if (name !== 'Rune Circle') await page.click('#go')
        if (name === 'Watchtower') await act('alternate')
        await heading(name)
        await act('roll')
        await heading('Success')
        if (name === 'Cinder Gate') await act('ending')
        else await act('close')
      }
      await heading('The Vale Endures')
      await act('reset')
      await page.click('[data-action="settings"]')
      await act('motion')
      await act('sound')
      await act('restart')
      await act('reset')
      await forceDie(0)
      for (let i = 0; i < 5; i++) {
        await page.click('#go')
        await act('roll')
        await heading('Check failed')
        if (i === 4) await act('ending')
        else await act('close')
      }
      await heading('The Vale Falls')
      assert.deepEqual(errors, [])
      console.log(engine.name(), 'passed both endings, saves, healing, settings')
    } finally {
      await browser.close()
    }
  }
} finally {
  await server.close()
}
