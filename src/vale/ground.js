import * as T from 'three'
import { waterline } from './landscape.js'

// All three materials use continuous world UVs. Blend their normals too,
// so the light catches individual stones where a trail breaks into moss.
export function makeGround(scene, field, lib, act) {
  const { cols, rows, halfX, halfZ, elevation, trail, occlusion, growth, noise } = field
  const g = new T.PlaneGeometry(halfX * 2, halfZ * 2, cols - 1, rows - 1)
  g.rotateX(-Math.PI / 2)
  const pos = g.attributes.position
  const paint = new Float32Array(pos.count * 3)
  const colors = new Float32Array(pos.count * 3)
  const light = new T.Color()
  const meadow = new T.Color([0x81b568, 0xc0d4ec, 0x94858f][act])
  const dry = new T.Color([0x96905d, 0xe3efff, 0xae7761][act])
  for (let i = 0; i < pos.count; i++) {
    const h = elevation[i],
      x = pos.getX(i),
      z = pos.getZ(i)
    const damp = T.MathUtils.smoothstep(waterline - h, -0.27, 0.05)
    const moss = growth[i]
    const canopy =
      noise(x * 0.31, z * 0.31) + 0.45 * noise(x * 0.92, z * 0.92) + 0.24 * noise(x * 1.94, z * 1.94)
    const sun = T.MathUtils.smoothstep(canopy, -0.36, 0.74)
    const bright = act === 0 ? 0.33 + sun * 0.95 : 0.65 + sun * 0.44
    light.setRGB(0.67 + 0.53 * sun, 0.92, 1.2 - 0.34 * sun)
    light.multiplyScalar(occlusion[i] * bright * (1 - damp * 0.56))
    light.toArray(colors, 3 * i)
    paint[3 * i] = trail[i]
    paint[3 * i + 1] = moss
    paint[3 * i + 2] = damp
    pos.setY(i, h)
    g.attributes.uv.setXY(i, x * 0.198, -z * 0.198)
  }
  g.computeVertexNormals()
  g.setAttribute('color', new T.BufferAttribute(colors, 3))
  g.setAttribute('biome', new T.BufferAttribute(paint, 3))
  const name = ['soil', 'ice', 'ash'][act]
  const m = new T.MeshStandardMaterial({
    map: lib[name + '-diff.jpg'],
    normalMap: lib[name + '-normal.jpg'],
    vertexColors: true,
    roughness: 0.88,
  })
  m.normalScale.set(0.82, 0.82)
  m.onBeforeCompile = (shader) => {
    const u = shader.uniforms
    u.roadMap = { value: lib['paving-diff.jpg'] }
    u.roadNormal = { value: lib['paving-normal.jpg'] }
    u.bankMap = { value: lib['rock-diff.jpg'] }
    u.meadow = { value: meadow }
    u.dry = { value: dry }
    u.biomeId = { value: act }
    shader.vertexShader =
      'attribute vec3 biome; varying vec3 vBiome;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vBiome = biome;')
    shader.fragmentShader =
      `
     uniform sampler2D roadMap,roadNormal,bankMap;
     uniform vec3 meadow,dry;
     uniform int biomeId;
     varying vec3 vBiome;
   ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
     vec3 soil=texture2D(map,vMapUv).rgb;
     vec3 stone=texture2D(roadMap,vMapUv*.74).rgb;
     vec3 bank=texture2D(bankMap,vMapUv*1.36).rgb;
     float roughEdge=clamp(.76*stone.g+1.33*bank.g-.28,-.35,.35);
     float path=smoothstep(.22,.91,vBiome.r+roughEdge);
     float moisture=clamp(vBiome.b+roughEdge*.32,0.,1.);
     vec3 dirt=soil*mix(dry,meadow,vBiome.g);
     if(biomeId==0){
       dirt*=2.05;
       dirt+=bank*vec3(.11,.27,.07)*vBiome.g;
     }
     if(biomeId==2)dirt*=2.1;
     vec3 track=mix(soil*(biomeId==0?vec3(.87,.75,.56):vec3(.86)),stone*vec3(.87,.79,.69),.15+.42*path);
     if(biomeId==1)track=mix(track,soil*.9,.42);
     if(biomeId==2)track*=vec3(1.,.67,.51);
     vec3 surface=mix(dirt,track,path*.83);
     diffuseColor.rgb*=mix(surface,bank*.79,moisture);
   `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
     vec3 a=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
     vec3 b=texture2D(roadNormal,vMapUv*.74).xyz*2.-1.;
     vec3 mapN=mix(a,b,path*.87);
     mapN.xy*=normalScale;
     normal=normalize(tbn*mapN);
   `,
        )
  }
  const mesh = new T.Mesh(g, m)
  mesh.receiveShadow = true
  scene.add(mesh)
}
