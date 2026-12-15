import { quests, wearing, gifted, known } from './story.js'
import { patrol } from './encounters.js'
import { generate, newSeed, dist, directions, canStep } from './terrain.js'
export { dist } from './terrain.js'
export const acts = ['The Hollow Vale', 'The White March', 'The Cinder Throne']
export const battles = [
  [
    'The Fallen Abbey',
    'clear',
    'bone wolf bone',
    'The bells rang beneath the abbey floor. Then the old watch climbed out of their tombs. Clear the cloister before the village wakes.',
  ],
  [
    'The Briar Road',
    'seals',
    'wolf wolf bone shade',
    'Someone has been leaving a trail of cut briars. Kindle the two road shrines to reveal the passage through the thorns.',
  ],
  [
    'Whispering Stones',
    'hold',
    'shade bone wolf bone',
    'The last bell keeper needs time to open a hidden stair. Keep a hero on the central rune at the end of three rounds.',
  ],
  [
    'Halls of Rain',
    'hunt',
    'troll bone bone shade',
    'A stoneborn giant carries the clapper from the great bell. Bring it down to silence the dead.',
  ],
  [
    'The Sunken Choir',
    'clear',
    'lich shade bone wolf wolf',
    'The choir sings with borrowed voices. Free the names of the drowned from their master.',
  ],
  [
    'Keeper of the Vale',
    'hunt',
    'lich troll bone bone shade',
    'The false king holds the mountain pass. End his vigil and take the key to the north.',
  ],
  [
    'First Snow',
    'seals',
    'golem wolf wolf shade',
    'Blue sparks under the snow mark a buried aqueduct. Wake both shrines to turn the old waterwheels.',
  ],
  [
    'The Silent Steps',
    'clear',
    'shade shade troll bone wolf',
    'An arrow carries a warning from the silver court. The pass is closed, even to the living.',
  ],
  [
    'Frostwatch',
    'hold',
    'golem lich wolf wolf shade',
    'The court has promised safe passage if the beacon survives the night. Hold its rune while the flame catches.',
  ],
  [
    'A Debt of Ice',
    'hunt',
    'golem golem wolf shade shade',
    'The oldest sentinel keeps the court’s oaths in a hollow of its chest. Break the binding on its heart.',
  ],
  [
    'The Glass Chapel',
    'seals',
    'lich troll shade bone wolf',
    'Through the ice you hear a dragon calling for help. Two shrines keep its voice from reaching the valley.',
  ],
  [
    'The Winter Regent',
    'hunt',
    'demon lich golem wolf shade',
    'At the summit, the regent sheds her borrowed skin. Unmask the thing that signed the winter pact.',
  ],
  [
    'Ember Crossing',
    'clear',
    'demon bone bone shade troll',
    'Below the glacier, the old city still burns. Scatter the regent’s last procession and find the furnace.',
  ],
  [
    'Kiln of Names',
    'hold',
    'demon wolf wolf lich bone',
    'A thousand names curl in the smoke. Shield the word of release until the kiln gives it form.',
  ],
  [
    'The Black Stair',
    'seals',
    'golem demon shade shade wolf',
    'With every step, a memory burns away. Bind your names to the stair before the fire takes them all.',
  ],
  [
    'The Last Witness',
    'hunt',
    'lich demon bone troll shade',
    'The bell keeper has betrayed you. Cut the last thread between his new crown and the dead of Hollow Vale.',
  ],
  [
    'The Ninefold Door',
    'clear',
    'golem lich shade demon bone wolf',
    'Nine great locks turn at once. The gate opens, and every shadow cast by the furnace turns to face you.',
  ],
  [
    'Heart of Cinders',
    'hunt',
    'dragon demon lich golem shade',
    'The dragon is chained to the breach. Shatter its burning shell and speak the word of release to seal the Cinder Gate.',
  ],
].map(([name, mode, types, story], i) => ({
  name,
  mode,
  types: types.split(' '),
  story,
  act: Math.floor(i / 6),
}))

