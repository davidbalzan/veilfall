import test from 'node:test'
import assert from 'node:assert/strict'
import { graphicsController } from '../src/vale/graphics.js'

function display(saved) {
  const writes = []
  const graphics = graphicsController(saved, (data) => writes.push(data))
  graphics.resize(390, 844, 3)
  let time = 0
  function run(ms, count) {
    for (let n = 0; n < count; n++) graphics.sample((time += ms))
  }
  return { graphics, run, writes }
}

test('Auto probes the actual scene, verifies an intermediate scale and restores it after rotation', () => {
  const { graphics, run, writes } = display()
  assert.equal(graphics.mode, 'Auto')
  assert.equal(graphics.ratio, 1.5)
  run(17, 66)
  assert.equal(graphics.ratio, 2)
  run(26, 46)
  assert.equal(graphics.ratio, 1.75)
  assert.equal(writes.length, 0)
  run(20, 57)
  assert.equal(graphics.calibrating, false)
  assert.equal(writes.length, 1)
  const restored = display(writes[0]).graphics
  restored.resize(844, 390, 3)
  assert.equal(restored.ratio, 1.75)
  assert.equal(restored.calibrating, false)
  restored.resize(844, 390, 1)
  assert.equal(restored.calibrating, true)
  assert.equal(restored.ratio, 1)
})

test('temporary load reduces quality and sustained recovery restores the saved ceiling', () => {
  const { graphics, run, writes } = display()
  run(17, 210)
  assert.equal(graphics.ratio, 3)
  run(33, 70)
  assert.equal(graphics.ratio, 2)
  run(17, 300)
  assert.equal(graphics.ratio, 2)
  run(17, 410)
  assert.equal(graphics.ratio, 3)
  assert.equal(writes.length, 1)
})

test('failed probes settle and a manual override stays fixed until recalibration', () => {
  const { graphics, run, writes } = display({ mode: 'invalid', result: {} })
  run(50, 90)
  assert.equal(graphics.ratio, 1)
  assert.equal(graphics.calibrating, false)
  graphics.choose('High')
  run(40, 100)
  assert.equal(graphics.ratio, 2)
  const restored = display(writes.at(-1)).graphics
  assert.equal(restored.mode, 'High')
  restored.choose('Auto', true)
  assert.equal(restored.calibrating, true)
  assert.equal(restored.ratio, 1.5)
})

test('loading and pauses do not count as slow frames, and buffers respect pixel limits', () => {
  const { graphics, run, writes } = display()
  run(17, 40)
  graphics.reset()
  run(3000, 1)
  run(17, 40)
  assert.equal(graphics.ratio, 1.5)
  assert.equal(writes.length, 0)
  graphics.choose('Ultra')
  graphics.resize(3840, 2160, 2)
  assert.ok(3840 * 2160 * graphics.ratio ** 2 <= 4200001)
})

test('manual frame caps retain fractional deadlines on 60 Hz and 120 Hz displays', () => {
  const { graphics } = display()
  for (const hz of [60, 120]) {
    for (const [mode, fps] of [
      ['Performance', 30],
      ['Balanced', 45],
      ['High', 60],
    ]) {
      graphics.choose(mode)
      let count = 0
      for (let n = 0; n < hz; n++) if (graphics.due((n * 1000) / hz, false)) count++
      assert.equal(count, fps)
    }
  }
})

test('very slow visible frames still finish calibration', () => {
  const { graphics, run } = display()
  run(650, 20)
  assert.equal(graphics.calibrating, false)
  assert.equal(graphics.ratio, 1)
})
