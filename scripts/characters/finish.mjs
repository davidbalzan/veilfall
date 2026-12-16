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
