import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { leafSpray } from './grove.js'
import { random } from './terrain.js'
import { span, resolution, sea, hash } from './expanse.js'
import { model } from './scenery.js'

// Textures and instanced geometry live for the expedition. Each sector owns
// its terrain buffers, instance transforms and landmark placements only.
function forest() {
  const rng = random(273)
  const leaves = [],
    trunks = [new T.CylinderGeometry(0.065, 0.34, 5.7, 7).translate(0, 2.85, 0)]
  for (let i = 0; i < 11; i++) {
    const yaw = i * 2.39,
      y = 2.65 + i * 0.31,
      w = 1.44 - i * 0.081
    trunks.push(
      new T.CylinderGeometry(0.034, 0.12, w * 1.52, 5)
        .rotateZ(-1.06)
        .translate(w * 0.63, y, 0)
        .rotateY(yaw),
    )
    for (let j = 0; j < 7; j++) {
      const size = 1.54 + rng() * 1.62
      leaves.push(
        new T.PlaneGeometry(size, size)
          .rotateZ(rng() * 6)
          .rotateX(rng() * Math.PI)
          .rotateY(rng() * 6)
          .translate(w * 1.22 + rng() - 0.5, y + 0.5 + rng() * 0.91, rng() - 0.5)
          .rotateY(yaw),
      )
    }
  }
  return [mergeGeometries(trunks), mergeGeometries(leaves)]
}

function brush() {
  const rng = random(17),
    s = []
  for (let i = 0; i < 12; i++) {
    const h = 0.14 + rng() * 0.37
    s.push(
      new T.PlaneGeometry(0.035 + rng() * 0.05, h)
        .rotateX(rng() * 0.82)
        .translate(0, h * 0.36, rng() * 0.31)
        .rotateY(i * 2.4),
    )
  }
  return mergeGeometries(s)
}

