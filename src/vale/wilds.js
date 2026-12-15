import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { stride, random, passable } from './terrain.js'
import { centerX, centerZ, step } from './landscape.js'

export function crossings(scene, map, field, lib) {
  const rng = random(map.key ^ 0x7aa3)
  const wood = [],
    brass = [],
    stone = []
  const { decks } = field
  // The cut stones support the ends of spans where the soil falls away.
  function block(x, z, rx, rz, top) {
    const g = new T.CylinderGeometry(0.87, 1.05, 0.94, 8, 1)
    g.rotateY(rng() * 0.75)
    g.scale(rx, 1, rz)
    const uv = g.attributes.uv
    const a = rng(),
      b = rng()
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.45 + a, uv.getY(i) * 0.45 + b)
    stone.push(g.translate(x, top - 0.47, z))
  }
  const posts = new Set()
  const post = (x, z) => {
    const key = Math.round(x * 6) + ',' + Math.round(z * 6)
    if (posts.has(key)) return
    posts.add(key)
    const h = 0.58 + rng() * 0.13
    const shaft = new T.CylinderGeometry(0.076, 0.097, 1.48, 8)
    wood.push(shaft.translate(x, h - 0.74, z))
    for (const dy of [0.05, 0.22])
      brass.push(new T.CylinderGeometry(0.086, 0.087, 0.047, 8).translate(x, h - dy, z))
  }
  for (const p of decks) {
    const x = centerX(map, p),
      z = centerZ(map, p)
    for (const d of [1, -1, stride, -stride]) {
      if (decks.has(p + d) || !passable(map, p + d)) continue
      const dx = Math.abs(d) === 1 ? Math.sign(d) : 0,
        dz = dx ? 0 : Math.sign(d)
      block(x + dx * 0.94, z + dz * 0.94, dx ? 0.59 : 0.88, dx ? 0.88 : 0.59, -0.068)
    }
    const turn = map.kind === 0 && [1, -1].some((d) => map.terrain[p + d] === 'water')
    if (turn) {
      block(x, z, 0.88, 0.84, 0.025)
      for (let j = 0; j < 7; j++) {
        const a = j * 0.8976
        block(
          x + Math.sin(a) * 0.74,
          z + Math.cos(a) * 0.74,
          0.34 + rng() * 0.12,
          0.34 + rng() * 0.12,
          -0.008 - rng() * 0.084,
        )
      }
      continue
    }
    const weight = (d) => (decks.has(p + d) ? 2 : map.terrain[p + d] === 'water' ? 0 : 1)
    const across = map.kind === 0 || weight(1) + weight(-1) > weight(stride) + weight(-stride)
    const rotate = across ? Math.PI / 2 : 0
    function lay(g, u, y, v) {
      wood.push(g.translate(u, y, v).rotateY(rotate).translate(x, 0, z))
    }
    const extend = (d) => (!decks.has(p + d) && passable(map, p + d) ? 1 : 0)
    for (let j = -extend(across ? -1 : -stride); j < 7 + extend(across ? 1 : stride); j++) {
      const plank = new T.BoxGeometry(
        step * (0.92 + rng() * 0.075),
        0.136,
        step / 7 - 0.009 - rng() * 0.012,
      )
      const uv = plank.attributes.uv
      const offset = rng()
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.49, uv.getY(k) * 0.05 + offset)
      lay(
        plank.rotateY((rng() - 0.5) * 0.021),
        (rng() - 0.5) * 0.07,
        -0.052 + rng() * 0.014,
        ((j - 3) * step) / 7,
      )
    }
    for (const side of [-1, 1]) {
      lay(new T.BoxGeometry(0.145, 0.185, step), side * 0.59, -0.163, 0)
      const d = across ? stride : 1
      if (map.terrain[p + d * side] !== 'water') continue
      const px = x + (across ? 0 : side * 0.75),
        pz = z + (across ? side * 0.75 : 0)
      const axis = new T.Vector3(across ? 0.85 : 0, 0, across ? 0 : 0.85)
      const a = new T.Vector3(px, 0.46, pz).sub(axis),
        b = new T.Vector3(px, 0.46, pz).add(axis)
      post(a.x, a.z)
      post(b.x, b.z)
      const cord = new T.QuadraticBezierCurve3(a, new T.Vector3(px, 0.19, pz), b)
      brass.push(new T.TubeGeometry(cord, 9, 0.023, 5, false))
    }
  }
  for (const [list, mat] of [
    [
      wood,
      new T.MeshStandardMaterial({
        color: 0xc6936d,
        roughness: 0.78,
        map: lib['floor-diff.jpg'],
        normalMap: lib['floor-normal.jpg'],
      }),
    ],
    [
      stone,
      new T.MeshStandardMaterial({
        color: 0xb5b6a6,
        map: lib['rock-diff.jpg'],
        normalMap: lib['rock-normal.jpg'],
        roughness: 0.7,
      }),
    ],
    [brass, new T.MeshStandardMaterial({ color: 0xa98551, metalness: 0.49, roughness: 0.7 })],
  ]) {
    if (!list.length) continue
    const mesh = new T.Mesh(mergeGeometries(list), mat)
    mesh.castShadow = mesh.receiveShadow = true
    scene.add(mesh)
  }
}

