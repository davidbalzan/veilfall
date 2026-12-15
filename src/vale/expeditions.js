import { deploy, mission } from './campaign.js'
import { quests, available, settle } from './story.js'

export function depart(s, id) {
  const quest = quests.find((q) => q.id === id)
  if (!available(s, quest)) return
  const reserve = structuredClone(s)
  const seed = Array.from(id).reduce((n, c) => (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0, s.seed)
  const { index, gold, perks, stock, camp } = s
  return deploy({ reserve, index, gold, perks, stock, camp, sideId: id }, seed, quest.terrain)
}
export function returnHome(s) {
  if (!s.reserve || !s.sideId || s.phase === 'enemy') return
  const home = structuredClone(s.reserve)
  if (s.phase === 'won' && !settle(home, mission(s), s.sideId)) return
  return home
}
