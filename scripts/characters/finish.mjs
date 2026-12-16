import sharp from 'sharp'

// Tileable micro-relief for hammered steel and worn leaf. Bake a tangent-space
// normal and packed roughness so the bevels catch light in every environment.
const n = 256
let seed = 8628
const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
function noise(size) {
  const values = Array.from({ length: size * size }, () => rnd() - 0.5)
  function at(x, y) {
    return values[(x % size) + size * (y % size)]
  }
  return (x, y) => {
    const a = (x * size) / n,
      b = (y * size) / n,
      i = Math.floor(a),
      j = Math.floor(b)
    return (
      (1 - b + j) * ((1 - a + i) * at(i, j) + (a - i) * at(i + 1, j)) +
      (b - j) * ((1 - a + i) * at(i, j + 1) + (a - i) * at(i + 1, j + 1))
    )
  }
}
const fields = [6, 17, 60, 125].map(noise)
const height = new Float32Array(n * n)
const orm = Buffer.alloc(n * n * 3),
  normal = Buffer.alloc(n * n * 3)
const off = (x, y) => ((x + n) % n) + ((y + n) % n) * n
const byte = (x) => Math.max(0, Math.min(255, Math.round(x)))
for (let y = 0; y < n; y++)
  for (let x = 0; x < n; x++) {
    const i = off(x, y),
      [a, b, c, d] = fields.map((fn) => fn(x, y)),
      dust = rnd() - 0.5
    height[i] = a * 0.81 + b * 0.34 + c * 0.11 + d * 0.041 + dust * 0.027
    orm[i * 3] = 255
    orm[i * 3 + 1] = byte(93 + 49 * a + 38 * b + 35 * c + 23 * d + 26 * dust)
    orm[i * 3 + 2] = byte(209 + 55 * a + 40 * b + 24 * dust)
  }
for (let i = 0; i < 140; i++) {
  const a = rnd() * Math.PI,
    x = rnd() * n,
    y = rnd() * n,
    len = 2 + rnd() ** 3 * 40
  for (let j = 0; j < len; j++) {
    const p = off(Math.round(x + j * Math.cos(a)), Math.round(y + j * Math.sin(a)))
    height[p] -= 0.11 * Math.sin((Math.PI * j) / len)
    orm[p * 3 + 1] = 139
  }
}
for (let y = 0; y < n; y++)
  for (let x = 0; x < n; x++) {
    const i = off(x, y) * 3
    normal[i] = byte(128 + 290 * (height[off(x - 1, y)] - height[off(x + 1, y)]))
    normal[i + 1] = byte(128 + 290 * (height[off(x, y + 1)] - height[off(x, y - 1)]))
    normal[i + 2] = 252
  }
const jpg = (data) =>
  sharp(data, { raw: { width: n, height: n, channels: 3 } })
    .jpeg({ quality: 87, chromaSubsampling: '4:4:4' })
    .toBuffer()
const normals = await jpg(normal),
  surface = await jpg(orm)
export function finish(doc, access, prim, material, positions) {
  const xy = []
  for (let i = 0; i < positions.length; i += 3) {
    const [x, y, z] = positions.slice(i, i + 3)
    xy.push(Math.round((x + 0.48 * z) * 131072) / 32768, Math.round((y - 0.61 * z) * 131072) / 32768)
  }
  const tex = (data) => doc.createTexture().setMimeType('image/jpeg').setImage(data)
  prim.setAttribute('TEXCOORD_0', access('VEC2', new Float32Array(xy)))
  material.setNormalTexture(tex(normals)).setNormalScale(0.71)
  material.setMetallicRoughnessTexture(tex(surface)).setMetallicFactor(1).setRoughnessFactor(1)
}

// A small seamless swatch per material. Hair follows the length of each
// individual lock. The fabric and skin use the model's rest coordinates.
async function swatch(kind) {
  const relief = new Float32Array(n * n)
  const rgb = Buffer.alloc(n * n * 3)
  const bump = Buffer.alloc(n * n * 3)
  const strands = Array.from({ length: n }, () => rnd() - 0.5)
  const turn = 2 * Math.PI
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = off(x, y),
        u = (x * turn) / n,
        v = (y * turn) / n
      const grain = rnd() - 0.5
      let tint
      if (kind === 'hair') {
        const a = u + 0.04 * Math.sin(v) + 0.012 * Math.sin(3 * v + 2 * u)
        const strand = strands[(Math.round((a * n) / turn) + n) % n]
        const ridge = 0.43 * Math.sin(14 * a) + 0.3 * Math.sin(31 * a + Math.cos(v)) + 0.27 * Math.sin(59 * a)
        tint = 208 + 32 * ridge + 48 * strand + 8 * grain + 12 * Math.sin(v * 2)
        relief[i] = 0.21 * ridge + 0.18 * strand
      } else if (kind === 'fabric') {
        // Crossed threads, with lozenges woven into the warp.
        const weft = Math.cos(48 * u + 1.6 * Math.cos(48 * v)) + Math.sin(48 * v)
        const silk = Math.cos(4 * u) * Math.cos(4 * v)
        const seam = Math.exp(-100 * (silk - 0.08) ** 2)
        tint = 218 + 9 * weft + 25 * seam + 13 * silk + 12 * grain
        relief[i] = 0.083 * weft + 0.19 * seam + 0.04 * grain
      } else {
        const pore = fields[3](x, y)
        tint = 246 + 7 * grain + 9 * fields[2](x, y)
        relief[i] = 0.18 * pore + 0.08 * grain
      }
      for (let k = 0; k < 3; k++) rgb[3 * i + k] = byte(tint)
    }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const i = off(x, y) * 3
      bump[i] = byte(128 + 135 * (relief[off(x - 1, y)] - relief[off(x + 1, y)]))
      bump[i + 1] = byte(128 + 135 * (relief[off(x, y + 1)] - relief[off(x, y - 1)]))
      bump[i + 2] = 253
    }
  return [await jpg(rgb), await jpg(bump)]
}
const tiles = {}
for (const kind of ['fabric', 'hair', 'face']) tiles[kind] = await swatch(kind)

export function softSurface(doc, access, prim, material, part, kind) {
  const [color, bump] = tiles[kind]
  const tex = (data) => doc.createTexture().setMimeType('image/jpeg').setImage(data)
  const uv = part.uv
  if (kind !== 'hair') {
    const scale = kind === 'face' ? 11 : 6
    for (let i = 0; i < part.p.length; i += 3) {
      const x = part.p[i],
        y = part.p[i + 1],
        z = part.p[i + 2]
      uv.push((x + z * 0.37) * scale, (y - z * 0.23) * scale)
    }
  }
  prim.setAttribute(
    'TEXCOORD_0',
    access(
      'VEC2',
      Float32Array.from(uv, (v) => Math.round(v * 8192) / 8192),
    ),
  )
  material
    .setBaseColorTexture(tex(color))
    .setNormalTexture(tex(bump))
    .setNormalScale(kind === 'face' ? 0.23 : kind === 'fabric' ? 0.52 : 0.7)
}
