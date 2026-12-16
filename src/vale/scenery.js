import { grove, shafts } from './grove.js'
import { shadowSize } from './graphics.js'
import { landmarks } from './landmarks.js'
import { flame as makeFire } from './fire.js'
import * as T from 'three'
import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { terrainFor, centerX, centerZ, step } from './landscape.js'
import { makeGround } from './ground.js'
import { crossings, understory } from './wilds.js'
import { mission } from './campaign.js'
import { random, passable, stride } from './terrain.js'
import { river } from './river.js'
export { step }
export { terrainFor }
export function worldPoint(map, p, y = 0) {
  const x = centerX(map, p),
    z = centerZ(map, p)
  return new T.Vector3(x, terrainFor(map).surface(x, z) + y, z)
}
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),
  texture = new T.TextureLoader()
const cache = new Map()
export function load(key) {
  if (cache.has(key)) return cache.get(key)
  const promise = (async () => {
    if (key === 'hdr') {
      const tex = await new HDRLoader().loadAsync('/materials/forest.hdr')
      tex.mapping = T.EquirectangularReflectionMapping
      return tex
    }
    if (key.includes('.')) {
      const t = await texture.loadAsync('/materials/' + key)
      if (!key.includes('normal') && !key.includes('rough')) t.colorSpace = T.SRGBColorSpace
      t.wrapS = t.wrapT = T.RepeatWrapping
      t.anisotropy = 4
      return t
    }
    return (await gltf.loadAsync('/models/' + key + '.glb')).scene
  })()
  promise.catch(() => cache.delete(key))
  cache.set(key, promise)
  return promise
}
export function geometry(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat)
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
export const solid = (color, metalness = 0, roughness = 0.7) =>
  new T.MeshStandardMaterial({ color, metalness, roughness })
export const flat = (color, opacity = 1) =>
  new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: T.DoubleSide })
