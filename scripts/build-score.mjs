import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { build } from 'vite'

// Include only the two playback copies. Fail before building if either is missing.
const tracks = [
  ['VITE_TITLE_THEME', 'main-theme'],
  ['VITE_VALE_THEME', 'hollow-vale'],
].map(([key, name]) => {
  const data = readFileSync(`.work/score/${name}.mp3`)
  const hash = createHash('sha256').update(data).digest('hex').slice(0, 12)
  const path = `/audio/${name}-${hash}.mp3`
  process.env[key] = path
  return { path, data }
})

await build()
for (const { path, data } of tracks) writeFileSync('dist' + path, data)
