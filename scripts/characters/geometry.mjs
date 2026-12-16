import * as T from 'three'
export const { sin, cos, PI, abs, pow } = Math
export const tau = PI * 2
export const mix = (a, b, t) => a + (b - a) * t
export const steps = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n, i))
export const gold = 0xc18a46,
  pale = 0xf5c777,
  bronze = 0x87512a,
  iron = 0x263344,
  silver = 0xc6deec,
  obsidian = 0x191521
const vector = (p) => new T.Vector3(...p)
// Coordinates in thousandths of standing height, Y up. Each finish is one primitive.
export function atelier(geo, joints) {
  const layers = new Map(),
    paint = new T.Color(),
    light = [0, 0, 0]
  let anchor = 'spine',
    kind = 'metal'
  function use(bone, surface = 'metal') {
    anchor = bone
    kind = surface
  }
  function vertex(layer, point, color, brightness = 1) {
    const [x, y, z] = point
    if (!Number.isFinite(x + y + z + brightness)) throw Error('Invalid surface point')
    layer.p.push(x / 1000, y / 1000, z / 1000)
    const { r, g, b } = paint.setHex(color)
    for (const c of [r, g, b]) layer.colors.push(Math.min(255, Math.round(c * 255 * brightness)))
    const weight = typeof anchor === 'function' ? anchor(x, y, z) : anchor
    const [a, d = a, t = 0] = typeof weight === 'string' ? [weight] : weight
    layer.j.push(joints[a].index, joints[d].index, 0, 0)
    layer.w.push(1 - t, t, 0, 0)
  }
  function grid(cols, rows, sample, color, wrap = false) {
    if (!layers.has(kind)) layers.set(kind, { p: [], uv: [], indices: [], colors: [], j: [], w: [] })
    const layer = layers.get(kind),
      stride = wrap ? cols : cols + 1
    const first = layer.p.length / 3
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i < stride; i++) {
        const u = i / cols,
          v = j / rows
        const point = sample(u, v)
        const [tint, strength] = typeof color === 'number' ? [color] : color(u, v, point)
        vertex(layer, point, tint, strength)
        if (kind === 'hair') layer.uv.push(u, v)
        if (j === rows || i === cols) continue
        const a = first + j * stride + i,
          b = first + j * stride + ((i + 1) % stride)
        layer.indices.push(a, b, a + stride, b, b + stride, a + stride)
      }
  }
  // Parallel transport along a cubic spline keeps tapered sections from twisting.
  function sweep(points, width, color, depth = 1, sides = 7, n = points.length * 3) {
    const curve = new T.CatmullRomCurve3(points.map(vector))
    const path = curve.getPoints(n),
      frames = curve.computeFrenetFrames(n, false)
    let across
    const axes = path.map((p, i) => {
      const dir = curve.getTangent(i / n)
      if (!i) across = new T.Vector3().crossVectors(dir, new T.Vector3(0, 0, 1))
      if (across.lengthSq() < 0.001) across = frames.normals[i]
      const axis = new T.Vector3().crossVectors(dir, across).normalize()
      across = new T.Vector3().crossVectors(axis, dir).normalize()
      return [across, axis]
    })
    grid(
      sides,
      n,
      (u, v) => {
        const i = Math.round(v * n),
          rad = typeof width === 'number' ? width : width(v)
        return path[i]
          .clone()
          .addScaledVector(axes[i][0], rad * cos(u * tau))
          .addScaledVector(axes[i][1], rad * sin(u * tau) * depth)
          .toArray()
      },
      color,
      kind !== 'hair',
    )
  }
  function oval([x, y, z], [w, h, d], c, tilt = 0, m = 10, n = 6) {
    grid(
      m,
      n,
      (u, v) => {
        const a = sin(PI * v),
          dx = sin(tau * u) * a * w,
          dy = -cos(PI * v) * h
        return [
          x + cos(tilt) * dx - sin(tilt) * dy,
          y + sin(tilt) * dx + cos(tilt) * dy,
          z + d * cos(tau * u) * a,
        ]
      },
      c,
      true,
    )
  }
  const bead = (p, r, c) => oval(p, [r, r, r], c, 0, 6, 4)
  const wire = (points, width, c) => sweep(points, width, c, 1, 6, points.length * 2)
  function jewel(x, y, z, size, c, facet = 1.35) {
    const a = anchor
    use(a)
    oval([x, y, z], [size * 1.35, size * (facet + 0.32), size * 0.69], bronze, 0, 8, 4)
    oval([x, y, z + size * 0.22], [size * 1.18, size * (facet + 0.15), size * 0.75], pale, 0, 8, 4)
    use(a, 'gem')
    // A cut stone has a raised table and alternating pavilion facets.
    const rings = [
      [0, 0.25],
      [0.92, 0.47],
      [1, 0.64],
      [0.58, 1.14],
      [0, 1.18],
    ]
    grid(
      10,
      4,
      (u, v) => {
        const [r, h] = rings[Math.round(v * 4)]
        return [x + size * 0.94 * r * sin(u * tau), y + size * facet * r * cos(u * tau), z + size * h]
      },
      (u, v) => [c, v === 1 ? 1.55 : 0.36 + 0.51 * v + 0.26 * cos(5 * tau * u) + 0.18 * Math.sin(u * tau)],
      true,
    )
    use(a)
  }
  function lit(color) {
    paint.setHex(color).toArray(light)
  }
  const ray = new T.Raycaster(),
    body = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide }))
  function front(x, y, from = 1400) {
    ray.set(new T.Vector3(x, y, from).multiplyScalar(0.001), new T.Vector3(0, 0, -1))
    return ray.intersectObject(body)[0]?.point.z * 1000
  }
  return { layers, light, use, grid, oval, sweep, wire, bead, jewel, lit, front }
}
