import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Solid wind-swept crystals and fractured basalt flank the mountain pass.
export function landmarks(parent, act, rng, halfX, halfZ) {
  const shards = []
  const ice = act === 1
  const mat = new T.MeshStandardMaterial({
    color: ice ? 0x94d9fc : 0x271e27,
    emissive: ice ? 0x123752 : 0x1b0c09,
    roughness: ice ? 0.22 : 0.59,
    metalness: ice ? 0.23 : 0.12,
    flatShading: true,
  })
  for (let i = 0; i < 42; i++) {
    const angle = rng() * Math.PI * 2
    const x = Math.cos(angle),
      z = Math.sin(angle)
    const r = 1 / Math.max(Math.abs(x) / (halfX + 2.6), Math.abs(z) / (halfZ + 2.5)) + rng() * 2.9
    for (let n = 0; n < 5; n++) {
      const radius = 0.17 + rng() * 0.39
      const h = (z < -0.5 ? 6.6 : z < 0.12 ? 3.5 : 1.1) * (0.18 + rng() * 0.82)
      const geo = new T.CylinderGeometry(radius * 0.74, radius, h, 6, 1)
      const attr = geo.attributes.position
      for (let j = 0; j < attr.count; j++) {
        if (attr.getY(j) <= 0) continue
        const tip = Math.hypot(attr.getX(j), attr.getZ(j)) < 0.01
        const slope = attr.getX(j) * 0.67
        attr.setY(j, h / 2 + slope + (tip && ice ? radius * 1.6 : 0))
      }
      geo.rotateX((rng() - 0.5) * 0.51)
      geo.rotateZ((rng() - 0.5) * 0.49)
      geo.rotateY(rng() * 6)
      geo.translate(x * r + rng() * 1.7 - 0.85, h * 0.43 - 0.24, z * r + rng() * 1.7 - 0.85)
      shards.push(geo)
    }
  }
  const crags = new T.Mesh(mergeGeometries(shards), mat)
  crags.receiveShadow = true
  parent.add(crags)
}