export const heroes = ['ranger', 'guard', 'seer']
export const profiles = {
  ranger: [
    'Aelira',
    'Ranger',
    17,
    5,
    4,
    3,
    'Starfall',
    'Burst for full damage within one tile of the target.',
  ],
  guard: [
    'Garran',
    'Warden',
    25,
    7,
    1,
    3,
    'Shield rush',
    'Dash beside a foe, deal +3 damage and stun it for one turn.',
  ],
  seer: [
    'Lyra',
    'Oracle',
    16,
    4,
    4,
    3,
    'Renew',
    'Restore 8 health plus your power bonus to allies within two tiles of the target.',
  ],
  bone: ['Hollow knight', 'Melee', 12, 4, 1, 2],
  wolf: ['Duskfang', 'Hunter', 9, 3, 1, 3],
  shade: ['Night envoy', 'Marksman', 11, 4, 3, 2],
  troll: ['Cave troll', 'Brute', 23, 6, 1, 2],
  lich: ['Grave cantor', 'Caster', 15, 5, 4, 2],
  demon: ['Ash fiend', 'Brute', 21, 6, 1, 2],
  golem: ['Sentinel', 'Guardian', 26, 5, 1, 2],
  dragon: ['Veyr', 'Dragon', 46, 8, 3, 2],
}
export const skills = {
  power: ['Ember sigil', '+1 damage and healing'],
  vigor: ['Oakheart', '+4 maximum health'],
  reach: ['Windstep', '+1 movement range'],
  ward: ['Frost veil', 'Block 1 more damage each hit'],
}
export const allies = (s) => s.units.filter((u) => u.hp > 0 && u.ally)
export const foes = (s) => s.units.filter((u) => u.hp > 0 && !u.ally)
export const occupant = (s, pos) => s.units.find((u) => u.hp > 0 && u.pos === pos)
export const mission = (s) =>
  s.sideId ? quests.find((q) => q.id === s.sideId) : s.reserve ? patrol : battles[s.index]
const isKing = (s) => s.index === 5 && !s.reserve
export const healing = (s) => 8 + s.perks[2].power + (wearing(s, s.units[2], 'glass') ? 4 : 0)
export const objective = (s) =>
  ({
    clear: 'Defeat all enemies · ' + foes(s).length + ' left',
    seals: 'Light both shrines · ' + s.lit.length + ' / 2',
    hunt: isKing(s)
      ? s.crownBroken
        ? known(s, 'discord')
          ? 'Uncrowned · Echo silenced'
          : 'Uncrowned · Spread out'
        : 'Break the king’s crown'
      : 'Defeat ' + s.units[3].name,
    hold: 'Hold the central rune · ' + s.held + ' / 3',
  })[mission(s).mode]

