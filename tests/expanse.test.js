import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, deploy, battles } from '../src/vale/campaign.js'
import {
  geography,
  stream,
  discover,
  span,
  zone,
  sea,
  journeyFor,
  reach,
  limit,
} from '../src/vale/expanse.js'

test('long journeys and abrupt reversals release every region outside the active window', () => {
  const resident = new Set()
  let built = 0,
    released = 0
  const chunks = stream(
    (i, j) => {
      built++
      const id = i + ',' + j
      assert.ok(!resident.has(id))
      resident.add(id)
      assert.ok(resident.size <= 25)
      return id
    },
    (id) => {
      released++
      assert.ok(resident.delete(id))
    },
  )
  const positions = []
  for (let x = -limit; x < limit; x += span) positions.push([x, Math.sin(x * 0.04) * 128])
  positions.push([0.001, 0.001], [-0.001, -0.001], [-limit, limit], [0, 0])
  for (const [x, z] of positions) {
    chunks.center(x, z)
    chunks.pump(2)
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) assert.ok(resident.has(zone(x) + a + ',' + (zone(z) + b)))
    for (const c of chunks.live.values())
      assert.ok(Math.max(Math.abs(c.i - zone(x)), Math.abs(c.j - zone(z))) <= reach)
  }
  while (chunks.pump(1)) {}
  assert.equal(resident.size, 25)
  chunks.clear()
  assert.ok(built > 2500)
  assert.equal(built, released)
  assert.equal(resident.size, 0)
})
test('overland coordinates are repeatable and the campaign road crosses all three biomes on dry ground', () => {
  for (const seed of [0, 1, 25, 8193, 4294967295]) {
    const g = geography(seed),
      restored = geography(seed)
    for (const site of g.missions) {
      assert.equal(Math.round(g.climate(site.x, site.z)), battles[site.index].act)
      assert.ok(g.height(site.x, site.z) > sea)
      assert.ok(g.sites(zone(site.x), zone(site.z)).includes(site))
      const z = site.z + 1e-6
      assert.ok(Math.abs(g.height(site.x, z) - g.height(site.x, site.z - 1e-6)) < 0.0001)
    }
    for (let z = 0; z > -2200; z -= 2) {
      const x = g.road(z)
      assert.ok(g.height(x, z) > sea)
      assert.deepEqual(restored.sample(x, z), g.sample(x, z))
    }
    for (let i = -128; i <= 128; i++) {
      const x = span * i,
        z = i * 21
      assert.ok(Math.abs(g.height(x - 1e-6, z) - g.height(x + 1e-6, z)) < 0.0001)
      assert.deepEqual(g.sites(i, i), restored.sites(i, i))
      for (const site of g.sites(i, i)) assert.ok(g.height(site.x, site.z) > sea)
    }
  }
})
test('ruin rewards are one-time and a tactical reroll preserves the world seed and travel history', () => {
  const s = fresh(25)
  s.journey = journeyFor(s)
  const g = geography(s.seed),
    site = g.sites(-1, 0)[0]
  assert.equal(discover(s, site), false)
  Object.assign(s.journey, { x: site.x, z: site.z })
  assert.equal(discover(s, site), true)
  assert.equal(discover(s, site), false)
  assert.equal(s.gold, 2)
  const next = deploy(JSON.parse(JSON.stringify(s)), 789)
  assert.equal(next.seed, 789)
  assert.equal(next.journey.seed, 25)
  assert.deepEqual(next.journey, s.journey)
  assert.equal(discover(next, site), false)
  assert.equal(fresh(25).journey, undefined)
})
