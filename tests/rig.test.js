import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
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
  const { scene } = await new GLTFLoader().parseAsync(
    data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
    '',
  )
  return scene
}

test('every figure has normalized skinning and deforms in motion and combat', async () => {
  for (const type of Object.keys(profiles)) {
    const body = await figure(type)
    const pose = rig(body, type)
    const skin = body.getObjectByProperty('isSkinnedMesh', true)
    const { skinWeight, skinIndex, position } = skin.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      let total = 0
      for (let j = 0; j < 4; j++) {
        total += skinWeight.getComponent(i, j)
        assert.ok(skinIndex.getComponent(i, j) < skin.skeleton.bones.length, type)
      }
      assert.ok(Math.abs(total - 1) < 1e-5, type)
    }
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