// Individual curved blades and flower heads, with wind strongest at the tips.
export function understory(scene, map, field, act) {
  const rng = random(map.key ^ 0x84a1bc)
  const { ground, noise, trail, growth, sample, decks, cell } = field
  const positions = [],
    colors = [],
    flex = [],
    indices = []
  function vertex(x, y, z, c, f) {
    positions.push(x, y, z)
    colors.push(c.r, c.g, c.b)
    flex.push(f)
  }
  const base = new T.Color(),
    tip = new T.Color(),
    middle = new T.Color()
  const meadow = new T.Color([0x719f45, 0x849da4, 0xa96731][act])
  const dry = new T.Color([0xe3bd60, 0xe2d6ae, 0xf09248][act])
  const petal = new T.Color()
  const flowerColors = [0xf1df9b, 0x9ca5fc, 0xffc258, 0xe0cef7]
  const width = map.width * step,
    height = map.height * step
  const clusters = width * height * (act === 0 ? 10 : act === 1 ? 2.45 : 1.75)
  for (let i = 0; i < clusters; i++) {
    const x = (rng() - 0.5) * (width + 11),
      z = (rng() - 0.5) * (height + 11)
    const p = cell(x, z),
      h = ground(x, z)
    if (decks.has(p) || h < -0.26) continue
    const lush = sample(growth, x, z),
      path = sample(trail, x, z)
    const outer = p === undefined
    if (!outer && rng() > 0.27 + 0.96 * lush - path * 0.97) continue
    const reed = h < -0.115
    const size =
      (0.08 + 0.22 * rng()) * (outer ? 2.42 : reed ? 1.84 : 0.62 + lush * 0.72) * (1 - 0.67 * path)
    const bloom = act === 0 && !reed && size > 0.16 && rng() < 0.22
    const hue = flowerColors[Math.floor((noise(x * 0.33, z * 0.33) + 1) * 1.999)]
    tip.copy(meadow).lerp(dry, Math.min(1, (1 - lush) * 0.87 + rng() * 0.35))
    tip.multiplyScalar((0.38 + rng() * 0.42) * (outer ? 0.46 : 1))
    base.copy(tip).multiplyScalar(0.092)
    middle.copy(tip).multiplyScalar(0.52)
    const count = 4 + Math.floor(rng() * 6)
    for (let j = 0; j < count; j++) {
      const a = rng() * Math.PI * 2,
        l = rng() * 0.22
      const sx = Math.sin(a),
        sz = Math.cos(a)
      const u = x + sx * l,
        v = z + sz * l,
        y = ground(u, v) - 0.028
      const dh = size * (0.55 + rng() * 0.7),
        w = 0.009 + dh * 0.064
      const bend = dh * (0.1 + 0.77 * rng()),
        k = flex.length
      vertex(u + sz * w, y, v - sx * w, base, 0)
      vertex(u - sz * w, y, v + sx * w, base, 0)
      const mx = u + sx * bend * 0.25,
        mz = v + sz * bend * 0.25
      vertex(mx + sz * w * 0.64, y + dh * 0.58, mz - sx * w * 0.64, middle, dh * 0.19)
      vertex(mx - sz * w * 0.64, y + dh * 0.58, mz + sx * w * 0.64, middle, dh * 0.19)
      const tx = u + sx * bend,
        tz = v + sz * bend
      vertex(tx, y + dh, tz, tip, dh)
      indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4)
      if (bloom && j < 3) {
        petal.set(hue).multiplyScalar(1.6)
        const r = 0.028 + rng() * 0.031
        for (let n = 0; n < 5; n++) {
          const a = n * Math.PI * 0.4,
            idx = flex.length
          vertex(tx + Math.sin(a) * r, y + dh + r * 0.65, tz + Math.cos(a) * r, petal, dh)
          vertex(tx + Math.sin(a + 1.08) * r, y + dh + r * 0.46, tz + Math.cos(a + 1.08) * r, petal, dh)
          indices.push(k + 4, idx, idx + 1)
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setAttribute('flex', new T.Float32BufferAttribute(flex, 1))
  geo.setIndex(indices)
  const clock = { value: 0 }
  const mat = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.clock = clock
    shader.vertexShader =
      'uniform float clock; attribute float flex;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    transformed.x+=flex*.19*(sin(position.x*.83+position.z*1.3+clock*2.7)+.4*sin(clock*4.+position.z*4.));
   `,
      )
  }
  scene.add(new T.Mesh(geo, mat))
  return (t) => (clock.value = t)
}
