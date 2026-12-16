import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { Vector3 } from 'three'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { profiles } from '../src/vale/campaign.js'
import { rig } from '../src/vale/rig.js'

// Use the shipped geometry. Skip texture decoding, which needs a browser.
async function figure(type) {
  const data = readFileSync(new URL('../public/models/' + type + '.glb', import.meta.url))
  const size = data.readUInt32LE(12)
  const json = JSON.parse(data.toString('utf8', 20, 20 + size))
  delete json.materials
  delete json.images
  delete json.textures
  for (const mesh of json.meshes) for (const primitive of mesh.primitives) delete primitive.material
  data.fill(32, 20, 20 + size)
  data.write(JSON.stringify(json), 20, size)
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.length), '')
  return scene
}

test('every figure has normalized skinning and deforms in motion and combat', async () => {
  for (const type of Object.keys(profiles)) {
    const body = await figure(type)
    const pose = rig(body, type)
    const skin = body.getObjectByProperty('isSkinnedMesh', true)
    assert.equal(body.userData.character, type)
    const layers = []
    body.traverse((m) => {
      if (m.isSkinnedMesh) layers.push(m)
    })
    assert.ok(layers.length >= 3, type)
    for (const layer of layers) {
      assert.equal(layer.skeleton.bones[0], skin.skeleton.bones[0])
      const { skinWeight, skinIndex, position } = layer.geometry.attributes
      for (let i = 0; i < position.count; i++) {
        let total = 0
        for (let j = 0; j < 4; j++) {
          total += skinWeight.getComponent(i, j)
          assert.ok(skinIndex.getComponent(i, j) < skin.skeleton.bones.length, type)
        }
        assert.ok(Math.abs(total - 1) < 1e-5, type)
      }
    }
    const { position } = skin.geometry.attributes
    function sample(frame) {
      pose(0, frame)
      body.updateMatrixWorld(true)
      return Array.from({ length: 256 }, (_, i) =>
        skin.getVertexPosition(Math.floor((i * position.count) / 256), new Vector3()),
      )
    }
    const idle = sample({})
    for (const frame of [
      { walk: 1, stride: 0.13 },
      { action: 'strike', progress: 0.55 },
      { recoil: 1 },
      { fall: 1 },
    ]) {
      const posed = sample(frame)
      const changes = posed.map((p, i) => p.distanceTo(idle[i]))
      assert.ok(changes.every(Number.isFinite), type)
      assert.ok(changes.filter((x) => x > 1e-5).length > 20, type)
    }
    const bone = (name) => skin.skeleton.getBoneByName(name)
    pose(0, { walk: 1, stride: 0 })
    assert.ok(bone('hind1').rotation.x * bone('hind-1').rotation.x < 0, type)
    if (type === 'wolf') assert.ok(bone('hind1').rotation.x * bone('fore1').rotation.x < 0)
    pose(0, { action: 'spell', progress: 0.44 })
    if (type === 'dragon' || type === 'demon') assert.ok(bone('wing1').rotation.z > 0)
    if (type === 'seer' || type === 'ranger') assert.ok(bone('arm-1').rotation.x < -0.5)
  }
})

test('duplicate miniatures pose independently and cloth follows the step', async () => {
  const source = await figure('ranger')
  const a = clone(source),
    b = clone(source)
  const pose = rig(a, 'ranger')
  pose(1, { walk: 1, stride: 0.13 })
  assert.notEqual(a.getObjectByName('hem').rotation.x, 0)
  assert.equal(Math.abs(b.getObjectByName('hem').rotation.x), 0)
  assert.equal(Math.abs(source.getObjectByName('hem').rotation.x), 0)
  pose(0, { still: true })
  assert.equal(Math.abs(a.getObjectByName('hem').rotation.x), 0)
})
test('swinging arms never stretch grounded boots or pull the skirt with the staff', async () => {
  for (const type of ['bone', 'golem', 'troll', 'shade', 'ranger', 'seer']) {
    const body = await figure(type)
    const { geometry, skeleton } = body.getObjectByProperty('isSkinnedMesh', true)
    const { position, skinWeight, skinIndex } = geometry.attributes
    for (let i = 0; i < position.count; i++) {
      if (position.getY(i) > (type === 'seer' ? 0.12 : 0.044)) continue
      if (type === 'seer' && position.getX(i) < -0.176 && position.getZ(i) > 0.099) continue
      for (let j = 0; j < 4; j++) {
        if (skinWeight.getComponent(i, j) < 0.05) continue
        const name = skeleton.bones[skinIndex.getComponent(i, j)].name
        assert.doesNotMatch(name, /^(arm|elbow)/, type + ' ' + i)
      }
    }
  }
})

