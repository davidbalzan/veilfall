import test from 'node:test'
import assert from 'node:assert/strict'
import { landscape, centerX, centerZ, waterline, step } from '../src/vale/landscape.js'
import { generate, styles, passable, stride } from '../src/vale/terrain.js'
import { battles } from '../src/vale/campaign.js'

test('the rendered terrain agrees with the tactical grid across styles and acts', () => {
  for (const seed of [0, 1337, 0xffffffff]) {
    for (const [index, mission] of battles.entries()) {
      const style = (index + seed) % styles.length
      const map = generate(seed, index, mission, style)
      const field = landscape(map)
      assert.ok(field.elevation.every(Number.isFinite))
      for (const p of map.cells) {
        const x = centerX(map, p),
          z = centerZ(map, p),
          y = field.surface(x, z)
        assert.equal(field.cell(x, z), p)
        if (!passable(map, p)) {
          if (map.terrain[p] === 'water') assert.ok(y < waterline)
          continue
        }
        assert.ok(y > waterline)
        // View from the normal gameplay angle and overhead.
        for (const pitch of [0.61, 1.425]) {
          const direction = {
            x: -Math.sin(0.17) * Math.cos(pitch),
            y: -Math.sin(pitch),
            z: -Math.cos(0.17) * Math.cos(pitch),
          }
          const origin = { x: x - direction.x * 19, y: y - direction.y * 19, z: z - direction.z * 19 }
          assert.equal(field.pick(origin, direction), p, JSON.stringify({ seed, index, p, pitch }))
        }
        if (!field.decks.has(p)) continue
        assert.equal(map.terrain[p], 'bridge')
        for (const d of [1, -1, stride, -stride]) {
          if (!passable(map, p + d) || field.decks.has(p + d)) continue
          const fraction = 0.76
          const u = x + (centerX(map, p + d) - x) * fraction,
            v = z + (centerZ(map, p + d) - z) * fraction
          assert.ok(field.ground(u, v) > waterline)
        }
      }
      assert.equal(field.cell(map.width * step, 0), undefined)
    }
  }
})
test('restoring the same map reproduces continuous terrain and bridges', () => {
  const map = generate(1337, 0, battles[0], 5)
  const a = landscape(map),
    b = landscape(JSON.parse(JSON.stringify(map)))
  assert.deepEqual(a.elevation, b.elevation)
  assert.deepEqual(a.decks, b.decks)
  assert.deepEqual(a.trail, b.trail)
})
