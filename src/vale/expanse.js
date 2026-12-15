import { random } from './terrain.js'
import { battles } from './campaign.js'

// World coordinates are independent of the tactical board's tile IDs.
export const span = 32
export const resolution = 40
export const limit = 8192
export const reach = 2
export const sea = -0.19
export const clampWorld = (x) => Math.max(-limit, Math.min(limit, x))
export const zone = (n) => Math.floor(n / span)
const mix = (a, b, t) => a + (b - a) * t
const curve = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const prefixes = [
  'Wren',
  'Moon',
  'Bright',
  'Dusk',
  'Ash',
  'Storm',
  'Thorn',
  'Wild',
  'Hollow',
  'Silver',
  'Gold',
  'Mist',
  'Crow',
  'Iron',
  'Ember',
  'Star',
]
const suffixes = [
  'watch',
  'mere',
  'cross',
  'spire',
  'fall',
  'reach',
  'haven',
  'rest',
  'hold',
  'gate',
  'barrow',
  'stone',
  'well',
  'brook',
  'hollow',
  'vale',
]
export function hash(seed, x, z) {
  let n = (seed ^ 0x6a09e667) + Math.imul(x, 0x1f123bb5) + Math.imul(z, 0x5f356495)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return (n ^ (n >>> 16)) >>> 0
}

export function geography(seed) {
  const phase = (seed % 913) * 0.13
  const noise = (x, z) => {
    const a = Math.floor(x),
      b = Math.floor(z),
      u = curve(x - a),
      v = curve(z - b)
    return (
      mix(
        mix(hash(seed, a, b), hash(seed, a + 1, b), u),
        mix(hash(seed, a, b + 1), hash(seed, a + 1, b + 1), u),
        v,
      ) /
        2147483648 -
      1
    )
  }
  const road = (z) => 9 * Math.sin(z * 0.039 + phase) + 14 * Math.sin(z * 0.012 + phase * 0.7)
  const town = { x: road(-59) + 1, z: -59, name: 'Reedford', quest: true }
  const landing = { x: road(-64) - 19, z: -69, name: 'Old landing', quest: true }
  const roadDistance = (x, z) => Math.abs(x - road(z))
  // One campaign landmark every four regions. The road always connects them.
  const missions = battles.map((b, i) => {
    const z = -i * span * 4
    return {
      id: 'mission-' + i,
      index: i,
      x: road(z) + 6,
      z,
      name: b.name,
      model: ['abbey', 'tower', 'keep'][b.act],
    }
  })
  function generateLandmark(i, j) {
    const rng = random(hash(seed ^ 873, i, j))
    if (rng() < 0.54) return
    const x = (i + 0.18 + rng() * 0.64) * span,
      z = (j + 0.18 + rng() * 0.64) * span
    if (roadDistance(x, z) < 6 || missions.some((s) => Math.hypot(s.x - x, s.z - z) < 12)) return
    const name = prefixes[Math.floor(rng() * 16)] + suffixes[Math.floor(rng() * 16)]
    const model = ['arch', 'idol', 'tower', 'column'][Math.floor(rng() * 4)]
    if (Math.abs(x) > limit || Math.abs(z) > limit) return
    return { name, x, z, id: i + ',' + j, model }
  }
  // The optional site's influence fits entirely inside its home chunk.
  // A fixed-size lookup also bounds memory while traversing the world.
  const locations = new Array(128)
  function landmark(i, j) {
    const slot = (i + 17 * j) & 127
    let c = locations[slot]
    if (!c || c.i !== i || c.j !== j) c = locations[slot] = { i, j, site: generateLandmark(i, j) }
    return c.site
  }
  function sites(i, j) {
    const list = missions.filter((s) => zone(s.x) === i && zone(s.z) === j)
    const extra = landmark(i, j)
    if (extra) list.push(extra)
    return list
  }
  const climate = (x, z) => {
    const band = -z + Math.abs(x) * 0.68 + noise(x * 0.007, z * 0.007) * 46
    const v = (((band + 72) % 2560) + 2560) % 2560
    return curve((v - 728) / 94) + curve((v - 1496) / 94) - 2 * curve((v - 2300) / 152)
  }
  // Position in world space determines every sample, including the shared
  // vertices on chunk edges. The road flattens hills and has shallow fords.
  function sample(x, z) {
    const broad = noise(x * 0.015, z * 0.015)
    const mid = noise(x * 0.052, z * 0.052)
    const fine = noise(x * 0.163, z * 0.163)
    const d = roadDistance(x, z)
    const lane = 1 - curve((d - 1.05 + fine * 0.55) / 1.44)
    const side =
      1 -
      curve(
        (Math.abs(Math.sin(z * 0.042 + noise(x * 0.026, z * 0.019) * 0.5)) * 24 - 0.46 + mid * 0.28) / 1.02,
      )
    const path = Math.max(lane, side * 0.8)
    const wild = curve((d - 3) / 26)
    const ridge = curve((broad + 0.25) * 1.3) * (5 + 4 * mid) * wild
    const bed = Math.abs(Math.sin(x * 0.044 + z * 0.028 + mid * 0.48 + broad * 0.57 + phase + 1.6)) * 24
    const river = (1 - curve((bed - 1.9) / 3.85)) * curve((d - 3) / 7)
    const y =
      0.72 +
      broad * (0.32 + wild * 0.92) +
      mid * (0.45 + wild * 0.88) +
      ridge +
      fine * 0.17 +
      noise(x * 0.41, z * 0.41) * 0.055
    const main = missions[Math.round(-z / (span * 4))]
    const local = landmark(zone(x), zone(z))
    const clearing = (site, r) =>
      site ? 1 - curve((Math.hypot(site.x - x, site.z - z) - r * 0.48) / (r * 0.52)) : 0
    const shelter = Math.max(clearing(main, 10), clearing(local, 5.6))
    const height = mix(
      mix(mix(y, Math.max(0.24, y * 0.74), path * 0.82), -0.89 + 0.23 * fine, river),
      0.61 + fine * 0.06,
      shelter,
    )
    let ground = height
    // A flooded crossing with a raised bridge. Preserve the location and
    // clearing of every previously discoverable ruin, including across seams.
    if (Math.abs(z + 64) < 22 && Math.abs(x - town.x) < 38) {
      const area = 1 - curve((Math.hypot((x - town.x) * 0.55, z + 64) - 12) / 8)
      const meander = (1 - curve(1 - Math.min(d / 9, 1))) * (mid * 1.25 + Math.sin(x * 0.45) * 0.82)
      const water = 1 - curve((Math.abs(z + 64 + meander) - 1.9) / 2.3)
      const deck = 1 - curve((d - 1.6) / 1.4)
      ground = mix(height, mix(0.65 + fine * 0.05, -0.86, water * (1 - deck)), area * (1 - shelter))
    }
    return { height: ground, path, climate: climate(x, z), lush: mid * 0.62 + fine * 0.38 }
  }
  const height = (x, z) => sample(x, z).height
  return { seed, missions, noise, road, sites, sample, height, climate, town, landing }
}

