import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh, attempt, check, available, heal, finished } from '../src/game.js'
const win = (s, id) => attempt(s, id, false, false, () => 20)
const miss = (s, id) => attempt(s, id, false, false, () => 1)

test('each route to the gate is playable and closes other paths', () => {
  for (const first of [1, 2]) {
    for (const stop of [true, false]) {
      let s = fresh()
      assert.deepEqual(available(s), [1, 2])
      assert.equal(win(s, 6), s)
      s = win(s, first)
      assert.deepEqual(available(s), [3])
      s = win(s, 3)
      assert.deepEqual(available(s), [5, 4])
      if (stop) s = win(s, 4)
      assert.equal(s.potions, stop ? 2 : 1)
      s = win(s, 5)
      assert.equal(check(s, 6).bonus, first === 2 ? 5 : 3)
      s = win(s, 6)
      assert.equal(s.at, 6)
      assert.ok(finished(s))
      assert.deepEqual(available(s), [])
    }
  }
})
test('advantage keeps the higher roll, adds gold bonus and passes on equality', () => {
  const s = fresh()
  assert.equal(check(s, 1).odds, 70)
  assert.equal(check(s, 1, true).odds, 91)
  const dice = [4, 2]
  const end = attempt(s, 1, true, true, () => dice.shift())
  assert.equal(end.at, 1)
  assert.equal(end.history[0].total, 11)
  assert.equal(end.focus, 2)
  assert.equal(end.gold, 33)
  assert.equal(s.focus, 3)
})
test('failed checks cost resources, healing caps at 20, death ends play', () => {
  let s = fresh()
  assert.equal(heal(s), s)
  s = attempt(s, 1, true, true, () => 1)
  assert.deepEqual([s.hp, s.at, s.focus, s.gold], [16, 0, 2, 13])
  s = heal(s)
  assert.deepEqual([s.hp, s.potions], [20, 0])
  for (let i = 0; i < 5; i++) s = miss(s, 1)
  assert.ok(finished(s))
  assert.equal(s.hp, 0)
  assert.equal(win(s, 1), s)
  assert.equal(heal(s), s)
})
test('insufficient funds and depleted focus cannot be spent', () => {
  const s = { ...fresh(), gold: 11, focus: 0 }
  assert.equal(attempt(s, 1, true, false), s)
  assert.equal(attempt(s, 1, false, true), s)
})