export function disc(group, r, height, mat, y, x = 0, z = 0) {
  return geometry(group, new T.CylinderGeometry(r, r * 1.03, height, 48), mat, x, y, z)
}
export function ring(group, r, width, mat, y) {
  const m = geometry(group, new T.RingGeometry(r - width, r, 80), mat, 0, y, 0)
  m.rotation.x = -Math.PI / 2
  return m
}
function radial(stops) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  stops.forEach(([n, color]) => g.addColorStop(n, color))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
const shine = radial([
  [0, '#fff'],
  [0.11, '#ffffffaa'],
  [0.33, '#ffffff4d'],
  [1, '#ffffff00'],
])
const shade = radial([
  [0, '#000f'],
  [0.44, '#000c'],
  [1, '#0000'],
])
export function shadow(parent, x, z, w, y = 0.015) {
  const m = geometry(
    parent,
    new T.PlaneGeometry(w, w, 12, 12),
    new T.MeshBasicMaterial({ map: shade, transparent: true, opacity: 0.69, depthWrite: false }),
    x,
    y,
    z,
  )
  m.rotation.x = -Math.PI / 2
  return m
}
export function glow(parent, color, size, x, y, z, opacity = 1) {
  const sprite = new T.Sprite(
    new T.SpriteMaterial({
      map: shine,
      color,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      opacity,
    }),
  )
  sprite.scale.setScalar(size)
  sprite.position.set(x, y, z)
  parent.add(sprite)
  return sprite
}
export function model(parent, source, x, y, z, height, angle = 0, cast = true) {
  // The cast is authored in units of standing height. Center each figure on its hips.
  // Headpieces and cloth should never change the placement or scale of a figure.
  if (source.userData.character) {
    const figure = cloneRig(source)
    const skeleton = figure.getObjectByProperty('isSkinnedMesh', true).skeleton
    figure.position.x = -skeleton.getBoneByName('hips').position.x
    figure.traverse((m) => {
      if (!m.isSkinnedMesh) return
      m.castShadow = cast
      m.receiveShadow = true
      m.skeleton = skeleton
    })
    const pivot = new T.Group()
    pivot.add(figure)
    pivot.position.set(x, y, z)
    pivot.rotation.y = angle
    pivot.scale.setScalar(height)
    parent.add(pivot)
    return pivot
  }
  const holder = new T.Group(),
    clone = source.clone()
  const b = new T.Box3().setFromObject(clone),
    mid = b.getCenter(new T.Vector3())
  const scale = height / (b.max.y - b.min.y)
  clone.position.sub(new T.Vector3(mid.x, b.min.y, mid.z))
  clone.traverse((m) => {
    if (!m.isMesh) return
    m.castShadow = cast
    m.receiveShadow = true
  })
  holder.add(clone)
  holder.position.set(x, y, z)
  holder.rotation.y = angle
  holder.scale.setScalar(scale)
  parent.add(holder)
  return holder
}
// Render the battlefield with all gameplay geometry and base colors first.
// Flat normals and roughness share the final shader, avoiding recompilation
// when the detail maps arrive. A failed detail request leaves the board playable.
const detailCopies = new WeakMap()
function neutral(key) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = key.endsWith('-normal.jpg') ? '#8080ff' : '#dadada'
  ctx.fillRect(0, 0, 1, 1)
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  detailCopies.set(map, [map])
  return map
}
export async function assets(state, report) {
  const { act } = mission(state)
  const names = new Set([
    'hdr',
    ...(act !== 2 ? ['fir.png'] : []),
    ...(act === 0 ? ['fern'] : []),
    'stones',
    'column',
    ...(state.map.kind % 2 ? ['idol'] : []),
    ...state.units.map((u) => u.type),
    ['abbey', 'tower', 'keep'][act],
    ...(state.index % 3 === 2 ? ['wall'] : []),
  ])
  for (const name of ['floor', 'rock', ['soil', 'ice', 'ash'][act], 'paving']) {
    names.add(name + '-diff.jpg')
  }
  let n = 0
  const out = {}
  const detail = ['floor', 'rock', ['soil', 'ice', 'ash'][act], 'paving'].map((key) => key + '-normal.jpg')
  detail.push('rock-rough.jpg')
  const later = []
  const temporary = []
  let released = false
  for (const name of detail) {
    if (cache.has(name)) names.add(name)
    else {
      const map = (out[name] = neutral(name))
      temporary.push(map)
      later.push(async () => {
        const texture = await load(name)
        if (released) return
        // WebGL texture storage is immutable once the 1px placeholder is uploaded.
        for (const copy of detailCopies.get(map)) {
          copy.dispose()
          copy.source = texture.source
          copy.needsUpdate = true
        }
      })
    }
  }
  out.backdrop = (key, add) => {
    if (out[key]) return add(out[key])
    later.push(async () => {
      const asset = await load(key)
      if (released) return
      out[key] = asset
      asset.traverse((m) => {
        if (m.isMesh && !m.material.userData.graded) {
          m.material.color.multiplyScalar(key === 'arch' ? 0.32 : 0.78)
          m.material.userData.graded = true
        }
      })
      add(asset)
    })
  }
  out.release = () => {
    released = true
    for (const map of temporary) map.dispose()
  }
  out.refine = (redraw) => {
    for (const job of later) job().then(redraw, () => console.warn('Optional scenery unavailable'))
  }
  await Promise.all(
    [...names].map(async (name) => {
      out[name] = await load(name)
      report(++n / names.size)
    }),
  )
  await MeshoptSimplifier.ready
  return out
}

// Dense source meshes stay intact for close-ups. Repeated scenery shares
// reduced triangle lists, retaining the original UV seams and materials.
const scatterIndices = new WeakMap(),
  pebbleIndices = new WeakMap()
