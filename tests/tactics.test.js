import { generate, stride, passable, styles, directions } from '../src/vale/terrain.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  upgradeSave,
  deploy,
  battles,
  allies,
  foes,
  act,
  targets,
  endTurn,
  enemyStep,
  train,
  buy,
  paths,
  dist,
  damageProfile,
} from '../src/vale/campaign.js'

const room = (index) => deploy({ ...fresh(0), index })
test('damage previews match the roll boundaries, terrain, guard, armor and rush', () => {
  const s = fresh(0)
  const [archer, warden, , , wolf] = s.units
  s.map.level[archer.pos] = 2
  s.map.level[wolf.pos] = 0
  wolf.hp = wolf.max = 100
  wolf.guard = true
  wolf.armor = 1
  const before = structuredClone(s)
  const preview = damageProfile(s, archer, wolf, 'attack')
  assert.deepEqual(s, before)
  const base = archer.damage + 2 - 4 - 1
  assert.deepEqual([1, 3, 4, 17, 18, 20].map(preview.damage),
    [base - 1, base - 1, base, base, base + 3, base + 3])
  assert.deepEqual([preview.min, preview.max], [base - 1, base + 3])
  const shot = act(s, 0, 'attack', wolf.pos)
  assert.equal(shot.changes[0].delta, -preview.damage(shot.roll))
  assert.match(s.log[0], /\+2 high ground · −1 armor · −4 guard/)
  const rush = damageProfile(s, warden, wolf, 'skill')
  assert.equal(rush.min, warden.damage + 3 - 1 - 5)
  const dash = act(s, 1, 'skill', wolf.pos)
  assert.equal(dash.changes.at(-1).delta, -rush.damage(dash.roll))
  wolf.armor = 50
  const blocked = damageProfile(s, archer, wolf, 'attack')
  assert.equal(blocked.min, 1)
  assert.equal(blocked.max, 1)
})
function advance(s) {
  endTurn(s)
  let steps = 0
  while (s.phase === 'enemy') {
    enemyStep(s)
    assert.ok(++steps <= s.units.length)
  }
}
test('all terrain styles have connected maps, legal spawns and reachable objectives', () => {
  // Spread the samples across the full unsigned seed range, including both endpoints.
  const sizes = new Set()
  for (const [index, b] of battles.entries()) {
    for (let sample = 0; sample < 36; sample++) {
      const seed = Math.floor((sample * 0xffffffff) / 35)
      for (let style = 0; style < styles.length; style++) {
        const map = generate(seed, index, b, style)
        const marks = [...map.starts, ...map.springs, ...map.runes]
        assert.equal(new Set(marks).size, marks.length)
        sizes.add(map.cells.length)
        assert.ok(map.cells.length >= 192 && map.cells.length <= 352)
        assert.equal(map.starts.length, 3 + b.types.length)
        const land = map.cells.filter((p) => passable(map, p))
        assert.ok(land.length >= map.cells.length * 0.6)
        const reached = new Set([map.starts[0]])
        for (const p of reached) {
          for (const d of [1, -1, stride, -stride]) if (passable(map, p + d)) reached.add(p + d)
          for (const d of directions)
            if (passable(map, p + d)) assert.ok(Math.abs(map.level[p] - map.level[p + d]) <= 1)
        }
        assert.equal(reached.size, land.length)
        for (const p of marks) assert.ok(reached.has(p))
        for (const p of map.starts.slice(0, 3)) assert.ok(map.starts.slice(3).every((q) => dist(p, q) >= 3))
      }
    }
    const s = room(index)
    advance(s)
    assert.equal(s.round, 2)
  }
  assert.ok(sizes.has(192) && sizes.has(352))
})
test('reroll changes the map, replay and save restore preserve it', () => {
  const s = room(1)
  const other = deploy(s, 1234567, 4)
  assert.notDeepEqual(s.map.terrain, other.map.terrain)
  assert.deepEqual(deploy(JSON.parse(JSON.stringify(other))).map, other.map)
  assert.deepEqual(deploy(s, 1234567, 4).map, other.map)
})
test('springs are consumed only once and higher ground adds ranged damage', () => {
  const s = room(0)
  const u = s.units[0],
    start = u.pos
  const to = targets(s, u, 'move').find((p) => dist(p, start) === 1)
  s.map.springs = [to]
  u.hp = 4
  act(s, 0, 'move', to)
  assert.equal(u.hp, 10)
  act(s, 0, 'move', start)
  u.ap = 2
  act(s, 0, 'move', to)
  assert.equal(u.hp, 10)
  const enemy = s.units[4]
  enemy.pos = targets(s, u, 'move').find((p) => dist(p, to) === 1)
  enemy.hp = enemy.max = 100
  s.map.level[u.pos] = 2
  s.map.level[enemy.pos] = 0
  const ev = act(s, 0, 'attack', enemy.pos)
  assert.equal(ev.changes[0].delta, -(u.damage + 2 + (ev.roll >= 18 ? 3 : ev.roll <= 3 ? -1 : 0)))
})
test('unreachable moves and attacks cost nothing, damage and two-action limit work', () => {
  const s = fresh(0)
  assert.equal(
    act(
      s,
      0,
      'move',
      s.map.cells.find((p) => !passable(s.map, p)),
    ),
    undefined,
  )
  assert.equal(act(s, 1, 'attack', s.units[3].pos), undefined)
  assert.equal(s.units[1].ap, 2)
  act(s, 0, 'attack', s.units[4].pos)
  assert.ok(s.units[4].hp < 9)
  act(s, 0, 'guard', s.units[0].pos)
  assert.equal(s.units[0].ap, 0)
  assert.deepEqual(targets(s, s.units[0], 'move'), [])
  advance(s)
  assert.equal(s.units[0].ap, 2)
  assert.equal(s.units[0].guard, false)
})
test('rush stuns, healing is capped and skills have cooldowns', () => {
  const s = fresh(0)
  s.units[4].hp = s.units[4].max = 20 // Survive even a critical hit.
  act(s, 1, 'skill', s.units[4].pos)
  assert.equal(s.units[4].stunned, true)
  assert.equal(s.units[1].cd, 3)
  s.units[0].hp = 15
  act(s, 2, 'skill', s.units[0].pos)
  assert.equal(s.units[0].hp, s.units[0].max)
  assert.deepEqual(targets(s, s.units[2], 'skill'), [])
  advance(s)
  assert.equal(s.units[4].stunned, false)
  assert.equal(s.units[1].cd, 2)
})
test('noncombat win paths, upgrades, potion purchase and next battle', () => {
  const s = room(1)
  s.gold = 30
  for (const [i, p] of s.runes.entries()) {
    s.units[i].pos =
      p + directions.find((d) => passable(s.map, p + d) && !s.units.some((u) => u.pos === p + d))
    act(s, i, 'move', p)
  }
  assert.equal(s.phase, 'won')
  assert.equal(buy(s), true)
  const next = train(s, 1, 'power')
  assert.equal(next.index, 2)
  assert.equal(next.potions, 3)
  assert.equal(next.units[1].damage, 8)
  const t = room(2)
  t.units[1].pos = t.runes[0]
  t.units.forEach((v) => {
    if (!v.ally) v.damage = 1
  })
  for (let i = 0; i < 3; i++) advance(t)
  assert.equal(t.phase, 'won')
})
test('a resumed enemy turn cannot award double actions or hit twice', () => {
  const s = fresh(0)
  endTurn(s)
  const event = enemyStep(s)
  const resumed = JSON.parse(JSON.stringify(s))
  assert.ok(!resumed.enemyQueue.includes(event.id))
  while (resumed.phase === 'enemy') enemyStep(resumed)
  assert.equal(resumed.round, 2)
  assert.equal(resumed.phase, 'party')
})
test('fallen party can retry without losing training', () => {
  const s = room(17)
  s.units.forEach((u) => {
    if (u.ally) u.hp = 1
  })
  for (let i = 0; i < 35 && s.phase === 'party'; i++) advance(s)
  assert.equal(s.phase, 'lost')
  assert.equal(deploy(s).units[0].hp, s.units[0].max)
})
test('a blessing lasts only for the chosen retry and cannot stack', async () => {
  const { retryWithBlessing } = await import('../src/vale/campaign.js')
  const s = room(17)
  assert.equal(retryWithBlessing(s), undefined)
  s.phase = 'lost'
  const next = retryWithBlessing(s)
  assert.equal(next.units[0].hp, s.units[0].hp + 8)
  assert.equal(next.units[1].damage, s.units[1].damage + 1)
  assert.equal(deploy(next).units[1].damage, s.units[1].damage)
})

test('legacy saves redeploy without resetting the turn, shrine progress or party', () => {
  const s = room(1)
  delete s.map
  delete s.seed
  delete s.spent
  s.runes = [8, 18]
  s.lit = [18]
  s.units[1].hp = 4
  s.units[2].cd = 2
  s.round = 4
  endTurn(s)
  s.enemyQueue.shift()
  const restored = upgradeSave(s)
  assert.equal(restored.round, 4)
  assert.equal(restored.phase, 'enemy')
  assert.deepEqual(restored.enemyQueue, s.enemyQueue)
  assert.deepEqual(restored.lit, [restored.runes[1]])
  assert.equal(restored.units[1].hp, 4)
  assert.equal(restored.units[2].cd, 2)
  assert.deepEqual(
    restored.units.map((u) => u.pos),
    restored.map.starts,
  )
  assert.equal(upgradeSave(restored), restored)
})
