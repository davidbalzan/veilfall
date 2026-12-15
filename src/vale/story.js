import vale from './encounters/vale.json' with { type: 'json' }
import { validateEncounter } from './encounters.js'

export const { hooks, chapters, scenes, endings } = vale
export const quests = vale.battles.map(validateEncounter)
export const entries = [...scenes, ...quests]
export const talents = {
  quick: 'Starfall recharges in two rounds.',
  hunter: 'Aelira deals +3 damage to wounded foes below half health.',
  bulwark: 'Garran blocks 2 extra damage while next to an ally.',
  vanguard: 'Shield rush deals 4 extra damage.',
  sanctuary: 'Renew also grants Guard to everyone it heals.',
  tide: 'Renew recharges in two rounds.',
}
export const gear = {
  bow: { name: 'Yew longbow', slot: 'Weapon', effect: '+2 ranged damage', price: 16, place: 'Ashwick' },
  blade: { name: 'Iron falchion', slot: 'Weapon', effect: '+2 melee damage', price: 14, place: 'Ashwick' },
  cuirass: { name: 'Hide cuirass', slot: 'Armor', effect: 'Block 1 per hit', price: 18, place: 'Ashwick' },
  charm: { name: 'Ferry token', slot: 'Relic', effect: 'Potions heal 5 more', price: 8, place: 'Ashwick' },
  hook: { name: 'Crown hook', slot: 'Weapon', effect: '+4 against bosses', price: 26, place: 'Dunmere' },
  scale: {
    name: 'Fishscale',
    slot: 'Armor',
    effect: 'Block 3 below half health',
    price: 22,
    place: 'Dunmere',
  },
  eye: { name: 'Hawk’s eye', slot: 'Relic', effect: '+3 from high ground', price: 20, place: 'Dunmere' },
  thorn: { name: 'Briar knife', slot: 'Weapon', effect: '+2 against wounded foes' },
  flint: { name: 'Millstone', slot: 'Relic', effect: '+2 on the first action each round' },
  mail: { name: 'River mail', slot: 'Armor', effect: 'Block 2 in melee' },
  glass: { name: 'Echo jar', slot: 'Relic', effect: 'Renew heals 4 more when worn by Lyra' },
  maul: { name: 'Bell hammer', slot: 'Weapon', effect: '+3 against stunned foes' },
  oath: { name: 'Witness ring', slot: 'Relic', effect: '+2 skill damage' },
  coat: { name: 'Kit’s coat', slot: 'Armor', effect: 'Block 2 at a distance' },
  lamp: { name: 'Green lamp', slot: 'Relic', effect: '+2 while at full health' },
  seal: { name: 'Brass seal', slot: 'Relic', effect: 'Block 1 while guarding' },
}
const empty = () => ({ events: {}, purchases: [], worn: {} })
const record = (s) => (s.camp ??= empty())
export const result = (s, node) => s.camp?.events[node.id]
export const answer = (s, node) => node.choices?.find((c) => c.id === result(s, node))
export const known = (s, id) => Object.values(s.camp?.events ?? {}).includes(id)
export const gifted = (s, id) => scenes.some((node) => answer(s, node)?.talent === id)
export const wearing = (s, u, id) => u.ally && s.camp?.worn[id] === u.id
export const inventory = (s) => [
  ...(s.camp?.purchases ?? []),
  ...entries
    .filter((n) => result(s, n))
    .map((n) => (answer(s, n) ?? n).item)
    .filter(Boolean),
]
export const resting = (s) =>
  !s.reserve &&
  s.wins > 0 &&
  s.wins < 18 &&
  (s.phase === 'won' || (s.phase === 'party' && s.departure === true))
export const inVale = (s) => s.index < 6
export const visible = (s, node) =>
  s.wins >= node.after &&
  (node.requires ?? []).every((k) => s.camp?.events[k]) &&
  (!node.ferry || ['crossing', 'shortcut'].includes(s.journey?.reedford?.stage))
export const available = (s, node) =>
  !!node && resting(s) && inVale(s) && visible(s, node) && !result(s, node)