function instanceIndex(g, small) {
  const cache = small ? pebbleIndices : scatterIndices
  if (!MeshoptSimplifier.supported || !g.index) return g.index
  if (!cache.has(g)) {
    const pos = g.attributes.position
    const target = Math.min(g.index.count, small ? 300 : g.index.count > 54000 ? 9600 : 2700)
    const [indices] = MeshoptSimplifier.simplify(
      g.index.array,
      pos.array,
      pos.data?.stride || 3,
      target,
      small ? 0.11 : 0.018,
    )
    cache.set(g, new T.BufferAttribute(indices, 1))
  }
  return cache.get(g)
}
function surface(lib, name, tint, r = 1) {
  const maps = ['diff', 'normal', 'rough'].map((mode) => {
    const source = lib[name + '-' + mode + '.jpg']
    const t = source.clone()
    detailCopies.get(source)?.push(t)
    t.repeat.set(r, r)
    t.needsUpdate = true
    return t
  })
  return new T.MeshStandardMaterial({
    map: maps[0],
    normalMap: maps[1],
    roughnessMap: maps[2],
    color: tint,
    roughness: 0.89,
  })
}
function firForest(parent, map, rng, act, edge) {
  // Radial layers of branch cards drawn with a scanned fir twig atlas.
  const positions = [],
    uv = [],
    indices = []
  function quad(a, b, c, d) {
    const i = positions.length / 3
    for (const p of [a, b, c, d]) positions.push(...p.toArray())
    uv.push(0.295, 0.1, 0.65, 0.1, 0.65, 0.615, 0.295, 0.615)
    indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  const trunks = new T.InstancedMesh(new T.CylinderGeometry(0.025, 0.25, 1, 7), solid(0x282320), 46)
  parent.add(trunks)
  for (let tree = 0; tree < 46; tree++) {
    const x = (rng() - 0.5) * 53,
      z = -edge - 4 - rng() * 18,
      h = 9 + rng() * 14
    const trunk = new T.Object3D()
    trunk.scale.set(h / 14, h, h / 14)
    trunk.position.set(x, h / 2 - 2, z)
    trunk.updateMatrix()
    trunks.setMatrixAt(tree, trunk.matrix)
    for (let i = 0; i < 170; i++) {
      const t = i / 170,
        angle = i * 2.4 + rng(),
        w = (1 - t * 0.86) * h * (0.09 + 0.09 * rng())
      const axis = new T.Vector3(Math.sin(angle), 0, Math.cos(angle))
      const side = new T.Vector3(axis.z, 0, -axis.x).multiplyScalar(w * 0.57)
      const base = new T.Vector3(x, h * (t * 0.86 + 0.14) - 2, z)
      const tip = base.clone().addScaledVector(axis, w)
      tip.y += w * (t * 0.68 - 0.65)
      quad(base.clone().sub(side), base.clone().add(side), tip.clone().add(side), tip.clone().sub(side))
      const inner = base.clone().lerp(tip, 0.42)
      const outer = tip.clone().addScaledVector(axis, 0.23 * w)
      outer.y += 0.5 * w
      quad(inner.clone().sub(side), inner.clone().add(side), outer.clone().add(side), outer.clone().sub(side))
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geometry(
    parent,
    geo,
    new T.MeshBasicMaterial({
      map,
      alphaTest: 0.42,
      side: T.DoubleSide,
      color: [0x506969, 0xb5cade, 0x42353a][act],
    }),
  )
}
export function scenery(scene, s, lib) {
  const { act } = mission(s)
  const map = s.map,
    { cells, terrain, width, height } = map
  const halfX = (width * step) / 2,
    halfZ = (height * step) / 2
  const point = (p, y) => worldPoint(map, p, y)
  const rng = random(map.key + 74)
  const cool = [0xffdfaa, 0xffefd7, 0xff915a][act]
  const fog = [0x395b64, 0x839bb1, 0x673e42][act]
  scene.background = new T.Color(fog)
  scene.fog = new T.Fog(fog, 19, 53)
  scene.environment = lib.hdr
  scene.environmentIntensity = 0.38
  const moon = new T.DirectionalLight(cool, 2.64)
  moon.position.set(-19, 21, -17)
  moon.castShadow = true
  moon.shadow.mapSize.set(2048, 2048)
  Object.assign(moon.shadow.camera, { left: -25, right: 25, bottom: -23, top: 23, near: 0.1, far: 76 })
  moon.shadow.camera.updateProjectionMatrix()
  moon.shadow.normalBias = 0.023
  moon.shadow.bias = -0.0002
  const key = new T.DirectionalLight(0x9fd6ff, 1.16)
  key.position.set(6, 7, 5)
  scene.add(moon, key, new T.HemisphereLight(0xb7d7ff, 0x574757, 0.78))
  const abyss = geometry(
    scene,
    new T.PlaneGeometry(200, 200),
    new T.MeshBasicMaterial({ color: 0x050e10 }),
    0,
    -3.3,
    0,
  )
  abyss.rotation.x = -Math.PI / 2
  const field = terrainFor(map)
  const stone = surface(lib, 'rock', 0x757870)
  const rim = solid(0x926336, 0.6, 0.35)
  makeGround(scene, field, lib, act)
  const water = river(scene, field, act, lib)
  const breeze = understory(scene, map, field, act)
  grove(scene, field, map, act, lib)
  const sunshafts = shafts(scene, map, act)
  crossings(scene, map, field, lib)
  const banks = [],
    pebbles = [],
    meadow = [],
    ruins = [],
    spires = []
  for (const p of cells) {
    const type = terrain[p],
      a = point(p)
    if (type === 'water' || field.decks.has(p)) continue
    if (type === 'rock') banks.push([a.x, a.y - 0.18, a.z, 1.08 + rng() * 0.75, rng() * 6])
    if (type === 'ruin') ruins.push([a.x, a.y - 0.14, a.z, 1.28 + rng() * 1.14, rng() * 6])
    if ((type === 'earth' && rng() < 0.66) || !passable(map, p)) {
      const angle = rng() * 6.28,
        x = a.x + Math.sin(angle) * 0.65,
        z = a.z + Math.cos(angle) * 0.65
      meadow.push([
        x,
        field.ground(x, z) - 0.03,
        z,
        (type === 'earth' ? 0.28 : 0.54) + rng() * 0.38,
        rng() * 6,
      ])
    }
    if (type === 'rock' && rng() < 0.23) spires.push(a)
    for (const d of [1, -1, stride, -stride]) {
      if (terrain[p + d] !== 'water' || rng() > 0.68) continue
      const x = a.x + (Math.abs(d) === 1 ? Math.sign(d) * 0.79 : 0) + (rng() - 0.5) * 0.4
      const z = a.z + (Math.abs(d) === 1 ? 0 : Math.sign(d) * 0.79) + (rng() - 0.5) * 0.4
      banks.push([x, field.ground(x, z) - 0.13, z, 0.28 + rng() * 0.47, rng() * 6])
    }
  }
  for (let i = 0; i < cells.length * 1.35; i++) {
    const x = (rng() - 0.5) * halfX * 2,
      z = (rng() - 0.5) * halfZ * 2
    if (field.decks.has(field.cell(x, z)) || field.ground(x, z) < -0.21) continue
    pebbles.push([x, field.ground(x, z) - 0.052, z, 0.064 + rng() ** 3 * 0.17, rng() * 6])
  }
  for (const name of ['arch', 'column', 'abbey', 'tower', 'keep', 'stones', 'fern']) {
    if (!lib[name]) continue
    lib[name].traverse((m) => {
      if (!m.isMesh || m.material.userData.graded) return
      m.material.color.multiplyScalar(
        { column: 0.16, arch: 0.32, abbey: 0.36, fern: 0.55, stones: 0.58 }[name] || 0.78,
      )
      m.material.userData.graded = true
    })
  }
  const architecture = new T.Group()
  scene.add(architecture)
  if (act !== 2) firForest(scene, lib['fir.png'], rng, act, halfZ)
  if (act !== 0) landmarks(scene, act, rng, halfX, halfZ)
  model(
    architecture,
    lib[['abbey', 'tower', 'keep'][act]],
    s.index % 2 ? -6 : 1,
    -1.7,
    -halfZ - 12,
    act === 0 ? 13 : 19,
    0.2,
    false,
  )
  for (const side of [-1, 1]) {
    lib.backdrop('arch', (asset) =>
      model(architecture, asset, side * halfX * 0.46, -0.7, -halfZ - 3.8, 4.7, side * -0.22, false),
    )
    if (act !== 1)
      lib.backdrop('idol', (asset) =>
        model(architecture, asset, side * (halfX + 1.6), -0.68, -halfZ * 0.57, 4.7, side * -0.9, false),
      )
    if (act !== 2)
      for (let i = 0; i < 4; i++) {
        const h = 2 + rng() * 4
        model(
          architecture,
          lib.column,
          side * (halfX + 2.2 + rng()),
          -0.68,
          -halfZ - 2 + i * 4.45,
          h,
          rng(),
          false,
        )
      }
    if (lib.wall) model(architecture, lib.wall, side * (halfX + 4), -0.65, -4.5, 4.8, side * 1.52, false)
  }
  const feature = map.kind % 2 === 1 ? lib.idol : lib.column
  for (const a of spires.slice(0, 3)) {
    model(architecture, feature, a.x, a.y - 0.24, a.z, 1.9 + rng() * 0.83, rng() - 0.5, false)
  }
  function perimeter(count, h) {
    const mats = []
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2
      const x = Math.cos(angle),
        z = Math.sin(angle)
      const radius = 1 / Math.max(Math.abs(x) / (halfX + 1), Math.abs(z) / (halfZ + 0.95)) + rng() * 3.8
      const size = h * (rng() * 0.7 + 0.55) * (z > 0 ? 0.68 : 1)
      const px = x * radius,
        pz = z * radius
      const y = field.ground(px, pz)
      if (y > -0.25) mats.push([px, y - size * 0.19, pz, size, rng() * 6])
    }
    return mats
  }
  const foliage = []
  function scatter(src, mats, stretch = 1, small = false) {
    src.updateMatrixWorld()
    const meshes = []
    src.traverse((m) => {
      if (m.isMesh) meshes.push(m)
    })
    meshes.forEach((m, k) => {
      const group = mats.filter((_, i) => i % meshes.length === k)
      if (!group.length) return
      const geo = m.geometry.clone().applyMatrix4(m.matrixWorld)
      geo.setIndex(instanceIndex(m.geometry, small))
      geo.computeBoundingBox()
      const box = geo.boundingBox,
        center = box.getCenter(new T.Vector3())
      geo.translate(-center.x, -box.min.y, -center.z)
      const ruin = src === lib.column
      const inst = new T.InstancedMesh(
        geo,
        ruin ? surface(lib, 'rock', [0xb2b593, 0xbcc4cc, 0xa57665][act], 1.55) : m.material,
        group.length,
      )
      const naturalWidth = Math.max(box.max.x - box.min.x, box.max.z - box.min.z)
      group.forEach(([x, y, z, height, a], i) => {
        const t = new T.Object3D()
        t.position.set(x, y, z)
        t.rotation.y = a
        if (ruin) {
          t.rotation.x = 0.14 * Math.sin(a * 5)
          t.rotation.z = 0.13 * Math.sin(a * 3)
          t.position.y -= 0.14
        }
        t.scale.setScalar(height / Math.max(0.001, box.max.y - box.min.y))
        if (src === lib.stones && height < 1.78) t.scale.y *= 1.08
        const radial = src === lib.stones ? Math.min(1, 2.38 / (naturalWidth * t.scale.x)) : 1
        t.scale.x *= stretch * radial
        t.scale.z *= stretch * radial
        t.updateMatrix()
        inst.setMatrixAt(i, t.matrix)
      })
      inst.receiveShadow = true
      inst.castShadow = !small && src !== lib.fern
      if (src === lib.fern) foliage.push(inst)
      scene.add(inst)
    })
  }
  scatter(lib.stones, pebbles, 1, true)
  scatter(lib.stones, [...banks, ...perimeter(138, 1.88)])

  if (act === 0) scatter(lib.fern, [...meadow, ...perimeter(185, 1.28)])
  const lights = []
  const edgeLight = new T.PointLight([0x78eadd, 0x68d8ff, 0xff530e][act], act === 2 ? 54 : 30, 12)
  edgeLight.position.set(0, 3, 0)
  scene.add(edgeLight)
  const torches = [
    [-halfX - 0.67, -3],
    [-halfX - 0.67, 5.3],
    [halfX + 0.67, -4],
    [halfX + 0.67, 4],
  ]
  for (const target of [-halfX * 0.49, halfX * 0.49]) {
    const anchor = ruins
      .slice()
      .sort((a, b) => Math.hypot(a[0] - target, a[2]) - Math.hypot(b[0] - target, b[2]))[0]
    if (anchor) {
      torches.push([anchor[0], anchor[2]])
      ruins.splice(ruins.indexOf(anchor), 1)
    }
  }
  scatter(lib.column, ruins, 1.72)
  for (const [x, z] of torches) {
    const h = Math.abs(x) < halfX ? 1.48 : 1.66
    disc(scene, 0.309, h + 1.45, stone, h / 2 - 0.86, x, z)
    disc(scene, 0.46, 0.085, rim, h - 0.12, x, z)
    disc(scene, 0.42, 0.045, rim, h - 0.32, x, z)
    disc(scene, 0.43, 0.045, rim, h + 0.22, x, z)
    const bowl = geometry(
      scene,
      new T.CylinderGeometry(0.42, 0.22, 0.33, 24),
      solid(0x312116, 0.78),
      x,
      h + 0.07,
      z,
    )
    bowl.castShadow = true
    const light = new T.PointLight(0xff832e, 19, 7, 1.65)
    light.position.set(x, h + 0.54, z)
    scene.add(light)
    const flame = glow(scene, 0xff9030, 2.65, x, h + 0.53, z, 0.68)
    glow(scene, 0xffeda1, 0.76, x, h + 0.33, z, 0.64)
    const animate = makeFire(scene, x, h + 0.19, z, rng() * 8)
    lights.push({ light, flame, animate })
  }
  const particles = new T.BufferGeometry()
  const pos = new Float32Array(340 * 3)
  for (let i = 0; i < pos.length; i += 3) {
    pos[i] = (rng() - 0.5) * halfX * 2.2
    pos[i + 1] = rng() * 7
    pos[i + 2] = (rng() - 0.5) * halfZ * 2.2
  }
  particles.setAttribute('position', new T.BufferAttribute(pos, 3))
  const dust = new T.Points(
    particles,
    new T.PointsMaterial({
      map: shine,
      transparent: true,
      opacity: 0.9,
      color: act === 1 ? 0xe8faff : 0xffb345,
      size: 0.102,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  scene.add(dust)
  const mist = []
  for (let i = 0; i < 16; i++) {
    const puff = glow(scene, fog, 1, rng() * 32 - 16, rng() * 2, -halfZ - rng() * 10, 0.35)
    puff.scale.set(10 + rng() * 10, 2 + rng() * 4, 1)
    mist.push(puff)
  }
  return (time, dt, profile) => {
    shadowSize(moon.shadow, profile.shadow)
    for (const mesh of foliage) mesh.count = Math.ceil(mesh.instanceMatrix.count * profile.density)
    particles.setDrawRange(0, Math.ceil(particles.attributes.position.count * profile.density))
    water(time)
    breeze(time)
    sunshafts(time)
    lights.forEach(({ light, flame, animate }, i) => {
      const flicker = 1 + Math.sin(time * 8 + i * 12) * 0.15 + Math.sin(time * 17 + i) * 0.08
      light.intensity = 11 * flicker
      flame.scale.set(2.4, 3.1 * flicker, 1)
      animate(time)
    })
    for (let i = 1; i < particles.drawRange.count * 3; i += 3) {
      pos[i] = (pos[i] + 7 + dt * (act === 1 ? -0.82 : 0.28)) % 7
      pos[i - 1] += Math.sin(time + i) * dt * 0.13
    }
    particles.attributes.position.needsUpdate = true
    mist.forEach((p, i) => (p.position.x += Math.cos(time * 0.3 + i) * dt * 0.4))
  }
}
