export const sites = [
  { name: 'Ember Camp', x: 222, y: 705, next: [1, 2] },
  {
    name: 'Thorn Pass',
    x: 335,
    y: 540,
    next: [3],
    skill: 'Agility',
    target: 11,
    damage: 4,
    story:
      'A wolf with eyes like coals steps onto the old road. Two more slip from the trees. Lose the pack among the crumbling arches.',
    win: 'You slip through a gap in the stones. A lost courier’s purse hangs from a thorn at the far end.',
    loss: 'The pack drives you back down the pass.',
    prize: '20 gold',
    reward: { gold: 20 },
  },
  {
    name: 'Rune Circle',
    x: 231,
    y: 405,
    next: [3],
    skill: 'Spirit',
    target: 12,
    damage: 3,
    story:
      'A blue flame traces your name on the stones, one letter at a time. Speak the last letter before the circle closes.',
    win: 'The stones answer in your own voice. Their echo will lend strength to your final spell.',
    loss: 'The circle closes. Its cold fire burns your palm.',
    prize: 'Rune blessing · +2 at the gate',
    reward: { blessing: true },
  },
  {
    name: 'Hollow Bridge',
    x: 487,
    y: 467,
    next: [5, 4],
    skill: 'Spirit',
    target: 13,
    damage: 5,
    story:
      'The king who drowned here still counts the living as they cross. Sing the lullaby his people carved into the parapet.',
    win: 'The king remembers the last verse. A silver light leads you over the river.',
    loss: 'A wave of icy water sweeps you from the bridge.',
    prize: '1 focus and 8 gold',
    reward: { focus: 1, gold: 8 },
  },
  {
    name: 'Watchtower',
    x: 771,
    y: 559,
    next: [5],
    skill: 'Agility',
    target: 12,
    damage: 3,
    story:
      'The warden left a cache beneath the broken roof. The staircase shifts under your boots. Reach the chest before the floor gives way.',
    win: 'You pull the chest free. Inside are a stoppered vial and a handful of old coins.',
    loss: 'You tumble through the rotten steps and land in the courtyard.',
    prize: '1 potion and 12 gold',
    reward: { potions: 1, gold: 12 },
  },
  {
    name: 'Ashen Rise',
    x: 634,
    y: 407,
    next: [6],
    skill: 'Agility',
    target: 14,
    damage: 5,
    story:
      'Every pulse of the gate sends a river of fire down the steps. Time the climb to the silence between heartbeats.',
    win: 'You reach the last landing. In the sudden stillness you hear something breathing.',
    loss: 'A surge of heat forces you back to shelter.',
    prize: '1 focus',
    reward: { focus: 1 },
  },
  {
    name: 'Cinder Gate',
    x: 660,
    y: 242,
    next: [],
    skill: 'Spirit',
    target: 16,
    damage: 7,
    story:
      'A dragon guards the breach, its heart bound to the fire. Call it by its forgotten name and break the bond before the valley burns.',
    win: 'The dragon folds its wings. The gate cools to black glass, and for the first time in a hundred years, snow falls on the vale.',
    loss: 'The dragon’s cry swallows your words. The breach widens.',
    prize: 'Seal the gate and save the vale',
  },
]

export const fresh = () => ({ at: 0, hp: 20, focus: 3, gold: 25, potions: 1, blessing: false, history: [] })
export const finished = (s) => !s.hp || s.at === 6
export const available = (s) => (finished(s) ? [] : sites[s.at].next)
export function check(s, id, focus = false, gold = false) {
  const { skill, target } = sites[id]
  const bonus = (skill === 'Agility' ? 4 : 3) + (id === 6 && s.blessing ? 2 : 0) + (gold ? 3 : 0)
  const miss = Math.min(1, Math.max(0, (target - bonus - 1) / 20))
  return { bonus, odds: Math.round(100 * (1 - miss ** (focus ? 2 : 1))) }
}

export function attempt(s, id, focus, gold, die = () => Math.floor(Math.random() * 20) + 1) {
  if (!available(s).includes(id) || (focus && !s.focus) || (gold && s.gold < 12)) return s
  const site = sites[id]
  const { bonus } = check(s, id, focus, gold)
  const dice = focus ? [die(), die()] : [die()]
  const total = Math.max(...dice) + bonus
  const success = total >= site.target
  const rewards = success ? site.reward || {} : {}
  const entry = { id, dice, bonus, total, success, focus, gold }
  return {
    at: success ? id : s.at,
    hp: success ? s.hp : Math.max(0, s.hp - site.damage),
    focus: Math.min(3, s.focus - Number(focus) + (rewards.focus || 0)),
    gold: s.gold - (gold ? 12 : 0) + (rewards.gold || 0),
    potions: s.potions + (rewards.potions || 0),
    blessing: s.blessing || !!rewards.blessing,
    history: [...s.history, entry],
  }
}

export function heal(s) {
  if (finished(s) || !s.potions || s.hp === 20) return s
  return { ...s, hp: Math.min(20, s.hp + 8), potions: s.potions - 1 }
}
