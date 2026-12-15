import { entries, available, settle, equip, decide } from '../src/vale/story.js'
import { depart, returnHome } from '../src/vale/expeditions.js'
import { encode, decode } from '../src/vale/saves.js'
import { journeyFor, geography, discover } from '../src/vale/expanse.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  fresh,
  train,
  battles,
  allies,
  foes,
  targets,
  paths,
  occupant,
  act,
  endTurn,
  enemyStep,
  dist,
  buy,
  retryWithBlessing,
} from '../src/vale/campaign.js'

// Use only player actions, including training, to verify an uninterrupted run.
for (const explore of [false, true])
  test('full campaign with saves, world travel ' + (explore ? 'on' : 'off'), (t) => {
    let seed = 501
    t.mock.method(Math, 'random', () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    })
    let s = fresh(explore ? 25 : 0),
      turns = 0,
      side = 0,
      actions = 0,
      retries = 0
    const fight = (s, b) => {
      while (s.phase !== 'won') {
        if (s.phase === 'lost') {
          assert.ok(++retries <= 10, b.name)
          s = retryWithBlessing(s)
        }
        assert.ok(s.round <= 25, b.name)
        turns++
        for (const u of allies(s)) {
          while (u.ap && s.phase === 'party') {
            const options = (a) => targets(s, u, a)
            const choose = (a, p) => {
              assert.ok(act(s, u.id, a, p))
              actions++
            }
            const goal = s.runes.find((p) => !s.lit.includes(p) && !occupant(s, p))
            if (s.runes.includes(u.pos) && b.mode === 'hold' && !foes(s).length) break
            if (goal !== undefined && (options('move').includes(goal) || !foes(s).length)) {
              const route = paths(s, u, s.map.cells.length).get(goal)
              if (route) {
                choose('move', route.slice(0, u.speed).at(-1))
                continue
              }
            }
            if (!foes(s).length) break
            const injured = allies(s).sort((a, b) => a.hp - b.hp)
            if (u.id === 2 && !u.cd && injured.some((v) => v.hp <= v.max - 7)) {
              choose('skill', injured[0].pos)
              continue
            }
            if (u.hp < 6 && s.potions) {
              choose('potion', u.pos)
              continue
            }
            const type = u.id !== 2 && options('skill').length ? 'skill' : 'attack'
            const possible = foes(s).filter((v) => options(type).includes(v.pos))
            if (possible.length) {
              const best = possible.sort((a, b) => b.boss - a.boss || a.hp - b.hp)[0]
              choose(type, best.pos)
              continue
            }
            if (b.mode === 'hold' && s.runes.includes(u.pos)) break
            const near = (p) => Math.min(...foes(s).map((v) => dist(v.pos, p)))
            const p = options('move').sort((a, b) => near(a) - near(b))[0]
            if (p === undefined) break
            choose('move', p)
          }
        }
        endTurn(s)
        while (s.phase === 'enemy') enemyStep(s)
      }
      return s
    }
    for (const [index, b] of battles.entries()) {
      assert.equal(s.index, index)
      if (explore) {
        s.journey ??= journeyFor(s)
        const g = geography(s.journey.seed)
        for (let z = -index * 4; z >= -index * 4 - 2; z--)
          for (const site of g.sites(0, z)) {
            if (site.index !== undefined) continue
            s.journey.x = site.x
            s.journey.z = site.z
            discover(s, site)
            assert.equal(discover(s, site), false)
          }
      }
      s = fight(s, b)
      if (explore && index < 6) {
        if (!index) s.journey.reedford = { stage: 'shortcut', clock: 0 }
        for (let node; (node = entries.find((n) => available(s, n)));) {
          if (node.choices) {
            assert.ok(settle(s, node, node.choices[0].id))
          } else {
            const expedition = decode(encode(depart(s, node.id)))
            const victory = decode(encode(fight(expedition, node)))
            s = returnHome(victory)
            assert.equal(s.camp.events[node.id], node.id)
            assert.equal(depart(s, node.id), undefined)
            side++
          }
          if (node.id === 'orchard') assert.ok(equip(s, 'thorn', 0))
          s = decode(encode(s))
        }
        if (index === 5) assert.equal(s.camp.events.pact, 'vow')
      }
      s = decode(encode(s))
      assert.equal(s.wins, index + 1)
      if (index < battles.length - 1) {
        buy(s)
        s = train(s, index % 3, ['power', 'ward', 'power', 'vigor', 'power', 'ward'][Math.floor(index / 3)])
      }
    }
    assert.equal(side, explore ? 7 : 0)
    assert.equal(decide(s, 'rewrite'), explore)
    if (!explore) assert.ok(decide(s, 'restore'))
    assert.equal(decode(encode(s)).camp.ending, explore ? 'rewrite' : 'restore')
    t.diagnostic(JSON.stringify({ battles: s.wins, side, turns, actions, retries }))
    assert.equal(s.wins, 18)
    assert.equal(s.phase, 'won')
  })