function terrainMaterial(lib) {
  const mat = new T.MeshStandardMaterial({
    map: lib['soil-diff.jpg'],
    normalMap: lib['soil-normal.jpg'],
    roughness: 0.89,
    vertexColors: true,
  })
  mat.normalScale.set(0.66, 0.66)
  mat.onBeforeCompile = (shader) => {
    const maps = { snow: 'ice', cinder: 'ash', road: 'paving', rock: 'rock' }
    for (const [k, v] of Object.entries(maps)) shader.uniforms[k] = { value: lib[v + '-diff.jpg'] }
    shader.vertexShader =
      'attribute vec3 terrain; varying vec3 vTerrain;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTerrain=terrain;')
    shader.fragmentShader =
      'uniform sampler2D snow,cinder,road,rock; varying vec3 vTerrain;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
     vec3 grass=texture2D(map,vMapUv).rgb*vec3(1.,1.43,.68);
     vec3 stone=texture2D(rock,vMapUv*.54).rgb;
     grass=mix(grass,stone*vec3(.46,.93,.35),.37);
     vec3 ice=texture2D(snow,vMapUv).rgb*vec3(.69,.78,.95);
     vec3 ash=texture2D(cinder,vMapUv).rgb*vec3(1.7,.76,.61);
     vec3 base=mix(mix(grass,ice,min(1.,vTerrain.y)),ash,max(0.,vTerrain.y-1.));
     vec3 track=texture2D(road,vMapUv*.68).rgb*vec3(.97,.79,.60);
     vec3 surface=mix(base,track,smoothstep(.04,1.,vTerrain.x+.54*(stone.r-.1))*.92);
     diffuseColor.rgb*=mix(surface,stone*.62,vTerrain.z);
   `,
      )
  }
  return mat
}

export function regions(scene, land, lib) {
  const [trunk, crown] = forest(),
    spray = leafSpray()
  const prototypes = {
    trunk: [trunk, new T.MeshStandardMaterial({ map: lib['rock-diff.jpg'], color: 0x73513a })],
    crown: [crown, new T.MeshBasicMaterial({ map: spray, alphaTest: 0.39, side: T.DoubleSide })],
    grass: [brush(), new T.MeshBasicMaterial({ side: T.DoubleSide })],
    stone: [
      new T.IcosahedronGeometry(1, 1),
      new T.MeshStandardMaterial({ map: lib['rock-diff.jpg'], color: 0xadada3, roughness: 0.86 }),
    ],
  }
  // Clear a narrow sightline through foliage and ruins. Site materials are
  // cloned once per expedition, keeping the tactical scene's shaders intact.
  const focus = { value: new T.Vector3() }
  function cutaway(mat) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.partyCenter = focus
      shader.vertexShader =
        'varying vec3 landscapePoint;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
       #include <project_vertex>
       vec4 scenePoint=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         scenePoint=instanceMatrix*scenePoint;
       #endif
       landscapePoint=(modelMatrix*scenePoint).xyz;
     `,
        )
      shader.fragmentShader =
        'uniform vec3 partyCenter; varying vec3 landscapePoint;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
       #include <clipping_planes_fragment>
       vec3 axis=normalize(cameraPosition-partyCenter);
       vec3 delta=landscapePoint-partyCenter;
       float front=dot(axis,delta);
       float side=length(delta-axis*front);
       float cut=smoothstep(-1.,1.,front)*(1.-smoothstep(2.35,3.8,side));
       if(cut>fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837)))))discard;
     `,
        )
    }
    return mat
  }
  for (const type of ['stone', 'trunk', 'crown']) cutaway(prototypes[type][1])
  const materials = new Map()
  const mat = terrainMaterial(lib)
  const t = new T.Object3D()
  const matrix = (x, y, z, angle, w, h = w, d = w) => {
    t.position.set(x, y, z)
    t.rotation.set(0, angle, 0)
    t.scale.set(w, h, d)
    t.updateMatrix()
    return t.matrix.clone()
  }
  function build(i, j) {
    const group = new T.Group()
    const left = i * span,
      top = j * span
    group.position.set(left, 0, top)
    const g = new T.PlaneGeometry(span, span, resolution, resolution)
    g.rotateX(-Math.PI / 2)
    const pos = g.attributes.position
    const color = new Float32Array(pos.count * 3),
      terrain = new Float32Array(pos.count * 3)
    const delta = span / resolution
    for (let k = 0; k < pos.count; k++) {
      const u = (k % (resolution + 1)) * delta,
        v = Math.floor(k / (resolution + 1)) * delta,
        x = left + u,
        z = top + v
      const { height, path, climate, lush } = land.sample(x, z)
      pos.setXYZ(k, u, height, v)
      g.attributes.uv.setXY(k, x * 0.168, -z * 0.168)
      const sun = 0.69 + 0.41 * land.noise(x * 0.28, z * 0.28) + 0.24 * land.noise(x * 0.72, z * 0.72)
      const light = (0.95 + lush * 0.18) * Math.max(0.34, sun + 0.3)
      color.set([light * (1 - lush * 0.21), light, light * (1 - lush * 0.2)], k * 3)
      terrain.set([path, climate, T.MathUtils.smoothstep(height, 3.8, 7.3)], k * 3)
    }
    g.computeVertexNormals()
    // Border normals use the neighboring samples even if that chunk has been evicted.
    for (let k = 0; k < pos.count; k++) {
      const u = k % (resolution + 1),
        v = Math.floor(k / (resolution + 1))
      if (u !== 0 && v !== 0 && u !== resolution && v !== resolution) continue
      const x = left + u * delta,
        z = top + v * delta
      const a = land.height(x - delta, z) - land.height(x + delta, z),
        b = land.height(x, z - delta) - land.height(x, z + delta)
      const len = Math.hypot(a, delta * 2, b)
      g.attributes.normal.setXYZ(k, a / len, (2 * delta) / len, b / len)
    }
    g.setAttribute('terrain', new T.BufferAttribute(terrain, 3))
    g.setAttribute('color', new T.BufferAttribute(color, 3))
    const ground = new T.Mesh(g, mat)
    ground.receiveShadow = true
    group.add(ground)
    const rng = random(hash(land.seed, i, j))
    const sites = land.sites(i, j)
    const around = []
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) around.push(...land.sites(a, b))
    const entries = { grass: [], trunk: [], crown: [], stone: [] }
    for (let n = 0; n < 630; n++) {
      const u = rng() * span,
        v = rng() * span,
        x = left + u,
        z = top + v
      const s = land.sample(x, z),
        y = s.height
      if (y < sea - 0.1 || s.path > 0.59) continue
      const icy = s.climate > 0.58 && s.climate < 1.46,
        hot = s.climate >= 1.46
      if (n < 29) {
        if (
          Math.abs(x - land.road(z)) < 4.2 ||
          Math.hypot(x - land.town.x, z - land.town.z) < 13 ||
          Math.hypot(x - land.landing.x, z - land.landing.z) < 5 ||
          around.some((site) => Math.hypot(site.x - x, site.z - z) < 5) ||
          s.lush < -0.22
        )
          continue
        const tree = matrix(u, y - 0.29, v, rng() * 6, 0.58 + rng() * 0.85)
        entries.trunk.push([tree])
        if (!hot)
          entries.crown.push([
            tree,
            new T.Color(
              icy ? 0xb3cad1 : rng() < 0.21 ? 0xc48738 : rng() < 0.5 ? 0x507f37 : 0x286251,
            ).multiplyScalar(0.69 + rng() * 0.52),
          ])
      } else if (n < 74) {
        const w = 0.08 + rng() ** 4 * (y > 2.6 ? 2.45 : 0.86)
        entries.stone.push([matrix(u, y - 0.06, v, rng() * 6, w * 1.28, w * 0.94, w)])
      } else if (s.lush + rng() > 0.14 && rng() > (icy || hot ? 0.74 : 0)) {
        const c = new T.Color(hot ? 0xd77536 : icy ? 0x92a4b2 : rng() < 0.09 ? 0xebcd76 : 0x82a643)
        entries.grass.push([
          matrix(u, y - 0.05, v, rng() * 6, 0.46 + rng() * 0.91),
          c.multiplyScalar(0.26 + 0.59 * rng()),
        ])
      }
    }
    let grass
    for (const [type, instances] of Object.entries(entries)) {
      if (!instances.length) continue
      const mesh = new T.InstancedMesh(...prototypes[type], instances.length)
      if (type === 'grass') grass = mesh
      instances.forEach(([m, c], k) => {
        mesh.setMatrixAt(k, m)
        if (c) mesh.setColorAt(k, c)
      })
      mesh.castShadow = type === 'stone' || type === 'trunk'
      mesh.receiveShadow = mesh.castShadow
      group.add(mesh)
    }
    for (const site of sites) {
      const y = land.height(site.x, site.z)
      const size = site.index === undefined ? (site.model === 'tower' ? 6.8 : 4.7) : 8.9
      // The marker is the approach to the ruin. Keep the entrance open.
      const building = model(
        group,
        lib[site.model],
        site.x - left,
        Math.max(y, sea) - 0.62,
        site.z - top - 3.3,
        size,
        rng() * 0.76 - 0.38,
      )
      building.traverse((m) => {
        if (!m.isMesh) return
        const source = m.material
        if (!materials.has(source)) materials.set(source, cutaway(source.clone()))
        m.material = materials.get(source)
      })
    }
    scene.add(group)
    return { ground, group, sites, grass }
  }
  function release({ group, ground }) {
    group.removeFromParent()
    ground.geometry.dispose()
    for (const m of group.children) if (m.isInstancedMesh) m.dispose()
  }
  function dispose() {
    for (const [g, m] of Object.values(prototypes)) {
      g.dispose()
      m.dispose()
    }
    for (const material of materials.values()) material.dispose()
    spray.dispose()
    mat.dispose()
  }
  return { build, release, dispose, focus: focus.value }
}
