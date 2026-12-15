import { validCamp, available, quests } from './story.js'
import { battles, deploy, upgradeSave } from './campaign.js'
import { geography, limit, span } from './expanse.js'
import { passable, styles } from './terrain.js'

export const key = 'veilfall.abbey.1'
export const version = 2
export const generator = 1
export const maxBytes = 4 * 1024 * 1024
const invalid = 'Invalid Veilfall campaign. The current save is unchanged.'
const fail = (message = invalid) => {
  throw new Error(message)
}
const check = (v) => {
  if (!v) fail()
}
const integer = (v, min, max) => Number.isSafeInteger(v) && v >= min && v <= max
const seed = (v) => integer(v, 0, 0xffffffff)
const flag = (v) => typeof v === 'boolean'
const unique = (list, max) => Array.isArray(list) && list.length <= max && new Set(list).size === list.length
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)

function journey(j) {
  check(j && seed(j.seed) && [j.x, j.z].every((n) => Number.isFinite(n) && Math.abs(n) <= limit))
  check(flag(j.active) && (j.between === undefined || flag(j.between)))
  const land = geography(j.seed)
  check(unique(j.found, ((limit * 2) / span) ** 2))
  for (const id of j.found) {
    check(typeof id === 'string' && /^-?\d{1,3},-?\d{1,3}$/.test(id))
    check(land.sites(...id.split(',').map(Number)).some((site) => site.id === id))
  }
  if (j.reedford) {
    check(['offered', 'tracked', 'path', 'crossing', 'shortcut'].includes(j.reedford.stage))
    check(Number.isFinite(j.reedford.clock) && j.reedford.clock >= 0 && j.reedford.clock < 1)
  }
  return j
}

// Rebuild terrain and presentation data from the rules. A save never supplies HTML,
// executable rules, character names, model URLs or its own battlefield geometry.
function restore(raw, nested = false) {
  check(raw && typeof raw === 'object')
  if (raw.version !== undefined && raw.version !== 1 && raw.version !== version)
    fail('Unsupported save version. Keep this file and try the matching release.')
  if (raw.generator !== undefined && raw.generator !== generator)
    fail('Unsupported terrain version. Keep the original save.')
  if (raw.version !== undefined) check(raw.generator === generator && raw.map)
  check(integer(raw.index, 0, battles.length - 1) && Array.isArray(raw.perks) && raw.perks.length === 3)
  for (const p of raw.perks) {
    check(
      p &&
        integer(p.power, 0, 4) &&
        integer(p.vigor, 0, 4) &&
        integer(p.ward, 0, 2) &&
        integer(p.reach, 0, 2),
    )
  }
  if (!raw.map) {
    check(Array.isArray(raw.units) && raw.units.length === 3 + battles[raw.index].types.length)
    raw = upgradeSave(raw)
  }
  check(seed(raw.seed) && integer(raw.map.kind, 0, styles.length - 1))
  check(['party', 'enemy', 'lost', 'won'].includes(raw.phase) && integer(raw.round, 1, 1e9))
  check(integer(raw.gold, 0, 1e8) && integer(raw.stock, 0, 4) && integer(raw.potions, 0, raw.stock + 2))
  check(raw.wins === raw.index + Number(raw.phase === 'won' && !raw.reserve))
  if (raw.departure !== undefined) check(flag(raw.departure))
  if (raw.sideId !== undefined) check(raw.reserve && typeof raw.sideId === 'string')
  if (raw.reserve) {
    check(!nested && !raw.journey && !raw.departure)
    raw.reserve = restore(raw.reserve, true)
    const home = raw.reserve
    check(same(home.camp, raw.camp))
    if (raw.sideId !== undefined)
      check(
        available(
          home,
          quests.find((q) => q.id === raw.sideId),
        ),
      )
    else
      check(
        home.index < 6 &&
          home.departure &&
          home.journey?.active &&
          home.journey.reedford?.stage === 'tracked',
      )
    check(
      home.index === raw.index &&
        home.gold === raw.gold &&
        home.stock === raw.stock &&
        same(home.perks, raw.perks),
    )
  }
  check(validCamp(raw))
  const s = deploy(raw, raw.seed, raw.map.kind)
  if (raw.crownBroken !== undefined) {
    check(raw.index === 5 && !raw.reserve && raw.crownBroken === true)
    s.crownBroken = true
  }
  check(same(s.map, raw.map) && same(s.runes, raw.runes))
  check(Array.isArray(raw.units) && raw.units.length === s.units.length)
  const taken = new Set()
  const blessed = raw.units[0].max === s.units[0].max + 8
  for (const u of s.units) {
    const v = raw.units[u.id]
    if (blessed && u.ally) {
      u.max += 8
      u.damage++
    }
    check(v && v.id === u.id && v.ally === u.ally && v.type === u.type && v.max === u.max)
    check(integer(v.pos, 0, 4095) && passable(s.map, v.pos) && integer(v.hp, 0, u.max))
    check(integer(v.ap, 0, u.ally ? 2 : 0) && integer(v.cd, 0, 3) && flag(v.guard) && flag(v.stunned))
    if (v.hp) {
      check(!taken.has(v.pos))
      taken.add(v.pos)
    }
    for (const k of ['hp', 'pos', 'ap', 'cd', 'guard', 'stunned']) u[k] = v[k]
  }
  check((raw.phase === 'lost') === !s.units.some((u) => u.ally && u.hp))
  check(unique(raw.enemyQueue, s.units.length - 3))
  let previous = 2
  for (const id of raw.enemyQueue) {
    check(integer(id, previous + 1, s.units.length - 1) && s.units[id].hp)
    previous = id
  }
  check(raw.phase !== 'party' || !raw.enemyQueue.length)
  check(unique(raw.spent, s.map.springs.length) && raw.spent.every((p) => s.map.springs.includes(p)))
  check(
    unique(raw.lit, s.runes.length) && raw.lit.every((p) => s.runes.includes(p)) && integer(raw.held, 0, 3),
  )
  check(
    Array.isArray(raw.log) &&
      raw.log.length <= 101 &&
      raw.log.every((line) => typeof line === 'string' && line.length <= 512),
  )
  if (raw.journey) {
    check(!raw.journey.active || raw.phase === 'party')
    s.journey = journey(raw.journey)
  }
  if (raw.departure) {
    check(
      raw.index > 0 &&
        raw.phase === 'party' &&
        raw.round === 1 &&
        s.units.slice(0, 3).every((u) => u.ap === 2),
    )
    s.departure = true
  }
  for (const k of ['phase', 'wins', 'round', 'potions', 'spent', 'held', 'lit', 'log', 'enemyQueue'])
    s[k] = raw[k]
  return s
}