export function settle(s, node, id) {
  if (!entries.includes(node) || !available(s, node)) return false
  const reward = node.choices ? node.choices.find((c) => c.id === id) : node
  if (!reward || reward.id !== id) return false
  record(s).events[node.id] = id
  s.gold += reward.gold ?? reward.reward ?? 0
  return true
}
export function purchase(s, id) {
  const item = gear[id]
  if (
    !resting(s) ||
    !item?.price ||
    s.gold < item.price ||
    inventory(s).includes(id) ||
    (item.place === 'Dunmere' && s.wins < 3)
  )
    return false
  record(s).purchases.push(id)
  s.gold -= item.price
  return true
}
export function equip(s, id, hero) {
  if (!resting(s) || !inventory(s).includes(id) || ![0, 1, 2].includes(hero)) return false
  const { worn } = record(s)
  const remove = worn[id] === hero
  for (const key of Object.keys(worn))
    if (worn[key] === hero && gear[id].slot === gear[key].slot) delete worn[key]
  if (!remove) worn[id] = hero
  return true
}
export function decide(s, id) {
  if (
    s.reserve ||
    s.phase !== 'won' ||
    s.index !== 17 ||
    s.camp?.ending ||
    !endings.some((e) => e.id === id) ||
    (id === 'rewrite' && !known(s, 'vow'))
  )
    return false
  record(s).ending = id
  return true
}

// Replay prerequisites in acquisition order. Saves contain IDs only, never dialogue or effects.
export function validCamp(s) {
  const c = s.camp
  if (c === undefined) return true
  const object = (o) => !!o && Object.getPrototypeOf(o) === Object.prototype
  if (
    !object(c) ||
    !object(c.events) ||
    !object(c.worn) ||
    !Array.isArray(c.purchases) ||
    !(s.reserve ?? s).wins
  )
    return false
  const state = {
    ...s,
    index: Math.min(5, s.index),
    phase: 'won',
    wins: Math.min(6, (s.reserve ?? s).wins),
    gold: 1e6,
    camp: empty(),
    reserve: undefined,
    journey: s.reserve?.journey ?? s.journey,
  }
  for (const [key, id] of Object.entries(c.events)) {
    if (
      !settle(
        state,
        entries.find((n) => n.id === key),
        id,
      )
    )
      return false
  }
  for (const id of c.purchases) if (typeof id !== 'string' || !purchase(state, id)) return false
  for (const [key, hero] of Object.entries(c.worn)) if (!equip(state, key, hero)) return false
  if (Object.keys(c.worn).length !== Object.keys(state.camp.worn).length) return false
  if (c.ending !== undefined && !decide({ ...s, camp: state.camp }, c.ending)) return false
  return true
}

export function validateStory(data = vale) {
  const ids = new Set(),
    choices = new Set(),
    rewards = new Set()
  const ensure = (ok) => {
    if (!ok) throw Error('Invalid story definition')
  }
  const key = (id) => typeof id === 'string' && /^[a-z][a-z0-9]+$/.test(id)
  const prose = (t) => typeof t === 'string' && t.trim() && !/[<>]/.test(t)
  ensure(data.chapters.length === 18 && data.chapters.every(prose))
  const nodes = [...data.scenes, ...data.battles]
  for (const n of nodes) {
    ensure(
      key(n.id) &&
        !ids.has(n.id) &&
        Number.isInteger(n.after) &&
        n.after >= 1 &&
        n.after <= 6 &&
        prose(n.place),
    )
    ids.add(n.id)
    if (data.battles.includes(n)) validateEncounter(n)
    else
      ensure(
        prose(n.speaker) &&
          prose(n.title) &&
          prose(n.text) &&
          n.choices.length >= 2 &&
          (!n.hero || Object.hasOwn(hooks, n.hero)),
      )
    for (const c of n.choices ?? [n]) {
      ensure(key(c.id) && !choices.has(c.id))
      choices.add(c.id)
      if (c !== n)
        ensure(
          prose(c.label) &&
            prose(c.reply) &&
            (!c.talent || Object.hasOwn(talents, c.talent)) &&
            (!c.gold || (Number.isInteger(c.gold) && c.gold > 0)),
        )
      if (c.item) {
        ensure(Object.hasOwn(gear, c.item) && !gear[c.item].price && !rewards.has(c.item))
        rewards.add(c.item)
      }
    }
  }
  const reached = new Set()
  for (let i = 0; i < nodes.length; i++)
    for (const n of nodes) if ((n.requires ?? []).every((k) => reached.has(k))) reached.add(n.id)
  ensure(reached.size === nodes.length)
  return true
}
