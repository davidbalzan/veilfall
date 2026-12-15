import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  train,
  act,
  deploy,
  enemyStep,
  endTurn,
  targets,
  foes,
  mission,
} from '../src/vale/campaign.js'
import { journeyFor, geography } from '../src/vale/expanse.js'
import { encode, decode } from '../src/vale/saves.js'
import { patrol, validateEncounter } from '../src/vale/encounters.js'
import { beginPatrol, returnFromPatrol, patrolPosition } from '../src/vale/reedford.js'

function start() {
  const s = train({ ...fresh(0), phase: 'won', wins: 1 }, 0, 'power')
  s.journey = { ...journeyFor(s), active: true, reedford: { stage: 'tracked', clock: 0.31 } }
  return s
}
const roundTrip = (s) => decode(encode(s))
test('patrol restores the suspended campaign on defeat, retreat, retry and reload', () => {
  const home = start()
  const battle = beginPatrol(home)
  assert.equal(mission(battle).id, patrol.id)
  assert.deepEqual(returnFromPatrol(roundTrip(battle)), home)
  for (const u of battle.units.slice(0, 3)) u.hp = 0
  battle.phase = 'lost'
  assert.deepEqual(returnFromPatrol(roundTrip(battle)), home)
  assert.deepEqual(returnFromPatrol(roundTrip(deploy(battle))), home)
  assert.deepEqual(
    patrolPosition(geography(home.seed), home.journey.reedford.clock),
    patrolPosition(geography(home.seed), roundTrip(home).journey.reedford.clock),
  )
  home.journey.active = false
  act(home, 0, 'guard', home.units[0].pos)
  home.journey.active = true
  assert.equal(beginPatrol(home), undefined)
})
test('one patrol reward, no duplicate training or mission skip, hostile or nested files rejected', () => {
  const home = start(),
    battle = beginPatrol(home)
  for (const v of foes(battle)) {
    v.hp = 0
  }
  battle.units[4].hp = 1
  const u = battle.units[0]
  battle.units[4].pos = targets(battle, u, 'move')[0]
  act(battle, 0, 'attack', battle.units[4].pos)
  assert.equal(battle.phase, 'won')
  const saved = roundTrip(battle)
  assert.equal(train(saved, 0, 'power'), undefined)
  const after = roundTrip(returnFromPatrol(saved))
  assert.equal(after.gold, home.gold + patrol.reward)
  assert.equal(after.wins, home.wins)
  assert.equal(after.index, home.index)
  assert.equal(after.journey.reedford.stage, 'crossing')
  assert.equal(beginPatrol(after), undefined)
  assert.deepEqual(returnFromPatrol(saved), after)
  saved.reserve.reserve = home
  assert.throws(() => roundTrip(saved))
  for (const bad of [
    { id: '' },
    { name: '<b>x</b>' },
    { types: ['bad'] },
    { mode: 'other' },
    { reward: 100 },
    { terrain: -1 },
  ])
    assert.throws(() => validateEncounter({ ...patrol, ...bad }))
})
