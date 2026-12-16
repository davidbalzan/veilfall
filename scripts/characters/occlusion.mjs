import { Vector3 } from 'three'

// Bake soft contact shadows into the vertex colors. Sample the full dressed
// figure from a Fibonacci sphere so an overhanging plate darkens the cloth below.
const size = 768
const edge = (ax, ay, bx, by) => ax * by - ay * bx
function raster(depth, p, idx) {
  for (let f = 0; f < idx.length; f += 3) {
    const a = 3 * idx[f],
      b = 3 * idx[f + 1],
      c = 3 * idx[f + 2]
    const x = p[a],
      y = p[a + 1],
      z = p[a + 2]
    const ux = p[b] - x,
      uy = p[b + 1] - y,
      vx = p[c] - x,
      vy = p[c + 1] - y
    const area = edge(ux, uy, vx, vy)
    if (Math.abs(area) < 1e-6) continue
    const x0 = Math.max(0, Math.ceil(Math.min(x, p[b], p[c]))),
      x1 = Math.min(size - 1, Math.max(x, p[b], p[c]))
    const y0 = Math.max(0, Math.ceil(Math.min(y, p[b + 1], p[c + 1]))),
      y1 = Math.min(size - 1, Math.max(y, p[b + 1], p[c + 1]))
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const u = edge(i - x, j - y, vx, vy) / area,
          v = edge(ux, uy, i - x, j - y) / area
        if (u < 0 || v < 0 || u + v > 1) continue
        const k = i + j * size
        depth[k] = Math.max(depth[k], z + (p[b + 2] - z) * u + (p[c + 2] - z) * v)
      }
  }
}
export function occlusion(mesh, access) {
  const views = 48
  const parts = mesh.listPrimitives().map((prim) => {
    const p = prim.getAttribute('POSITION').getArray(),
      n = prim.getAttribute('NORMAL').getArray()
    const color = prim.getAttribute('COLOR_0') || access('VEC3', new Uint8Array(p.length).fill(255), true)
    prim.setAttribute('COLOR_0', color)
    return {
      p,
      n,
      color: color.getArray(),
      proj: new Float32Array(p.length),
      idx: prim.getIndices().getArray(),
      amount: new Float32Array(p.length / 3),
      weight: new Float32Array(p.length / 3),
      two: prim.getMaterial().getDoubleSided(),
    }
  })
  const depth = new Float32Array(size * size)
  for (let shot = 0; shot < views; shot++) {
    const t = shot * 2.39996323,
      y = ((shot + 0.5) * 2) / views - 1,
      r = Math.sqrt(1 - y * y)
    const d = new Vector3(r * Math.cos(t), y, r * Math.sin(t))
    const right = new Vector3(d.z, 0, -d.x).normalize(),
      up = new Vector3().crossVectors(d, right)
    const v = new Vector3()
    depth.fill(-10)
    for (const { p, proj, idx } of parts) {
      for (let i = 0; i < p.length; i += 3) {
        v.fromArray(p, i)
        v.y -= 0.5
        proj[i] = size * (0.5 + 0.56 * v.dot(right))
        proj[i + 1] = size * (0.5 + 0.56 * v.dot(up))
        proj[i + 2] = v.dot(d)
      }
      raster(depth, proj, idx)
    }
    for (const { proj, n, weight, amount, two } of parts) {
      for (let i = 0; i < proj.length; i += 3) {
        const facing = v.fromArray(n, i).dot(d)
        const w = two ? Math.abs(facing) : facing
        if (w < 0.1) continue
        const z = depth[Math.round(proj[i]) + size * Math.round(proj[i + 1])] - proj[i + 2]
        weight[i / 3] += w
        if (z > 0.0027 / w) amount[i / 3] += w * Math.max(0, 1 - z * 3.2)
      }
    }
  }
  for (const { color, weight, amount, two } of parts) {
    for (let i = 0; i < weight.length; i++) {
      const factor = 1 - Math.min(0.62, ((two ? 0.84 : 0.68) * amount[i]) / (weight[i] || 1))
      for (let j = 0; j < 3; j++) color[3 * i + j] = Math.round(color[3 * i + j] * factor)
    }
  }
}
