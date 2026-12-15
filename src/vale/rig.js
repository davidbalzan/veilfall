import {
  Bone,
  SkinnedMesh,
  Skeleton,
  Uint16BufferAttribute,
  Float32BufferAttribute,
  MathUtils,
} from 'three'

const smooth = MathUtils.smoothstep
const pulse = (t, start, peak, finish) => smooth(t, start, peak) * (1 - smooth(t, peak, finish))
const tau = Math.PI * 2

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

// Source meshes face +Z. Joint locations are fractions of standing height,
// with different proportions for armored, robed, winged and four-legged figures.
function skeletonFor(g, type) {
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
  // Garran clasps both hands around a single hilt. Move them together.
  if (type === 'guard') add('grip', 0, 0.744, 0, 'spine')
  if (wolf || dragon) add('tail', 0, 0.48, -0.36, 'hips')
  if (!g.attributes.skinWeight) {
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
      const staff = robe && x < -0.14 && z > 0.095
      const cape = (type === 'ranger' || type === 'bone') && z < -(type === 'ranger' ? 0.071 : 0.11)
      const held =
        (type === 'ranger' || type === 'bone' || type === 'shade') &&
        x < -0.155 &&
        !cape &&
        (z > 0.025 || ax > 0.215)
      const wing = winged && ax > (dragon ? 0.23 : 0.14) && (dragon || z < -0.016) && y > 0.14
      if (cape) mix('hips', 'spine', smooth(y, 0.21, 0.76))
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
  const b = (name) => joint[name].bone
  function pose(
    t,
    { stride = 0, walk = 0, action = '', progress = 0, recoil = 0, fall = 0, guard = false, still = false },
  ) {
    const attack = action === 'strike' || action === 'rush',
      magic = action === 'spell' || action === 'heal'
    const windup = pulse(progress, 0, 0.26, 0.56)
    const impact = pulse(progress, 0.3, 0.54, 1)
    const cast = pulse(progress, 0.03, 0.44, 0.98)
    const brace = guard ? 0.84 : action === 'guard' ? cast : 0
    const swing = attack ? impact - windup * 0.64 : 0
    const breath = still ? 0 : Math.sin(t * 2.15),
      sway = still ? 0 : Math.sin(t * 1.31)
    const phase = stride * tau
    const gait = walk * (robe ? 0.42 : dragon ? 0.12 : 1)
    const stepLift = gait * Math.abs(Math.sin(phase))
    const bob = stepLift * (wolf ? 0.039 : 0.028) + breath * 0.004
    const lift = type === 'lich' || dragon ? 0.04 + 0.024 * breath + walk * 0.16 : 0
    b('hips').position.y =
      joint.hips.origin.y + h * (bob + lift - 0.035 * brace - 0.038 * windup - 0.07 * fall)
    b('hips').position.z = h * (0.12 * swing - 0.06 * recoil)
    b('hips').rotation.set(
      0.08 * walk - 0.84 * fall,
      0.075 * Math.cos(phase) * gait,
      0.018 * sway + 0.29 * fall,
    )
    b('spine').rotation.set(
      0.035 * breath + 0.23 * swing - 0.31 * recoil + 0.19 * brace - 0.14 * (magic ? cast : 0),
      0.07 * sway + 0.47 * swing - 0.15 * Math.cos(phase) * gait,
      0.025 * breath + 0.09 * recoil,
    )
    b('head').rotation.set(
      -0.04 * breath + 0.14 * impact - 0.19 * recoil,
      0.23 * sway - 0.2 * swing,
      0.04 * sway,
    )
    for (const s of [-1, 1]) {
      const footPhase = phase + (s < 0 ? Math.PI : 0)
      for (const pair of wolf ? ['hind', 'fore'] : ['hind']) {
        const leg = pair + s
        const angle = footPhase + (pair === 'fore' ? Math.PI : 0)
        const flex = Math.max(0, Math.sin(angle)) * gait
        const thigh = 0.47 * Math.cos(angle) * gait - 0.33 * flex - 0.21 * brace
        const knee = 0.72 * flex + brace * 0.43
        b(leg).rotation.x = thigh
        b('knee' + leg).rotation.x = knee
        b('ankle' + leg).rotation.x = -(thigh + knee) * 0.81
      }
      if (!wolf) {
        const raising = magic ? cast * (s === -1 ? 0.74 : 0.53) : 0
        b('arm' + s).rotation.set(
          -0.29 * Math.cos(footPhase) * gait + 0.028 * breath - 0.58 * swing - 0.3 * brace - raising,
          0.21 * s * swing,
          s * (0.025 * sway + raising * 0.53 + 0.08 * brace),
        )
        b('elbow' + s).rotation.x = -0.26 * cast - 0.16 * brace - 0.12 * walk
      }
      if (winged)
        b('wing' + s).rotation.z =
          s *
          ((still ? 0 : Math.sin(t * 4.4)) * (dragon ? 0.28 : 0.12) +
            walk * 0.24 * Math.sin(phase) +
            cast * 0.24)
    }
    if (type === 'guard') {
      const lift = 0.48 * windup + 0.23 * impact + 0.17 * brace + 0.105 * walk
      b('grip').rotation.set(-lift, 0.24 * swing, 0.17 * swing)
    }
    if (wolf || dragon) b('tail').rotation.y = 0.25 * sway + 0.18 * Math.sin(phase) * walk
  }
  return { bones, pose }
}
export function rig(body, type) {
  const poses = [],
    meshes = []
  body.traverse((m) => {
    if (m.isMesh && !m.isSkinnedMesh) meshes.push(m)
  })
  for (const src of meshes) {
    const { bones, pose } = skeletonFor(src.geometry, type)
    const skin = new SkinnedMesh(src.geometry, src.material)
    skin.position.copy(src.position)
    skin.quaternion.copy(src.quaternion)
    skin.scale.copy(src.scale)
    skin.castShadow = skin.receiveShadow = true
    skin.add(bones[0])
    src.parent.add(skin)
    src.removeFromParent()
    skin.updateWorldMatrix(true, true)
    skin.bind(new Skeleton(bones))
    poses.push(pose)
  }
  return (time, frame) => {
    for (const pose of poses) pose(time, frame)
  }
}
