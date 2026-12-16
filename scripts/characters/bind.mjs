import { Bone, Uint16BufferAttribute, Float32BufferAttribute, MathUtils } from 'three'

const smooth = MathUtils.smoothstep
// Diffuse weights along the mesh, joining coincident UV seams. This keeps
// shoulders, hems and knees continuous without blending across air gaps.
function smoothSkin(g, indices, weights, boneCount) {
  const pos = g.attributes.position
  const byPosition = new Map(),
    vertex = new Uint32Array(pos.count),
    adj = []
  for (let i = 0; i < pos.count; i++) {
    const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((n) => Math.round(n * 1e5)).join(',')
    if (!byPosition.has(key)) {
      byPosition.set(key, adj.length)
      adj.push(new Set())
    }
    vertex[i] = byPosition.get(key)
  }
  const faces = g.index?.array
  for (let i = 0; i < (faces?.length ?? pos.count); i += 3) {
    for (let j = 0; j < 3; j++) {
      const k = i + j,
        l = i + ((j + 1) % 3),
        a = vertex[faces?.[k] ?? k],
        b = vertex[faces?.[l] ?? l]
      adj[a].add(b)
      adj[b].add(a)
    }
  }
  let field = new Float32Array(adj.length * boneCount)
  let buffer = new Float32Array(field.length)
  for (let i = 0; i < pos.count; i++) {
    for (let j = 0; j < 4; j++)
      if (weights[4 * i + j]) field[vertex[i] * boneCount + indices[4 * i + j]] = weights[4 * i + j]
  }
  for (let n = 0; n < 4; n++) {
    for (let k = 0; k < adj.length; k++) {
      const start = k * boneCount
      const w = adj[k].size ? 0.64 / adj[k].size : 0
      for (let j = 0; j < boneCount; j++) buffer[start + j] = field[start + j] * (adj[k].size ? 0.36 : 1)
      for (const q of adj[k]) {
        for (let j = 0; j < boneCount; j++) buffer[start + j] += w * field[q * boneCount + j]
      }
    }
    const temp = field
    field = buffer
    buffer = temp
  }
  for (let i = 0; i < pos.count; i++) {
    const start = vertex[i] * boneCount
    const top = []
    for (let j = 0; j < boneCount; j++) if (field[start + j] > 0.0001) top.push(j)
    top.sort((a, b) => field[start + b] - field[start + a])
    const selected = top.slice(0, 4)
    const sum = selected.reduce((n, j) => n + field[start + j], 0)
    for (let j = 0; j < 4; j++) {
      indices[4 * i + j] = selected[j] ?? 0
      weights[4 * i + j] = selected[j] === undefined ? 0 : field[start + selected[j]] / sum
    }
  }
}

