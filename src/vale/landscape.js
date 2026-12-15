import { tile, col, row, stride, random } from './terrain.js'

export const step = 1.72
export const rise = 0.34
export const waterline = -0.27
export const centerX = (map, p) => (col(p) - (map.width - 1) / 2) * step
export const centerZ = (map, p) => (row(p) - (map.height - 1) / 2) * step
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))
const mix = (a, b, t) => a + (b - a) * t

// Sample all materials and heights from one field. Extending it into the
// wilderness keeps the edge of the playable area out of the scenery.
export function landscape(map) {
  const { width, height, terrain, level } = map
  const rng = random(map.key ^ 0x4abcb1)
  const values = Float32Array.from({ length: 65536 }, () => rng() * 2 - 1)
  function noise(x, z) {
    const i = Math.floor(x),
      j = Math.floor(z),
      u = smooth(x - i),
      v = smooth(z - j)
    const k = (i + j * 256) & 65535
    return mix(
      mix(values[k], values[(k + 1) & 65535], u),
      mix(values[(k + 256) & 65535], values[(k + 257) & 65535], u),
      v,
    )
  }
  const decks = new Set()
  const isWater = (p) => terrain[p] === 'water'
  for (const p of map.cells) {
    if (terrain[p] !== 'bridge') continue
    // Where a route follows a bank on one side, form a natural promontory.
    // Preserve open spans, junctions and crossings over the channel.
    const bank = [1, -1, stride, -stride].filter((d) => isWater(p + d))
    const abutment = (d) => terrain[p + d] && !isWater(p + d) && terrain[p + d] !== 'bridge'
    if (bank.length > 1 || (!bank.some((d) => abutment(-d)) && bank.length)) decks.add(p)
  }
  // In a river crossing leave a connected channel beneath the walkway.
  // Successive two-cell bends always share at least one column.
  if (map.kind === 0) {
    let last
    for (let z = 1; z < height; z++) {
      const overlap = []
      for (let x = 0; x < width; x++) {
        const p = tile(x, z)
        if ([p, p - stride].every((q) => isWater(q) || terrain[q] === 'bridge')) overlap.push(p)
      }
      const score = (p) =>
        Number(isWater(p)) + Number(isWater(p - stride)) + (p - stride === last ? 0.4 : 0)
      const selected = overlap.sort((a, b) => score(b) - score(a))[0]
      for (const p of [selected, selected - stride]) if (terrain[p] === 'bridge') decks.add(p)
      last = selected
    }
  }
  const n = 9,
    margin = 7,
    cols = (width - 1 + margin * 2) * n + 1,
    rows = (height - 1 + margin * 2) * n + 1
  const dx = step / n,
    halfX = ((cols - 1) * dx) / 2,
    halfZ = ((rows - 1) * dx) / 2
  const elevation = new Float32Array(cols * rows),
    trail = new Float32Array(cols * rows)
  const occlusion = new Float32Array(cols * rows),
    growth = new Float32Array(cols * rows)
  const bridgeShade = new Float32Array(cols * rows)
  const clamp = (n, max) => Math.max(0, Math.min(max, n))
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const k = i + j * cols,
        x = i / n - margin,
        z = j / n - margin
      const outer = Math.max(0, -x, -z, x - width + 1, z - height + 1)
      const X = x * step,
        Z = z * step
      const roll = noise(X * 0.18, Z * 0.18),
        detail = noise(X * 1.35, Z * 1.35)
      const bend = 0.17 + 0.12 * Math.min(outer, 4)
      const u = x + bend * noise(X * 0.57, 10 + Z * 0.57) + detail * 0.063
      const v = z + bend * noise(4 + X * 0.57, Z * 0.57) + noise(Z * 1.35, X * 1.35) * 0.063
      let sum = 0,
        wet = 0,
        high = 0,
        road = 0,
        solid = 0,
        bridges = 0
      for (let b = Math.floor(v) - 1; b <= Math.floor(v) + 2; b++)
        for (let a = Math.floor(u) - 1; a <= Math.floor(u) + 2; a++) {
          const d = (a - u) ** 2 + (b - v) ** 2
          if (d >= 1.82) continue
          const p = tile(clamp(a, width - 1), clamp(b, height - 1))
          const kind = terrain[p],
            deck = decks.has(p)
          const w = (1 - d / 1.82) ** 4
          sum += w
          if (deck || kind === 'water') wet += w
          if (deck) bridges += w
          high += w * level[p]
          if (kind === 'rock' || kind === 'ruin') solid += w
          if (kind === 'road' || kind === 'bridge') road += w
          if (kind === 'stone') road += w * 0.51
        }
      wet /= sum
      high /= sum
      road /= sum
      solid /= sum
      bridges /= sum
      const path = smooth((road + detail * 0.148 + roll * 0.13 - 0.21) * 1.48) * (1 - smooth(outer * 0.64))
      const trees = smooth((outer - 0.42) * 0.56)
      const lush = smooth(0.6 + noise(X * 0.49, Z * 0.49) * 0.44 + roll * 0.44 + detail * 0.29)
      const crags = (0.9 + roll * 1.65 + detail * 0.22) * trees
      const h =
        high * rise +
        0.076 * roll +
        (0.028 * detail + noise(X * 0.63, Z * 0.63) * 0.048) * (1 - 0.68 * path) +
        crags
      // Deck abutments must be on the bank, even on a concave turn.
      const bankDistance = Math.max(Math.abs(x - Math.round(x)), Math.abs(z - Math.round(z)))
      const here = tile(clamp(Math.round(x), width - 1), clamp(Math.round(z), height - 1))
      const deckEnd = bridges > 0 && !isWater(here) && !decks.has(here)
      const depth = smooth((wet - 0.075) / 0.87) * (deckEnd ? smooth((bankDistance - 0.27) * 4.35) : 1)
      elevation[k] = mix(h, -0.82 + detail * 0.09, depth)
      trail[k] = path
      growth[k] = lush
      occlusion[k] =
        (1 - 0.94 * smooth((outer - 2.6) / 3.3)) *
        (1 - 0.67 * smooth(solid * 1.5)) *
        (1 - 0.65 * trees) *
        (1 - 0.36 * smooth(wet * 3))
      bridgeShade[k] = 1 - 0.8 * smooth(bridges * 1.28)
    }
  // Same triangle split as PlaneGeometry, including when a step crosses a slope.
  function sample(field, x, z) {
    const u = clamp((x + halfX) / dx, cols - 1.00001),
      v = clamp((z + halfZ) / dx, rows - 1.00001)
    const i = Math.floor(u),
      j = Math.floor(v),
      k = i + j * cols,
      a = u - i,
      b = v - j
    return a + b <= 1
      ? field[k] * (1 - a - b) + field[k + 1] * a + field[k + cols] * b
      : field[k + cols + 1] * (a + b - 1) + field[k + 1] * (1 - b) + field[k + cols] * (1 - a)
  }
  const ground = (x, z) => sample(elevation, x, z)
  function cell(x, z) {
    const a = Math.floor(x / step + width / 2),
      b = Math.floor(z / step + height / 2)
    if (a >= 0 && b >= 0 && a < width && b < height) return tile(a, b)
  }
  const surface = (x, z) => (decks.has(cell(x, z)) ? Math.max(0.024, ground(x, z)) : ground(x, z))
  // March just through the possible range of slopes to pick the first visible surface.
  function pick(origin, dir) {
    if (dir.y >= 0) return
    const end = (waterline - origin.y) / dir.y
    const inc = dx * 0.55
    for (let t = Math.max(0, (rise * 3 + 0.25 - origin.y) / dir.y); t <= end + inc; t += inc) {
      const x = origin.x + dir.x * t,
        z = origin.z + dir.z * t
      const p = cell(x, z)
      if (p === undefined) continue
      if (origin.y + dir.y * t <= Math.max(waterline, surface(x, z))) return p
    }
  }
  return {
    cols,
    rows,
    halfX,
    halfZ,
    dx,
    elevation,
    trail,
    occlusion,
    bridgeShade,
    growth,
    ground,
    surface,
    noise,
    decks,
    sample,
    cell,
    pick,
  }
}

const fields = new WeakMap()
export function terrainFor(map) {
  if (!fields.has(map)) fields.set(map, landscape(map))
  return fields.get(map)
}
