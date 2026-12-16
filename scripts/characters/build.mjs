import { regalia } from './regalia.mjs'
import { occlusion } from './occlusion.mjs'
import { finish, softSurface } from './finish.mjs'
import { NodeIO } from '@gltf-transform/core'
import { EXTMeshoptCompression } from '@gltf-transform/extensions'
import { reorder } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'
import * as T from 'three'
import { skeletonFor } from './bind.mjs'
import { atelier } from './geometry.mjs'
import { face } from './face.mjs'
import { heroes } from './heroes.mjs'
import { adversaries } from './adversaries.mjs'
import { profiles } from '../../src/vale/campaign.js'

await MeshoptEncoder.ready
const io = new NodeIO()
  .registerExtensions([EXTMeshoptCompression])
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const names = process.argv.slice(2)
for (const name of names.length ? names : Object.keys(profiles)) {
  if (!Object.hasOwn(profiles, name)) throw new Error('Unknown character ' + name)
  const doc = await io.read((process.env.CAST_SOURCE || '.work/cast/original') + '/' + name + '.glb')
  if (doc.getRoot().listSkins().length) throw new Error('Expected the original static figure for ' + name)
  const root = doc.getRoot(),
    scene = root.listScenes()[0],
    node = root.listNodes()[0],
    mesh = node.getMesh(),
    base = mesh.listPrimitives()[0]
  const access = (type, data, norm = false) =>
    doc.createAccessor().setBuffer(root.listBuffers()[0]).setType(type).setArray(data).setNormalized(norm)
  const g = new T.BufferGeometry(),
    pos = base.getAttribute('POSITION')
  g.setAttribute('position', new T.BufferAttribute(pos.getArray(), 3))
  g.setAttribute('normal', new T.BufferAttribute(base.getAttribute('NORMAL').getArray(), 3))
  g.setIndex(new T.BufferAttribute(base.getIndices().getArray(), 1))
  g.computeBoundingBox()
  const h = g.boundingBox.max.y - g.boundingBox.min.y
  g.translate(0, -g.boundingBox.min.y, 0)
  g.scale(1 / h, 1 / h, 1 / h)
  // Recess the old face under the new facial surface. Keep ears and hood intact.
  if (name === 'ranger' || name === 'seer') {
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const seer = name === 'seer',
        x = Math.abs(p.getX(i) * 1000 - (seer ? 2 : 86)),
        y = p.getY(i) * 1000 - (seer ? 882 : 932),
        z = p.getZ(i) * 1000
      // Tuck the original jaw inside the new underside.
      if (x < 36 && z > 35 && y < -40 && y > -95) {
        const jaw =
          T.MathUtils.smoothstep(y, -95, -64) *
          (1 - T.MathUtils.smoothstep(y, -60, -40)) *
          (1 - T.MathUtils.smoothstep(x, 24, 36)) *
          T.MathUtils.smoothstep(z, seer ? 52 : 35, seer ? 84 : 60)
        p.setY(i, p.getY(i) + jaw * (seer ? 0.011 : 0.006))
      }
      const width = seer ? 31 : 42
      const fade = T.MathUtils.smoothstep(y, -61, -45) * (1 - T.MathUtils.smoothstep(y, 12, 32))
      if (z > (seer ? 76 : 40) && x < width && fade > 0)
        p.setZ(i, (z - fade * (1 - T.MathUtils.smoothstep(x, width - 9, width)) * 11) / 1000)
    }
    g.computeBoundingBox()
  }
  const { bones, joint } = skeletonFor(g, name)
  base.getIndices().setArray(new Uint16Array(g.index.array))
  const skin = doc.createSkin(name),
    inv = [],
    nodes = new Map()
  for (const b of bones) {
    const n = doc.createNode(b.name).setTranslation(b.position.toArray())
    nodes.set(b, n)
    skin.addJoint(n)
    if (b.parent) nodes.get(b.parent).addChild(n)
    else {
      scene.addChild(n)
      skin.setSkeleton(n)
    }
    const v = joint[b.name].origin
    inv.push(...new T.Matrix4().makeTranslation(-v.x, -v.y, -v.z).elements)
  }
  skin.setInverseBindMatrices(access('MAT4', new Float32Array(inv)))
  scene.setExtras({ character: name })
  node.setName(profiles[name][0]).setSkin(skin)
  function bind(primitive, j, w) {
    const weights = new Uint8Array(w.length)
    for (let i = 0; i < w.length; i += 4) {
      let sum = 0,
        best = i
      for (let q = i; q < i + 4; q++) {
        if (w[q] > w[best]) best = q
        sum += weights[q] = Math.round(w[q] * 255)
      }
      weights[best] += 255 - sum
    }
    primitive.setAttribute('JOINTS_0', access('VEC4', new Uint8Array(j)))
    primitive.setAttribute('WEIGHTS_0', access('VEC4', weights, true))
  }
  bind(base, g.attributes.skinIndex.array, g.attributes.skinWeight.array)
  // The ranger's original cape is replaced by the pleated, embroidered train.
  if (name === 'ranger') {
    const p = g.attributes.position,
      faces = []
    for (let i = 0; i < g.index.count; i += 3) {
      const f = g.index.array.slice(i, i + 3)
      if (f.every((v) => p.getY(v) < 0.8 && p.getZ(v) < -0.062)) continue
      faces.push(...f)
    }
    base.getIndices().setArray(new Uint16Array(faces))
  }
  const mat = base.getMaterial()
  mat.setName('Sculpt').setRoughnessFactor(1).setNormalScale(0.78)
  const hero = !!heroes[name]
  for (const tex of root.listTextures()) {
    const albedo = tex === mat.getBaseColorTexture(),
      normal = tex === mat.getNormalTexture()
    const size = albedo && hero ? 2048 : albedo || (normal && hero) ? 1536 : 1024
    let image = sharp(tex.getImage()).resize(size)
    if (albedo) {
      image = image
        .modulate({ saturation: 1.13, brightness: name === 'demon' || name === 'dragon' ? 1.36 : 1.02 })
        .sharpen({ sigma: 1.05, m1: 0.65, m2: 1.25 })
    }
    if (tex === mat.getMetallicRoughnessTexture()) {
      // Preserve the artist's material boundaries while taking the mirror
      // shine off low-roughness texels on the underlying sculpt.
      image = image.linear([1, 0.76, 0.88], [0, 56, 0])
    }
    tex.setImage(
      await image
        .jpeg({ quality: albedo ? 91 : 87, chromaSubsampling: normal ? '4:4:4' : '4:2:0', mozjpeg: true })
        .toBuffer(),
    )
  }
  const tools = atelier(g, joint)
  ;(heroes[name] || adversaries[name])?.(tools)
  regalia(tools, name)
  function sculpt(expression) {
    const study = atelier(g, joint)
    face(study, name === 'seer', expression)
    return study.layers.get('face')
  }
  if (name === 'ranger' || name === 'seer') tools.layers.set('face', sculpt({}))
  let facialSurface
  let count = base.getIndices().getCount() / 3
  for (const [kind, part] of tools.layers) {
    const { p, colors, indices, j, w } = part
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    const material = doc.createMaterial(kind).setDoubleSided(true)
    const [metal, rough] = {
      metal: [0.76, 0.31],
      fabric: [0.05, 0.74],
      gem: [0.29, 0.19],
      hair: [0.04, 0.42],
      face: [0, 0.61],
    }[kind]
    material.setMetallicFactor(metal).setRoughnessFactor(rough)
    if (kind === 'gem') material.setEmissiveFactor(tools.light.map((v) => v * 0.58))
    const prim = doc.createPrimitive().setMaterial(material)
    prim.setAttribute('POSITION', access('VEC3', geo.attributes.position.array))
    prim.setAttribute('NORMAL', access('VEC3', geo.attributes.normal.array))
    prim.setAttribute('COLOR_0', access('VEC3', new Uint8Array(colors), true))
    prim.setIndices(
      access('SCALAR', p.length / 3 < 65535 ? new Uint16Array(indices) : new Uint32Array(indices)),
    )
    if (kind === 'metal') finish(doc, access, prim, material, p)
    if (['hair', 'fabric', 'face'].includes(kind)) softSurface(doc, access, prim, material, part, kind)
    if (kind === 'face') facialSurface = prim
    bind(prim, j, w)
    mesh.addPrimitive(prim)
    count += indices.length / 3
  }
  // Snap positions at 1/32768 of standing height for efficient lossless coding.
  for (const prim of mesh.listPrimitives())
    for (const key of ['POSITION', 'NORMAL', 'TEXCOORD_0']) {
      const a = prim.getAttribute(key)?.getArray()
      if (!a) continue
      const q = key === 'NORMAL' ? 1024 : 32768
      for (let i = 0; i < a.length; i++) a[i] = Math.round(a[i] * q) / q
    }
  occlusion(mesh, access)
  if (facialSurface) {
    // Isolate facial morphs so armour, capes and the base mesh never need
    // their own copies of the displacement buffers.
    mesh.removePrimitive(facialSurface)
    const targetNames = ['blink', 'lookRight', 'focus', 'soften', 'lookLeft']
    const head = doc
      .createMesh('Expression')
      .setExtras({ targetNames })
      .setWeights(targetNames.map(() => 0))
    head.addPrimitive(facialSurface)
    scene.addChild(doc.createNode('Expression').setMesh(head).setSkin(skin))
    const neutral = tools.layers.get('face').p
    for (const key of targetNames) {
      const shape = sculpt({ [key]: 1 })
      if (shape.p.length !== neutral.length) throw Error('Mismatched topology for ' + key)
      const delta = Float32Array.from(shape.p, (v, i) => Math.round((v - neutral[i]) * 131072) / 131072)
      facialSurface.addTarget(doc.createPrimitiveTarget(key).setAttribute('POSITION', access('VEC3', delta)))
    }
  }
  await doc.transform(reorder({ encoder: MeshoptEncoder, target: 'size' }))
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
  await io.write('public/models/' + name + '.glb', doc)
  console.log(name, bones.length, 'bones', count, 'triangles')
}
