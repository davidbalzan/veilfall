import { rollPhase, dieLayout } from '../src/vale/reveal.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { dieShape, landing } from '../src/vale/d20.js'
import {
  fresh,
  deploy,
  train,
  act,
  enemyStep,
  endTurn,
  damageProfile,
  targets,
  foes,
} from '../src/vale/campaign.js'
import { encode, decode, version, campaignStore, key } from '../src/vale/saves.js'
import { depart, returnHome } from '../src/vale/expeditions.js'
import { purchase, equip, settle, entries, decide, validateStory } from '../src/vale/story.js'
import vale from '../src/vale/encounters/vale.json' with { type: 'json' }

const win = (index = 0) => ({ ...deploy({ ...fresh(0), index }), wins: index + 1, phase: 'won', gold: 100 })
test('all twenty results land upright and opposite faces sum to 21', () => {
  const { faces, geometry } = dieShape()
  assert.equal(new Set(faces.map((f) => f.value)).size, 20)
  for (const face of faces) {
    assert.equal(faces.find((f) => f.normal.dot(face.normal) < -0.9999).value, 21 - face.value)
    for (const yaw of [-1, 0.6, 3]) {
      const q = landing(face, yaw)
      assert.ok(face.normal.clone().applyQuaternion(q).y > 0.99999)
      assert.ok(
        face.tip
          .clone()
          .applyQuaternion(q)
          .distanceTo(new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw))) < 1e-5,
      )
    }
  }
  geometry.dispose()
})
test('Starfall rolls once per target and the same rolls determine damage and log', (t) => {
  const s = fresh(0),
    u = s.units[0],
    v = s.units[4],
    w = s.units[3]
  w.pos = v.pos + 1
  v.hp = v.max = w.hp = w.max = 50
  let rolls = [0.01, 0.99]
  t.mock.method(Math, 'random', () => rolls.shift())
  const ev = act(s, 0, 'skill', v.pos)
  assert.deepEqual(ev.rolls, [
    { target: 3, roll: 1 },
    { target: 4, roll: 20 },
  ])
  for (const { target, roll } of ev.rolls) {
    const victim = s.units[target]
    assert.equal(50 - victim.hp, damageProfile(s, u, victim, 'skill').damage(roll))
    assert.ok(s.log.some((line) => line.includes(victim.name + ' · d20 ' + roll)))
  }
})
test('the Vale graph rejects circular quests, unknown gear and duplicate choices', () => {
  assert.ok(validateStory())
  for (const change of [
    (d) => (d.scenes[0].requires = ['orchard']),
    (d) => (d.scenes[0].choices[0].item = 'ring'),
    (d) => (d.scenes[0].choices[0].id = 'listen'),
  ]) {
    const copy = structuredClone(vale)
    change(copy)
    assert.throws(() => validateStory(copy))
  }
})
test('new equipment and companion decisions survive travel, save, reload and a retreat', () => {
  const s = win(),
    node = entries.find((n) => n.id === 'bowl')
  assert.ok(settle(s, node, 'listen'))
  assert.equal(settle(s, node, 'follow'), false)
  assert.ok(purchase(s, 'bow'))
  assert.equal(purchase(s, 'bow'), false)
  assert.ok(equip(s, 'bow', 1))
  assert.ok(equip(s, 'bow', 0))
  assert.equal(s.gold, 84)
  const q = depart(s, 'orchard')
  assert.deepEqual(returnHome(decode(encode(q))), s)
  assert.equal(depart(s, 'crypt'), undefined)
  for (const change of [
    (q) => (q.camp.events.bowl = 'fake'),
    (q) => (q.sideId = 'crypt'),
    (q) => q.reserve.camp.purchases.push('blade'),
    (q) => (q.sideId = 'unknown'),
  ]) {
    const bad = structuredClone(q)
    change(bad)
    assert.throws(() => decode(encode(bad)))
  }
  for (const change of [
    (c) => c.purchases.push('thorn'),
    (c) => (c.worn.coat = 1),
    (c) => (c.events.trail = 'carry'),
    (c) => (c.ending = 'rewrite'),
    (c) => c.purchases.push('bow'),
  ]) {
    const bad = structuredClone(s)
    change(bad.camp)
    assert.throws(() => decode(encode(bad)))
  }
  const next = train(s, 1, 'vigor')
  const [u, , , v] = next.units
  const preview = () => damageProfile(next, u, v, 'attack').max
  const geared = preview()
  equip(next, 'bow', 0)
  assert.equal(preview(), geared - 2)
  act(next, 0, 'guard', u.pos)
  assert.equal(equip(next, 'bow', 0), false)
})
test('format 1 saves are backed up and format 2 retains the ending', () => {
  const raw = JSON.stringify({ ...win(17), version: 1, generator: 1 })
  const disk = new Map([[key, raw]])
  const store = campaignStore(() => ({ getItem: (k) => disk.get(k), setItem: (k, v) => disk.set(k, v) }))
  const s = store.load()
  assert.equal(store.backup(), raw)
  assert.equal(decide(s, 'rewrite'), false)
  assert.ok(decide(s, 'break'))
  assert.ok(store.write(s))
  assert.equal(JSON.parse(disk.get(key)).version, version)
  assert.equal(decide(store.load(), 'restore'), false)
})
test('empty boards still require shrine and defence objectives', () => {
  for (const index of [1, 2]) {
    const s = deploy({ ...fresh(0), index })
    for (const v of foes(s)) v.hp = 0
    act(s, 0, 'guard', s.units[0].pos)
    endTurn(s)
    enemyStep(s)
    assert.equal(s.phase, 'party')
    assert.equal(s.wins, index)
  }
})
test('the king shatters his crown exactly once, including across a reload', () => {
  let s = deploy({ ...fresh(3), index: 5 })
  const spot = targets(s, s.units[0], 'move')[0]
  s.units[3].pos = spot
  s.units[3].hp = 1
  assert.ok(targets(s, s.units[0], 'attack').includes(spot))
  act(s, 0, 'attack', spot)
  assert.equal(s.phase, 'party')
  assert.equal(s.crownBroken, true)
  s = decode(encode(s))
  s.units[3].hp = 1
  act(s, 0, 'attack', spot)
  assert.equal(s.phase, 'won')
  assert.equal(s.wins, 6)
})

test('the roll, glow, lift and two-second result precede the attack', () => {
  const phases = [0, 0.9, 1.3, 1.9, 3.98, 4.2, 4.4].map((t) => rollPhase(t))
  assert.deepEqual(
    phases.map((p) => p.phase),
    ['roll', 'glow', 'lift', 'result', 'result', 'release', 'attack'],
  )
  assert.equal(phases[1].t, 1)
  assert.ok(phases[1].glow > 0)
  assert.equal(phases[1].lift, 0)
  assert.equal(phases[3].focus, 1)
  assert.equal(phases.at(-1).focus, 0)
})
test('close-ups fit portrait, landscape and desktop views for up to six rolls', () => {
  for (const [w, h] of [
    [320, 568],
    [667, 375],
    [390, 844],
    [1280, 800],
    [1024, 768],
  ]) {
    for (let n = 1; n <= 6; n++) {
      const dice = Array.from({ length: n }, (_, i) => dieLayout(w, h, n, i))
      for (const d of dice) {
        assert.ok(d.x > d.radius && w - d.x > d.radius && d.y > d.radius && h - d.y > d.radius * 1.32 + 32)
        for (const other of dice)
          if (d !== other) assert.ok(Math.hypot(d.x - other.x, d.y - other.y) > 2 * d.radius)
      }
    }
  }
})
