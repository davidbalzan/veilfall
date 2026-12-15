import { validateStory, quests } from '../src/vale/story.js'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { validateEncounter } from '../src/vale/encounters.js'
import { generate, directions, canStep } from '../src/vale/terrain.js'

const files = process.argv.slice(2)
const all = !files.length
if (all) {
  validateStory()
  files.push('src/vale/encounters/reedford.json')
}
const records = await Promise.all(
  files.map(async (file) => validateEncounter(JSON.parse(await readFile(file, 'utf8')))),
)
if (all) records.push(...quests)
const ids = new Set()
for (const encounter of records) {
  assert.ok(!ids.has(encounter.id), 'Duplicate encounter ID ' + encounter.id)
  ids.add(encounter.id)
  assert.equal(encounter.act, 0, 'Reedford takes place in Act I')
  for (let index = 0; index < 6; index++) {
    for (let n = 0; n < 32; n++) {
      const seed = Math.imul(n, 0x9e3779b9) >>> 0
      const map = generate(seed, index, encounter, encounter.terrain)
      assert.equal(map.starts.length, encounter.types.length + 3)
      assert.equal(new Set(map.starts).size, map.starts.length)
      assert.equal(map.runes.length, { hold: 1, seals: 2, clear: 0, hunt: 0 }[encounter.mode])
      const reached = new Set([map.starts[0]])
      for (const tile of reached) {
        for (const d of directions) if (canStep(map, tile, d)) reached.add(tile + d)
      }
      for (const tile of [...map.starts, ...map.runes, ...map.springs]) {
        assert.ok(
          reached.has(tile),
          `Unreachable tile ${tile} in ${encounter.id}, mission ${index + 1}, seed ${seed}`,
        )
      }
    }
  }
  console.log(encounter.id + ' validated across 192 battlefields')
}
