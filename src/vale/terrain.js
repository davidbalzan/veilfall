// Fixed stride keeps cell IDs unambiguous across differently sized battles.
export const stride = 64
export const tile = (x, z) => z * stride + x
export const col = (p) => p % stride
export const row = (p) => Math.floor(p / stride)
export const dist = (a, b) => Math.max(Math.abs(col(a) - col(b)), Math.abs(row(a) - row(b)))
export const passable = (map, p) => !!map.terrain[p] && !['water', 'rock', 'ruin'].includes(map.terrain[p])
export const styles = [
  'River crossing',
  'Shattered cloister',
  'Twin lakes',
  'Split ravine',
  'High passes',
  'Flooded islands',
]
const cardinal = [1, -1, stride, -stride]
export const directions = [...cardinal, stride + 1, stride - 1, -stride + 1, -stride - 1]
export function canStep(map, p, d) {
  if (!passable(map, p + d)) return false
  if (Math.abs(d) === 1 || Math.abs(d) === stride) return true
  const dz = Math.sign(d) * stride
  return passable(map, p + dz) || passable(map, p + d - dz)
}
export function random(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]
export function generate(seed, index, mission, override) {
  const key = (seed ^ Math.imul(index + 1, 0x9e3779b9)) >>> 0
  const rng = random(key)
  const int = (n) => Math.floor(n * rng())
  const kind = override ?? (index + [0, 3, 1][mission.act]) % styles.length
  const width = 16 + 2 * mission.act + 2 * int(2),
    height = 12 + mission.act + int(3)
  const cx = Math.floor(width / 2),
    cz = Math.floor(height / 2)
  const cells = Array.from({ length: width * height }, (_, i) => tile(i % width, Math.floor(i / width)))
  const map = {
    index,
    seed: seed >>> 0,
    key,
    width,
    height,
    kind,
    cells,
    terrain: {},
    level: {},
    starts: [],
    runes: [],
    springs: [],
  }
  const land = map.terrain
  const phase = rng() * Math.PI * 2
  const river = (z) => cx + Math.round(Math.sin(z * 0.63 + phase) * 1.5)
  const fork = (x) => cz + Math.round(Math.sin(x * 0.52 + phase) * 1.6)
  const highSpots = Array.from({ length: kind === 4 ? 10 : 5 }, () => [
    int(width),
    int(height),
    2 + rng() * 2.5,
  ])
  for (const p of cells) {
    const x = col(p),
      z = row(p),
      u = x - river(z),
      v = z - fork(x)
    const lake = (dx, dz, rx, rz) => ((x - dx) / rx) ** 2 + ((z - dz) / rz) ** 2 < 1 + rng() * 0.37
    const wet = [
      u === 0 || u === 1,
      (Math.abs(x - cx) === 4 && Math.abs(z - cz) <= 3) || (Math.abs(z - cz) === 3 && Math.abs(x - cx) < 4),
      lake(cx - 2, cz - 3, 3, 2) || lake(cx + 3, cz + 3, 3, 2),
      Math.abs(v) <= 1 || (u === 0 && z < cz),
      Math.abs(u) <= 1 && Math.abs(z - cz) > 1,
      u === 0 || u === 1 || v === 0 || v === -1 || lake(cx + 3, cz - 3, 3, 2),
    ][kind]
    const hill = Math.max(0, ...highSpots.map(([a, b, r]) => r - Math.hypot(x - a, z - b)))
    map.level[p] = Math.min(3, Math.floor(hill))
    land[p] = wet ? 'water' : rng() < 0.12 ? 'stone' : 'earth'
  }
  // Protected roads provide two independent approaches and connect all objectives.
  const protectedCells = new Set()
  function road(p) {
    protectedCells.add(p)
    land[p] = ['water', 'bridge'].includes(land[p]) ? 'bridge' : 'road'
    map.level[p] = 0
  }
  function link(a, b) {
    let x = col(a),
      z = row(a)
    road(a)
    while (x !== col(b) || z !== row(b)) {
      if (x !== col(b) && (z === row(b) || rng() < 0.56)) x += Math.sign(col(b) - x)
      else z += Math.sign(row(b) - z)
      road(tile(x, z))
    }
  }
  const north = 2 + int(2),
    south = height - 3 - int(2)
  const start = tile(2, cz + int(3) - 1),
    end = tile(width - 3, cz + int(5) - 2)
  const upper = tile(cx + int(3) - 1, north),
    lower = tile(cx + int(3) - 1, south)
  for (const via of [upper, lower]) {
    link(start, via)
    link(via, end)
  }
  const center = tile(cx, cz)
  link(upper, center)
  link(center, lower)
  if (kind === 1 || kind === 4 || index === 0) {
    link(start, center)
    link(center, end)
  }
  if (mission.mode === 'seals') map.runes = [upper, lower + Math.min(3, width - 2 - col(lower))]
  if (mission.mode === 'hold') map.runes = [center]
  map.runes.forEach((p) => link(p, center))
  // Each cluster has a consistent silhouette. Ruins form walls, rocks form outcrops.
  for (let i = 0; i < Math.floor(width * height * 0.073); i++) {
    const anchor = cells[int(cells.length)],
      axis = cardinal[int(4)]
    const wall = rng() < (kind === 1 ? 0.85 : 0.32)
    const count = 2 + int(kind === 4 ? 6 : 4)
    for (let n = 0; n < count; n++) {
      const p = anchor + (wall ? axis * n : tile(int(3) - 1, int(3) - 1))
      if (!land[p] || protectedCells.has(p) || land[p] === 'water' || dist(p, start) < 3) continue
      land[p] = wall ? 'ruin' : 'rock'
    }
  }
  // Remove isolated pockets. Every playable cell must be reachable by cardinal steps.
  const reached = new Set([start])
  for (const p of reached) for (const d of cardinal) if (passable(map, p + d)) reached.add(p + d)
  for (const p of cells) {
    if (passable(map, p) && !reached.has(p)) land[p] = 'rock'
    if (!passable(map, p)) map.level[p] = 0
  }
  // Widen cramped areas by reclaiming connected banks first. Preserve the
  // channels whenever possible, adding a crossing only as a last resort.
  const minimum = Math.ceil(cells.length * 0.6)
  for (const flood of [false, true]) {
    for (const p of reached) {
      if (reached.size >= minimum) break
      for (const d of cardinal) {
        const q = p + d
        if (land[q] && !reached.has(q) && (flood || land[q] !== 'water')) {
          land[q] = land[q] === 'water' ? 'bridge' : 'earth'
          reached.add(q)
        }
      }
    }
  }
  // Terraces rise at most one level per step, including diagonals and bridge approaches.
  for (let i = 0; i < 3; i++)
    for (const p of reached)
      for (const d of directions)
        if (reached.has(p + d)) map.level[p] = Math.min(map.level[p], map.level[p + d] + 1)
  const taken = new Set(map.runes)
  const choose = (anchor, filter, minGap = 2) => {
    const candidates = [...reached].filter((p) => !taken.has(p) && filter(p))
    const spaced = candidates.filter((p) => [...taken].every((q) => dist(p, q) >= minGap))
    const pool = spaced.length ? spaced : candidates
    const ranked = pool.map((p) => [p, dist(p, anchor) + rng() * 1.8]).sort((a, b) => a[1] - b[1])
    const selected = ranked[0][0]
    taken.add(selected)
    return selected
  }
  for (const p of [start + stride, start + 2, start - stride * 2]) {
    map.starts.push(choose(p, (q) => col(q) <= 4 && land[q] !== 'bridge'))
  }
  for (let i = 0; i < mission.types.length; i++) {
    const boss = i === 0 && mission.mode === 'hunt'
    const scout = index === 0 ? i === 1 : i === 1 || i === 2
    const anchor = boss
      ? end
      : scout
        ? tile(7 + int(2), cz + (i === 1 ? 1 : -2))
        : tile(width - 2 - int(4), 2 + int(height - 4))
    map.starts.push(
      choose(
        anchor,
        (p) =>
          col(p) >= 6 &&
          map.starts.slice(0, 3).every((q) => dist(p, q) >= 3) &&
          (!boss || col(p) >= cx + 2),
      ),
    )
  }
  for (const anchor of [tile(4, north), tile(width - 5, south)]) {
    map.springs.push(choose(anchor, (p) => land[p] !== 'bridge' && col(p) > 2))
  }
  return map
}