export function decode(text) {
  if (typeof text !== 'string' || text.length > maxBytes) fail()
  try {
    return restore(JSON.parse(text))
  } catch (e) {
    if (e.message.startsWith('Unsupported ')) throw e
    fail()
  }
}
export const encode = (s) => JSON.stringify({ ...s, version, generator })

// Do not replace the on-disk campaign after a read failure or a failed migration.
// Import and recovery must be explicit, including when another tab has saved.
export function campaignStore(storage) {
  let last = null,
    protectedSave = false,
    problem = ''
  const backupKey = key + '.backup'
  const read = () => storage().getItem(key)
  function load() {
    try {
      last = read()
    } catch {
      protectedSave = true
      problem = 'Cannot read browser storage. Export before closing this tab.'
      return
    }
    if (last === null) return
    let s
    try {
      s = decode(last)
    } catch (e) {
      protectedSave = true
      problem = e.message + ' Playing a temporary campaign.'
      return
    }
    const original = JSON.parse(last)
    if (original.version !== version) {
      try {
        const name = original.map ? backupKey : key + '.original'
        storage().setItem(name, last)
      } catch {
        protectedSave = true
        problem = 'Migration backup failed. The original is protected. Export before closing.'
      }
    }
    return s
  }
  function write(s, replace = false) {
    if (protectedSave && !replace) return false
    const text = encode(s)
    try {
      const current = read()
      if (last !== current) {
        protectedSave = true
        problem = 'Another tab changed this save. Export this session before reloading.'
        return false
      }
      if (replace && current !== null) storage().setItem(backupKey, current)
      if (text !== current) storage().setItem(key, text)
      last = text
      protectedSave = false
      problem = ''
      return true
    } catch {
      problem = 'Cannot save in this browser. Export your campaign before closing.'
      return false
    }
  }
  return {
    load,
    write,
    get error() {
      return problem
    },
    get original() {
      return protectedSave ? last : null
    },
    backup() {
      try {
        return storage().getItem(backupKey) ?? storage().getItem(key + '.original')
      } catch {
        return null
      }
    },
  }
}