// Flood from the soles below the hips. In a projected view, dangling sleeves
// and held objects overlap the boots, but they have no shared edges.
function groundedVertices(g) {
  const p = g.attributes.position
  const parent = Array.from({ length: p.count }, (_, i) => i),
    byPoint = new Map()
  function root(i) {
    if (parent[i] !== i) parent[i] = root(parent[i])
    return parent[i]
  }
  function join(a, b) {
    parent[root(a)] = root(b)
  }
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].join(',')
    if (byPoint.has(k)) join(i, byPoint.get(k))
    byPoint.set(k, i)
  }
  const faces = g.index.array
  for (let i = 0; i < faces.length; i += 3)
    for (let k = 0; k < 3; k++) {
      const a = faces[i + k],
        b = faces[i + ((k + 1) % 3)]
      if (p.getY(a) < 0.48 && p.getY(b) < 0.48) join(a, b)
    }
  const feet = new Set()
  for (let i = 0; i < p.count; i++) if (p.getY(i) < 0.012) feet.add(root(i))
  return parent.map((_, i) => feet.has(root(i)))
}
// Source meshes face +Z. Joint locations are fractions of standing height,
// with different proportions for armored, robed, winged and four-legged figures.
export function skeletonFor(g, type) {
  if (!g.boundingBox) g.computeBoundingBox()
  const { min, max } = g.boundingBox
  const h = max.y - min.y
  const wolf = type === 'wolf',
    dragon = type === 'dragon',
    winged = dragon || type === 'demon'
  const bulky = type === 'troll' || type === 'golem',
    robe = type === 'lich' || type === 'seer'
  const offset = { ranger: 0.087, bone: 0.039, troll: 0.03 }[type] || 0
  const bones = [],
    joint = {}
  function add(name, x, y, z, parent) {
    x += offset
    const bone = new Bone()
    bone.name = name
    bone.position.set(x * h, min.y + y * h, z * h)
    if (parent) {
      bone.position.sub(joint[parent].origin)
      joint[parent].bone.add(bone)
    }
    joint[name] = { bone, index: bones.length, origin: { x: x * h, y: min.y + y * h, z: z * h } }
    bones.push(bone)
  }
  add('hips', 0, 0.47, 0)
  add('spine', 0, wolf ? 0.57 : 0.48, 0, 'hips')
  add('head', 0, wolf ? 0.66 : bulky ? 0.74 : 0.81, wolf ? 0.24 : dragon ? 0.23 : 0, 'spine')
  for (const s of [-1, 1]) {
    for (const pair of wolf ? ['hind', 'fore'] : ['hind']) {
      const prefix = pair + s
      const x = s * (wolf ? 0.085 : bulky ? 0.16 : 0.085),
        z = wolf ? (pair === 'fore' ? 0.32 : -0.32) : 0
      add(prefix, x, wolf ? 0.58 : 0.46, z, 'hips')
      add('knee' + prefix, x, 0.235, z + 0.018, prefix)
      add('ankle' + prefix, x, 0.069, z, 'knee' + prefix)
    }
    if (!wolf) {
      add('arm' + s, s * (bulky ? 0.24 : 0.144), 0.747, 0, 'spine')
      add('elbow' + s, s * (bulky ? 0.31 : 0.17), 0.577, 0.03, 'arm' + s)
    }
    if (winged) add('wing' + s, s * (dragon ? 0.165 : 0.114), dragon ? 0.53 : 0.69, -0.08, 'spine')
  }
  if (type === 'ranger' || type === 'seer') {
    for (const s of [-1, 1]) {
      add('lock' + s, s * 0.045, 0.89, 0.06, 'head')
      add('tip' + s, s * 0.05, 0.818, 0.08, 'lock' + s)
    }
  }
  // Garran clasps both hands around a single hilt. Move them together.
  if (type === 'guard') add('grip', 0, 0.744, 0, 'spine')
  if (wolf || dragon) add('tail', 0, 0.48, -0.36, 'hips')
  if (['ranger', 'guard', 'seer'].includes(type)) {
    add('mantle', 0, 0.784, -0.062, 'spine')
    add('hem', 0, 0.48, -0.11, 'mantle')
  }
  {
    const grounded = groundedVertices(g)
    const positions = g.attributes.position
    const indices = new Uint16Array(positions.count * 4),
      weights = new Float32Array(indices.length)
    for (let i = 0; i < positions.count; i++) {
      const x = positions.getX(i) / h - offset,
        y = (positions.getY(i) - min.y) / h,
        z = positions.getZ(i) / h
      const side = x < 0 ? -1 : 1,
        ax = Math.abs(x)
      const entries = []
      function mix(a, b, t) {
        entries.push([joint[a].index, 1 - t], [joint[b].index, t])
      }
      const staff =
        type === 'seer' ? z > 0.099 && (y > 0.61 ? x < -0.143 : x < -0.176) : robe && x < -0.14 && z > 0.095
      const cape = (type === 'ranger' || type === 'bone') && z < -(type === 'ranger' ? 0.071 : 0.11)
      const held =
        (type === 'ranger' || type === 'bone' || type === 'shade') &&
        x < -0.155 &&
        !cape &&
        (z > 0.025 || ax > 0.215)
      const wing = winged && ax > (dragon ? 0.23 : 0.14) && (dragon || z < -0.016) && y > 0.14
      if (type === 'lich' && y < 0.64) {
        // The Grave Cantor's tattered sleeves are fused with the robe at the hem.
        const blend = smooth(y, 0.12, 0.58) * smooth(ax, 0.126, 0.2)
        mix('hips', 'elbow' + side, blend * 0.78)
      } else if (
        y < 0.48 &&
        grounded[i] &&
        ['bone', 'shade', 'demon', 'golem', 'troll', 'ranger'].includes(type)
      ) {
        const leg = 'hind' + side
        if (y > 0.34) mix(leg, 'hips', smooth(y, 0.34, 0.474))
        else if (y > 0.13) mix('knee' + leg, leg, smooth(y, 0.18, 0.3))
        else mix('ankle' + leg, 'knee' + leg, smooth(y, 0.04, 0.13))
      } else if (y < 0.48 && !grounded[i] && (bulky || type === 'shade')) mix('elbow' + side, 'arm' + side, 0)
      else if (type === 'demon' && y < 0.48 && z < -0.039 && (ax < 0.19 || z > -0.081))
        mix('hips', 'spine', smooth(y, 0.23, 0.55))
      else if (type === 'seer' && staff) mix('arm-1', 'elbow-1', 0.72)
      else if (type === 'guard' && z > 0.075 && y > 0.59 && y < 0.682)
        mix('grip', 'spine', smooth(y, 0.655, 0.705))
      else if (type === 'guard' && Math.abs(x) < 0.14 && y > 0.22 && y < 0.56 && z < 0.144)
        mix('hips', 'spine', 0)
      else if (type === 'ranger' && z < -0.07 && y < 0.82) mix('hem', 'mantle', smooth(y, 0.28, 0.61))
      else if (type === 'seer' && y < 0.48 && grounded[i]) mix('hem', 'hips', smooth(y, 0.05, 0.48))
      else if (type === 'seer' && x > 0.13 && y < 0.48) mix('elbow1', 'arm1', 0.26)
      else if (type === 'seer' && x < -0.13 && y < 0.48) mix('elbow-1', 'arm-1', 0.28)
      else if (type === 'seer' && x > 0.19 && y > 0.26) mix('elbow1', 'arm1', 1 - smooth(x, 0.17, 0.23))
      else if (type === 'seer' && x < -0.19 && y > 0.26) mix('elbow-1', 'arm-1', 0.28)
      else if (cape) mix('hips', 'spine', smooth(y, 0.21, 0.76))
      else if (held && y < 0.56) mix('elbow' + side, 'arm' + side, smooth(y, 0.5, 0.66))
      else if (type === 'guard' && (z > 0.15 || (y > 0.51 && ax > 0.126 && z > -0.046))) {
        mix('grip', 'spine', smooth(y, 0.65, 0.79))
      } else if (wing) mix('spine', 'wing' + side, smooth(ax, dragon ? 0.19 : 0.14, dragon ? 0.32 : 0.24))
      else if ((wolf && z < -0.51) || (dragon && z < -0.39)) mix('hips', 'tail', smooth(-z, 0.39, 0.57))
      else if ((wolf && y > 0.48 && z > 0.18) || (dragon && z > 0.24))
        mix('spine', 'head', smooth(z, 0.19, 0.36))
      else if (wolf && (Math.abs(z) < 0.14 || y > 0.6)) mix('hips', 'spine', smooth(z, -0.18, 0.18))
      else if (staff) mix('arm' + side, 'elbow' + side, 0.72)
      // Separate the flared skirt from the sleeves where they overlap in height.
      else if (robe && y < 0.51 && (y < 0.24 || ax < 0.19 - 0.12 * (y - 0.24)))
        mix('hips', 'spine', smooth(y, 0.36, 0.56))
      // Keep Lyra's jaw attached to the facial sculpt when her head tilts back.
      else if (type === 'seer' && y > 0.75 && ax < 0.125) mix('spine', 'head', smooth(y, 0.75, 0.82))
      else if (!wolf && !dragon && y > 0.77 && ax < 0.125) mix('spine', 'head', smooth(y, 0.78, 0.88))
      else if (
        !wolf &&
        !dragon &&
        type !== 'guard' &&
        ax > (bulky ? 0.245 : 0.143) &&
        y > 0.25 - 0.12 * (ax > 0.25)
      ) {
        if (y > 0.66) mix('arm' + side, 'spine', smooth(y, 0.68, 0.84))
        else mix('elbow' + side, 'arm' + side, smooth(y, 0.51, 0.64))
      } else if (y > (wolf ? 0.61 : 0.475) || (type === 'guard' && ax < 0.035 && z > 0.06)) {
        mix('hips', 'spine', smooth(y, 0.47, 0.645))
      } else {
        const leg = (wolf && z > 0 ? 'fore' : 'hind') + side
        const fixed = !wolf && !dragon && ((z < -0.07 && y > 0.15) || (ax > 0.19 && !bulky) || ax < 0.02)
        if (fixed) mix('hips', 'spine', smooth(y, 0.38, 0.56))
        else if (y > 0.34) mix(leg, 'hips', smooth(y, 0.34, wolf ? 0.61 : 0.474))
        else if (y > 0.13) mix('knee' + leg, leg, smooth(y, 0.18, 0.3))
        else mix('ankle' + leg, 'knee' + leg, smooth(y, 0.04, 0.13))
      }
      for (const [j, [index, w]] of entries.entries()) {
        indices[4 * i + j] = index
        weights[4 * i + j] = w
      }
    }
    // The Warden was sculpted with a pedestal. Only animate his figure.
    if (type === 'guard' && g.index) {
      const triangles = []
      for (let i = 0; i < g.index.count; i += 3) {
        const face = [g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)]
        if (face.some((v) => positions.getY(v) > min.y + 0.049 * h)) triangles.push(...face)
      }
      g.setIndex(triangles)
    }
    smoothSkin(g, indices, weights, bones.length)
    g.setAttribute('skinIndex', new Uint16BufferAttribute(indices, 4))
    g.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4))
  }
  return { bones, joint }
}