test('facial shapes move independently, respond to combat and reset for reduced motion', async () => {
  for (const type of ['ranger', 'seer']) {
    const source = await figure(type)
    const body = clone(source)
    const pose = rig(body, type)
    const face = body.getObjectByName('Expression')
    const channels = face.morphTargetDictionary
    const weight = (name) => face.morphTargetInfluences[channels[name]]
    for (const name of ['lookLeft', 'lookRight', 'blink', 'soften', 'focus']) {
      const displacement = face.geometry.morphAttributes.position[channels[name]]
      assert.equal(displacement.count, face.geometry.attributes.position.count)
      assert.ok(displacement.array.some((x) => Math.abs(x) > 0.0005))
      assert.ok(displacement.array.every((x) => Math.abs(x) < 0.012))
    }
    const seen = new Set()
    for (let i = 0; i < 720; i++) {
      pose(i / 60, {})
      for (const name of Object.keys(channels)) {
        const value = weight(name)
        assert.ok(value >= 0 && value <= 1, name)
        if (value > 0.8) seen.add(name)
      }
      assert.equal(weight('lookLeft') * weight('lookRight'), 0)
    }
    for (const name of ['blink', 'lookLeft', 'lookRight']) assert.ok(seen.has(name))
    pose(0, { action: 'spell', progress: 0.44 })
    assert.equal(weight('focus'), 1)
    pose(0, { action: 'heal', progress: 0.44 })
    assert.ok(weight('soften') > 0.7)
    assert.equal(weight('focus'), 0)
    for (const frame of [{ recoil: 1 }, { fall: 1 }]) {
      pose(1, frame)
      assert.equal(weight('blink'), 1)
    }
    assert.ok(source.getObjectByName('Expression').morphTargetInfluences.every((x) => x === 0))
    pose(1, { still: true })
    assert.ok(face.morphTargetInfluences.every((x) => x === 0))
  }
})

test('the warden braces through the shoulders and helmet and releases the pose', async () => {
  const body = await figure('guard')
  const pose = rig(body, 'guard')
  const head = body.getObjectByName('head')
  const spine = body.getObjectByName('spine')
  pose(0, {})
  const idle = head.rotation.clone()
  pose(0, { guard: true })
  assert.ok(head.rotation.x > idle.x + 0.08 && spine.rotation.x > 0.16)
  const held = spine.rotation.clone()
  pose(0, { action: 'guard', progress: 1, guard: true })
  assert.ok(spine.rotation.equals(held))
  pose(0, {})
  assert.ok(head.rotation.equals(idle))
})

test('action poses plant both ankles, animate hair and settle without residual motion', async () => {
  for (const [type, action] of [
    ['guard', 'rush'],
    ['ranger', 'spell'],
    ['seer', 'heal'],
    ['troll', 'strike'],
    ['wolf', 'strike'],
  ]) {
    const body = await figure(type)
    const pose = rig(body, type)
    const position = (name) => body.getObjectByName(name).getWorldPosition(new Vector3())
    const feet = ['anklehind-1', 'anklehind1']
    pose(0, {})
    const start = feet.map(position)
    const bones = body.getObjectByProperty('isSkinnedMesh', true).skeleton.bones
    const rest = bones.map((b) => b.quaternion.clone())
    for (let i = 1; i <= 60; i++) {
      pose(0, { progress: i / 60, action })
      for (const [j, key] of feet.entries())
        assert.ok(position(key).distanceTo(start[j]) < 0.001, type + ' ' + key + ' at ' + i)
      if (i === 32 && ['ranger', 'seer'].includes(type)) {
        assert.ok(Math.abs(body.getObjectByName('tip1').rotation.x) > 0.04)
      }
    }
    for (const [i, b] of bones.entries()) assert.ok(b.quaternion.angleTo(rest[i]) < 1e-6, type + ' ' + b.name)
  }
})
