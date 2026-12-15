import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { random } from './terrain.js'
import { step } from './landscape.js'

// A small branching spray of leaves. Reuse its silhouette at many angles
// around each crown, with darker foliage on the underside.
export function leafSpray() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d'),
    rng = random(314159)
  for (let n = 0; n < 36; n++) {
    const angle = rng() * Math.PI * 2
    const l = 26 + 76 * rng()
    const x = 128 + Math.cos(angle) * l,
      y = 128 + Math.sin(angle) * l
    ctx.strokeStyle = '#514940'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(128, 128)
    ctx.lineTo(x, y)
    ctx.stroke()
    for (let i = 0; i < 18; i++) {
      const along = 0.36 + rng() * 0.66
      const u = 128 + (x - 128) * along,
        v = 128 + (y - 128) * along
      const a = angle + (i % 2 ? 1 : -1) * (0.44 + rng() * 1.08)
      const size = 5 + rng() * 10
      const lum = Math.floor(70 + 54 * along + 125 * rng())
      ctx.fillStyle = 'rgb(' + lum + ',' + lum + ',' + lum + ')'
      ctx.beginPath()
      ctx.ellipse(u + Math.cos(a) * size, v + Math.sin(a) * size, size, size * 0.53, a, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

export function grove(scene, field, map, act, lib) {
  const rng = random(map.key ^ 0x9cad80)
  const wood = [],
    leaves = []
  const halfX = (map.width * step) / 2,
    halfZ = (map.height * step) / 2
  const up = new T.Vector3(0, 1, 0)
  const V = T.Vector3
  function branch(a, b, r, s) {
    const axis = b.clone().sub(a)
    const m = a.clone().lerp(b, 0.5)
    const g = new T.CylinderGeometry(s, r, axis.length() * 1.09, 7)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, axis.normalize()))
    wood.push(g.translate(m.x, m.y, m.z))
  }
  function tree(x, z, h) {
    const foot = new V(x, field.ground(x, z) - 0.39, z)
    const oak = rng()
    const foliage = new T.Color(
      act === 1 ? 0x86a9af : oak < 0.2 ? 0xd89a35 : oak < 0.56 ? 0x4e8c54 : 0x9eb04d,
    )
    const nodes = [foot]
    const drift = rng() - 0.5
    for (let j = 1; j <= 6; j++) {
      const a = nodes[j - 1]
      const b = new V(
        a.x + (rng() - 0.5 + drift) * h * 0.114,
        a.y + h * 0.15,
        a.z + (rng() - 0.5) * h * 0.14,
      )
      branch(a, b, h * (j === 1 ? 0.098 : 0.067 - 0.009 * j), h * (0.058 - 0.009 * j))
      nodes.push(b)
    }
    for (let j = 0; j < 6; j++) {
      const a = j * 1.05
      const root = new V(x + h * 0.163 * Math.cos(a), foot.y + 0.24, z + h * 0.163 * Math.sin(a))
      branch(nodes[1], root, h * 0.044, 0.043)
    }
    for (let j = 0; j < 13; j++) {
      const angle = j * 2.4 + rng(),
        w = h * (0.22 + 0.16 * rng()) * (1 - j / 23)
      const a = nodes[2 + Math.floor(j / 3)]
      const b = a
        .clone()
        .add(new V(Math.sin(angle) * w * 0.67, h * (0.05 + rng() * 0.15), Math.cos(angle) * w * 0.67))
      const c = b
        .clone()
        .add(new V(Math.sin(angle + 0.25) * w * 0.37, h * 0.116, Math.cos(angle + 0.25) * w * 0.37))
      branch(a, b, h * 0.026, h * 0.013)
      branch(b, c, h * 0.014, h * 0.004)
      if (act === 2) continue
      for (let q = 0; q < 14; q++) {
        const theta = q * 2.4,
          r = rng() * 0.115 * h
        const mat = new T.Object3D()
        mat.position.set(
          c.x + Math.cos(theta) * r,
          c.y + (rng() - 0.51) * h * 0.135,
          c.z + Math.sin(theta) * r,
        )
        mat.rotation.set((rng() - 0.5) * 2.8, rng() * Math.PI * 2, rng() * 3)
        mat.scale.setScalar((0.19 + rng() * 0.24) * h)
        mat.updateMatrix()
        const strength = (0.25 + (0.94 * (mat.position.y - c.y + h * 0.1)) / (0.2 * h)) * (0.55 + j * 0.046)
        leaves.push([mat.matrix, foliage.clone().multiplyScalar(strength)])
      }
    }
  }
  for (let i = 0; i < 43; i++) {
    const a = (i / 43) * Math.PI * 2,
      x = Math.cos(a),
      z = Math.sin(a)
    const distance = 1 / Math.max(Math.abs(x) / (halfX + 4.5), Math.abs(z) / (halfZ + 4.5)) + rng() * 5.9
    const u = x * distance,
      v = z * distance
    if (field.ground(u, v) < -0.32) continue
    const size = (6 + rng() * 7) * (v > halfZ ? 0.29 : v > 0 ? 0.58 : 1)
    tree(u, v, size)
  }
  if (!wood.length) return
  const trees = new T.Mesh(
    mergeGeometries(wood),
    new T.MeshStandardMaterial({ color: 0x574339, map: lib['rock-diff.jpg'], roughness: 0.92 }),
  )
  trees.castShadow = trees.receiveShadow = true
  scene.add(trees)
  if (!leaves.length) return
  const mat = new T.MeshBasicMaterial({ map: leafSpray(), side: T.DoubleSide, alphaTest: 0.39 })
  const canopy = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, leaves.length)
  leaves.forEach(([matrix, c], i) => {
    canopy.setMatrixAt(i, matrix)
    canopy.setColorAt(i, c)
  })
  scene.add(canopy)
}

// Soft tapered shafts descend at the same angle as the key light.
export function shafts(scene, map, act) {
  const rng = random(map.key ^ 0x312c5)
  const clock = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
    uniforms: { clock, color: { value: new T.Color([0xffdb91, 0xaccfff, 0xf66c32][act]) } },
    vertexShader: `
    varying vec2 vUv;
    void main(){
      vUv=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `
    varying vec2 vUv;
    uniform vec3 color;
    uniform float clock;
    void main(){
      float x=vUv.x;
      float w=sin(x*21.+clock*.43)*.13+.5+.12*sin(x*43.-clock*.24)+.06*sin(x*81.);
      float intensity=pow(max(0.,sin(x*3.14159)),2.5)*w;
      float fade=smoothstep(.02,.58,vUv.y)*(1.-smoothstep(.77,1.,vUv.y));
      gl_FragColor=vec4(color,intensity*fade*.22);
    }`,
  })
  const rays = []
  for (let i = 0; i < 21; i++) {
    const x = (rng() - 0.45) * map.width * step,
      z = (rng() - 0.61) * map.height * step
    const g = new T.PlaneGeometry(1, 1)
    const p = g.attributes.position
    const width = 0.95 + rng() * 4.1
    for (let j = 0; j < p.count; j++) {
      const t = p.getY(j) + 0.5
      const w = p.getX(j) * width * (1.37 - 0.86 * t)
      p.setXYZ(j, x + w - 10 * t, 10.8 * t - 0.25, z - w * 0.36 - 8.77 * t)
    }
    rays.push(g)
  }
  const raysMesh = new T.Mesh(mergeGeometries(rays), material)
  raysMesh.renderOrder = 1
  scene.add(raysMesh)
  return (t) => (clock.value = t)
}
