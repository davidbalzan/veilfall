import { deploy, mission } from './campaign.js'
import { patrol } from './encounters.js'

export const resolved = (q) => q?.stage === 'crossing' || q?.stage === 'shortcut'
export function questText(s) {
  const q = s.journey?.reedford
  if (q?.stage === 'crossing')
    return 'The watch is gone. Mara reopened the ferry. Earned ' + patrol.reward + ' gold.'
  if (q?.stage === 'shortcut') return 'You found the hidden landing. The ferry can bypass the watch.'
  if (s.index >= 6) return 'The Vale chapter has ended. The river took the old crossing.'
  if (q?.stage === 'path') return 'Follow the blue lanterns west of the watch to the old landing.'
  if (q?.stage === 'tracked')
    return 'Confront the watch at Reedford after training, before spending your next campaign action.'
  return 'Meet Mara and Orrin by the ferry between the Fallen Abbey and the Briar Road.'
}
export function patrolPosition(land, clock) {
  const z = -64 + 13 * Math.cos(clock * 2 * Math.PI)
  return { x: land.road(z), z, north: clock < 0.5 }
}
export function beginPatrol(s) {
  if (
    !s.departure ||
    s.index < 1 ||
    s.index >= 6 ||
    s.phase !== 'party' ||
    !s.journey?.active ||
    s.journey.reedford?.stage !== 'tracked' ||
    s.reserve
  )
    return
  const reserve = structuredClone(s)
  return deploy(
    { reserve, camp: s.camp, index: s.index, perks: structuredClone(s.perks), gold: s.gold, stock: s.stock },
    (s.journey.seed ^ 0xb311) >>> 0,
    patrol.terrain,
  )
}
export function returnFromPatrol(s) {
  if (s.sideId || !s.reserve || s.phase === 'enemy') return
  const home = structuredClone(s.reserve)
  if (s.phase === 'won') {
    home.journey.reedford.stage = 'crossing'
    home.gold += mission(s).reward
    home.log.unshift('Reedford · Returned the ferry bell and earned ' + mission(s).reward + ' gold.')
  }
  return home
}