export function fresh(seed = newSeed()) {
  return deploy({
    seed,
    index: 0,
    perks: heroes.map(() => ({ power: 0, vigor: 0, reach: 0, ward: 0 })),
    gold: 0,
    stock: 0,
    wins: 0,
  })
}
function unit(type, pos, id, index, perk = {}, battle) {
  const [name, role, hp, damage, range, speed] = profiles[type]
  const ally = id < 3,
    boss = id === 3 && battle.mode === 'hunt'
  const max = ally
    ? hp + perk.vigor * 4 + Math.floor(index * 0.58)
    : Math.round((hp + index * 0.8) * (boss ? 1.65 : 1))
  return {
    type,
    pos,
    id,
    name,
    role,
    ally,
    boss,
    hp: max,
    max,
    range,
    ap: ally ? 2 : 0,
    cd: 0,
    stunned: false,
    guard: false,
    damage: damage + (ally ? perk.power : Math.floor(index / 5)),
    armor: ally ? perk.ward : 0,
    speed: speed + (ally ? 1 : 0) + (perk.reach || 0),
  }
}
export function deploy(
  s,
  seed = s.seed ?? newSeed(),
  kind = s.map?.index === s.index ? s.map.kind : undefined,
) {
  const { index, perks, gold, stock } = s
  const b = mission(s)
  const map = generate(seed, index, b, kind)
  const units = [...heroes, ...b.types].map((t, i) => unit(t, map.starts[i], i, index, perks[i], b))
  if (isKing(s)) units[3].name = 'King Osric'
  return {
    ...(s.camp ? { camp: s.camp } : {}),
    ...(s.sideId ? { sideId: s.sideId } : {}),
    seed,
    ...(s.journey ? { journey: s.journey } : {}),
    map,
    spent: [],
    index,
    perks,
    gold,
    stock,
    wins: index,
    ...(s.reserve ? { reserve: s.reserve } : {}),
    units,
    phase: 'party',
    round: 1,
    potions: 2 + stock,
    lit: [],
    held: 0,
    runes: map.runes,
    log: [b.name + ' • Round 1'],
    enemyQueue: [],
  }
}
export function retryWithBlessing(s) {
  if (s.phase !== 'lost') return
  const next = deploy(s)
  for (const u of allies(next)) {
    u.hp += 8
    u.max += 8
    u.damage += 1
  }
  next.log.unshift('Abbey blessing · +8 health and +1 damage for this battle')
  return next
}
export function paths(s, u, steps = u.speed) {
  const routes = new Map([[u.pos, []]])
  const occupied = new Set(s.units.filter((v) => v.hp).map((v) => v.pos))
  for (const [from, path] of routes) {
    if (path.length >= steps) continue
    for (const d of directions) {
      const to = from + d
      if (routes.has(to) || occupied.has(to) || !canStep(s.map, from, d)) continue
      routes.set(to, [...path, to])
    }
  }
  routes.delete(u.pos)
  return routes
}
function dashRoute(s, u, target) {
  if (dist(u.pos, target) === 1) return []
  return [...paths(s, u, 3)].find(([p]) => dist(p, target) === 1)?.[1]
}
export function targets(s, u, mode) {
  if (
    !['move', 'skill', 'attack', 'potion', 'guard'].includes(mode) ||
    !u?.ally ||
    !u.ap ||
    !u.hp ||
    s.phase !== 'party'
  )
    return []
  if (mode === 'move') return [...paths(s, u).keys()]
  if (mode === 'guard') return u.guard ? [] : [u.pos]
  if (mode === 'potion') return s.potions && u.hp < u.max ? [u.pos] : []
  if (mode === 'skill') {
    if (u.cd) return []
    if (u.type === 'seer') return allies(s).map((v) => v.pos)
    if (u.type === 'guard')
      return foes(s)
        .filter((v) => dashRoute(s, u, v.pos))
        .map((v) => v.pos)
  }
  return foes(s)
    .filter((v) => dist(v.pos, u.pos) <= u.range)
    .map((v) => v.pos)
}
function log(s, line) {
  s.log = [line, ...s.log].slice(0, 100)
}
function check(s) {
  if (!allies(s).length) s.phase = 'lost'
  else if (
    (mission(s).mode === 'clear' && !foes(s).length) ||
    (mission(s).mode === 'seals' && s.lit.length === 2) ||
    (mission(s).mode === 'hold' && s.held >= 3) ||
    (mission(s).mode === 'hunt' && !s.units[3].hp)
  ) {
    s.phase = 'won'
    if (s.reserve) return
    s.gold += 10 + allies(s).length * 2
    s.wins = s.index + 1
  }
}
function resolve(s, ev, v, amount) {
  const old = v.hp
  v.hp = Math.max(0, Math.min(v.max, old + amount))
  if (isKing(s) && v.boss && !v.hp && !s.crownBroken) {
    s.crownBroken = true
    v.hp = Math.ceil(v.max / 2)
    log(
      s,
      known(s, 'discord')
        ? 'The village bell silences Osric’s echo.'
        : 'Crown shattered · Osric’s echo strikes adjacent heroes. Spread out!',
    )
  }
  ev.changes.push({ id: v.id, delta: v.hp - old })
  log(
    s,
    v.name + (amount > 0 ? ' heals ' : ' loses ') + Math.abs(v.hp - old) + ' HP' + (v.hp ? '' : ' · Fallen'),
  )
}
export function heightBonus(s, u, p) {
  return u.range > 1 && s.map.level[u.pos] > s.map.level[p] ? 2 : 0
}
// Both the preview and the actual roll use the same modifiers. Previewing
// never consumes a die roll, even when comparing several targets.
export function damageProfile(s, u, v, mode, ap = u.ap) {
  const high = heightBonus(s, u, v.pos)
  const rush = mode === 'skill' && u.type === 'guard' ? 3 : 0
  const block = v.guard ? 4 : 0
  const effects = []
  const bonus = (test, value, name) => {
    if (test) effects.push([value, name])
  }
  const gap = dist(u.pos, v.pos)
  const armed = (id) => wearing(s, u, id),
    clad = (id) => wearing(s, v, id)
  bonus(armed('bow') && u.range > 1, 2, 'longbow')
  bonus(armed('blade') && u.range === 1, 2, 'falchion')
  bonus(armed('hook') && v.boss, 4, 'crown hook')
  bonus(armed('eye') && high, 3, 'hawk’s eye')
  bonus(armed('thorn') && v.hp < v.max, 2, 'briar knife')
  bonus(armed('flint') && ap === 2, 2, 'millstone')
  bonus(armed('maul') && v.stunned, 3, 'hammer')
  bonus(armed('oath') && mode === 'skill', 2, 'witness ring')
  bonus(armed('lamp') && u.hp === u.max, 2, 'lamp')
  bonus(clad('cuirass'), -1, 'hide')
  bonus(clad('scale') && v.hp * 2 < v.max, -3, 'fishscale')
  bonus(clad('mail') && gap === 1, -2, 'river mail')
  bonus(clad('coat') && gap > 1, -2, 'coat')
  bonus(clad('seal') && v.guard, -1, 'seal')
  bonus(u.type === 'ranger' && gifted(s, 'hunter') && v.hp * 2 < v.max, 3, 'hunter')
  bonus(rush && gifted(s, 'vanguard'), 4, 'vanguard')
  bonus(
    v.type === 'guard' && gifted(s, 'bulwark') && allies(s).some((a) => dist(a.pos, v.pos) === 1),
    -2,
    'bulwark',
  )
  bonus(
    u.type === 'wolf' && foes(s).some((w) => w !== u && w.type === 'wolf' && dist(w.pos, v.pos) === 1),
    2,
    'pack',
  )
  const base = u.damage + high + rush - v.armor - block + effects.reduce((sum, [amount]) => sum + amount, 0)
  const damage = (roll) => Math.max(1, base + (roll >= 18 ? 3 : roll <= 3 ? -1 : 0))
  const modifiers = [
    ...effects.map(([n, name]) => (n > 0 ? '+' : '') + n + ' ' + name),
    high && '+2 high ground',
    rush && '+3 rush',
    v.armor && '−' + v.armor + ' armor',
    block && '−4 guard',
  ].filter(Boolean)
  return { min: damage(1), max: damage(20), damage, modifiers }
}
function hit(s, ev, u, v) {
  const profile = damageProfile(s, u, v, ev.mode, u.ap + 1)
  const roll = 1 + Math.floor(Math.random() * 20)
  ev.roll = roll
  ev.rolls ??= []
  ev.rolls.push({ target: v.id, roll })
  resolve(s, ev, v, -profile.damage(roll))
  log(
    s,
    [u.name + ' → ' + v.name, 'd20 ' + roll + (roll >= 18 ? ' · Critical' : ''), ...profile.modifiers].join(
      ' · ',
    ),
  )
}
function claim(s, u, ev) {
  if (s.map.springs.includes(u.pos) && !s.spent.includes(u.pos)) {
    s.spent.push(u.pos)
    resolve(s, ev, u, 6)
    log(s, u.name + ' drank from a spring.')
  }
  if (mission(s).mode === 'seals' && s.runes.includes(u.pos) && !s.lit.includes(u.pos)) {
    s.lit.push(u.pos)
    log(s, u.name + ' lit a shrine.')
  }
}
export function act(s, id, mode, pos) {
  const u = s.units[id]
  if (!targets(s, u, mode).includes(pos)) return
  const v = occupant(s, pos)
  const ev = { id, mode, pos, changes: [], path: [] }
  delete s.departure
  u.ap--
  if (mode === 'move') {
    ev.path = paths(s, u).get(pos)
    u.pos = pos
    claim(s, u, ev)
  } else if (mode === 'guard') {
    u.guard = true
    log(s, u.name + ' braces for impact.')
  } else if (mode === 'potion') {
    s.potions--
    resolve(s, ev, u, wearing(s, u, 'charm') ? 15 : 10)
  } else if (mode === 'attack') hit(s, ev, u, v)
  else if (mode === 'skill') {
    u.cd = (u.type === 'ranger' && gifted(s, 'quick')) || (u.type === 'seer' && gifted(s, 'tide')) ? 2 : 3
    if (u.type === 'guard') {
      ev.path = dashRoute(s, u, pos)
      if (ev.path.length) u.pos = ev.path.at(-1)
      claim(s, u, ev)
      hit(s, ev, u, v)
      v.stunned = v.hp > 0
    } else if (u.type === 'ranger') {
      for (const w of foes(s)) if (dist(w.pos, pos) <= 1) hit(s, ev, u, w)
    } else {
      for (const w of allies(s))
        if (dist(w.pos, pos) <= 2) {
          resolve(s, ev, w, healing(s))
          if (gifted(s, 'sanctuary')) w.guard = true
        }
    }
  }
  check(s)
  return ev
}
export function endTurn(s) {
  if (s.phase !== 'party') return
  delete s.departure
  s.phase = 'enemy'
  s.enemyQueue = foes(s).map((u) => u.id)
}
export function enemyStep(s) {
  if (s.phase !== 'enemy') return
  if (!s.enemyQueue.length) {
    if (mission(s).mode === 'hold' && occupant(s, s.runes[0])?.ally) s.held++
    check(s)
    if (s.phase !== 'enemy') return
    s.round++
    for (const u of allies(s)) {
      u.ap = 2
      u.cd = Math.max(0, u.cd - 1)
      u.guard = false
    }
    s.phase = 'party'
    log(s, 'Round ' + s.round)
    return
  }
  const id = s.enemyQueue.shift(),
    u = s.units[id]
  const ev = { id, mode: 'enemy', path: [], changes: [], pos: u.pos }
  if (u.stunned) {
    u.stunned = false
    log(s, u.name + ' is stunned.')
    return ev
  }
  if (u.type === 'lich' && !u.boss && s.round % 2 === 0) {
    const patient = foes(s)
      .filter((w) => w !== u && w.hp <= w.max - 5 && dist(u.pos, w.pos) <= 4)
      .sort((a, b) => a.hp - b.hp)[0]
    if (patient) {
      ev.pos = patient.pos
      resolve(s, ev, patient, 5)
      log(s, 'Grave cantor · Mending hymn')
      return ev
    }
  }
  const routes = paths(s, u, s.map.cells.length)
  const plans = allies(s)
    .map((target) => {
      const route =
        dist(u.pos, target.pos) <= u.range
          ? []
          : [...routes].find(([p]) => dist(p, target.pos) <= u.range)?.[1]
      return { target, route }
    })
    .filter((p) => p.route)
    .sort((a, b) => a.route.length - b.route.length || a.target.hp - b.target.hp)
  if (!plans.length) return ev
  const { target, route } = plans[0]
  ev.path = route.slice(0, u.speed)
  if (ev.path.length) u.pos = ev.path.at(-1)
  ev.pos = target.pos
  if (dist(u.pos, target.pos) <= u.range) {
    hit(s, ev, u, target)
    if (u.boss && s.crownBroken && !known(s, 'discord')) {
      for (const other of allies(s))
        if (dist(other.pos, target.pos) === 1) resolve(s, ev, other, other.guard ? -1 : -4)
    }
  }
  check(s)
  return ev
}
export function train(s, hero, key) {
  if (s.reserve || s.phase !== 'won' || s.index === battles.length - 1 || !skills[key] || !s.perks[hero])
    return
  const cap = { power: 4, vigor: 4, reach: 2, ward: 2 }
  if (s.perks[hero][key] >= cap[key]) return
  s.perks[hero][key]++
  s.index++
  return { ...deploy(s), departure: true }
}
export function buy(s) {
  if (s.reserve || s.phase !== 'won' || s.gold < 30 || s.stock >= 4) return false
  s.gold -= 30
  s.stock++
  return true
}

// Old 7×6 coordinates have no equivalent on generated terrain. Redeploy
// the units but preserve the turn, combat state and pending rewards.
export function upgradeSave(s) {
  if (s.map) return s
  const next = deploy(s)
  const units = s.units.map((u, i) => ({ ...u, pos: next.map.starts[i], speed: next.units[i].speed }))
  const lit = s.lit.map((p) => next.runes[s.runes.indexOf(p)]).filter((p) => p !== undefined)
  return {
    ...s,
    units,
    lit,
    runes: next.runes,
    seed: next.seed,
    map: next.map,
    spent: [],
    log: ['The battlefield has expanded. Your party has regrouped.', ...s.log],
  }
}