export function journeyFor(s) {
  if (s.journey) return s.journey
  const land = geography(s.seed),
    site = land.missions[s.index]
  const z = site.z + 14
  return { seed: s.seed, x: land.road(z), z, found: [], active: false }
}

// Keep only a sliding square of chunks. Rebuild the pending queue on every
// boundary crossing so reversing course never loads abandoned requests.
export function stream(build, release) {
  const live = new Map()
  let pending = [],
    cx,
    cz
  function center(x, z) {
    const i = zone(x),
      j = zone(z)
    if (i === cx && j === cz) return
    cx = i
    cz = j
    for (const [key, c] of live)
      if (Math.max(Math.abs(c.i - i), Math.abs(c.j - j)) > reach) {
        release(c.value)
        live.delete(key)
      }
    pending = []
    for (let a = i - reach; a <= i + reach; a++)
      for (let b = j - reach; b <= j + reach; b++) {
        const key = a + ',' + b
        if (!live.has(key)) pending.push({ key, i: a, j: b, d: Math.max(Math.abs(a - i), Math.abs(b - j)) })
      }
    pending.sort((a, b) => a.d - b.d)
  }
  function pump(budget = 1) {
    while (pending.length && (budget > 0 || pending[0].d <= 1)) {
      const c = pending.shift()
      c.value = build(c.i, c.j)
      live.set(c.key, c)
      budget--
    }
    return pending.length
  }
  function clear() {
    for (const c of live.values()) release(c.value)
    live.clear()
    pending = []
    cx = cz = undefined
  }
  return { live, center, pump, clear }
}

export function discover(state, site) {
  if (site.index !== undefined || state.journey.found.includes(site.id)) return false
  if (Math.hypot(site.x - state.journey.x, site.z - state.journey.z) > 4.4) return false
  state.journey.found.push(site.id)
  state.gold += 2
  return true
}
