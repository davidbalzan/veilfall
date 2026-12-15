import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, deploy, act, endTurn, enemyStep, train, battles } from '../src/vale/campaign.js'
import { campaignStore, encode, decode, key, maxBytes } from '../src/vale/saves.js'
import { journeyFor } from '../src/vale/expanse.js'

function storage(text) {
  const values = new Map([[key, text]])
  return { getItem: (name) => values.get(name) ?? null, setItem: (k, v) => values.set(k, v) }
}
test('portable files preserve partial turns, enemy queues, travel and progression', () => {
  for (let index = 0; index < battles.length; index++) {
    const s = deploy({ ...fresh(index), index, wins: index })
    act(s, 0, 'guard', s.units[0].pos)
    s.journey = journeyFor(s)
    s.journey.active = true
    assert.deepEqual(decode(encode(s)), s)
    s.journey.active = false
    endTurn(s)
    while (s.phase === 'enemy') {
      assert.deepEqual(decode(encode(s)), s)
      enemyStep(s)
    }
    assert.deepEqual(decode(encode(s)), s)
  }
})
test('unreadable, unsupported, or invalid saves cannot be overwritten by startup', () => {
  const s = fresh(11)
  for (const raw of [
    '{',
    'null',
    JSON.stringify({ ...s, version: 99 }),
    JSON.stringify({ ...s, generator: 4 }),
    'x'.repeat(maxBytes + 1),
  ]) {
    const disk = storage(raw),
      store = campaignStore(() => disk)
    assert.equal(store.load(), undefined)
    assert.equal(store.write(s), false)
    assert.equal(disk.getItem(key), raw)
    assert.ok(store.error)
  }
  for (const change of [
    (s) => (s.units[0].hp = 10000),
    (s) => (s.units[1].pos = s.units[0].pos),
    (s) => (s.enemyQueue = [99]),
    (s) => (s.units[1].type = 'dragon'),
    (s) => (s.perks[0].reach = 40),
    (s) => (s.map.level[0] = 99),
    (s) => (s.index = 22),
    (s) => (s.journey = { ...journeyFor(s), found: ['0x'] }),
  ]) {
    const copy = fresh(1)
    change(copy)
    assert.throws(() => decode(encode(copy)))
  }
})
test('migration and import preserve a backup, quota and competing tabs never discard current progress', () => {
  const s = fresh(4)
  const disk = storage(JSON.stringify(s)),
    store = campaignStore(() => disk)
  const loaded = store.load()
  assert.deepEqual(loaded, s)
  assert.equal(store.backup(), JSON.stringify(s))
  assert.ok(store.write(loaded))
  const before = disk.getItem(key)
  assert.ok(store.write(fresh(20), true))
  assert.equal(store.backup(), before)
  disk.setItem(key, encode(s))
  assert.equal(store.write(fresh(99)), false)
  assert.equal(disk.getItem(key), before)
  const blocked = campaignStore(() => {
    throw Error('disabled')
  })
  blocked.load()
  assert.equal(blocked.write(s), false)
  const full = campaignStore(() => ({
    getItem: () => before,
    setItem() {
      throw Error('quota')
    },
  }))
  full.load()
  assert.equal(full.write(fresh(9)), false)
  assert.match(full.error, /Export/)
})
