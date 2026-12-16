import '@fontsource/cinzel/latin-600.css'
import '@fontsource/alegreya/latin-400.css'
import * as T from 'three'
import { load, model, disc, solid, glow, shadow } from '../../src/vale/scenery.js'
import { profiles } from '../../src/vale/campaign.js'
import { rig } from '../../src/vale/rig.js'
const $ = (s) => document.querySelector(s)
const renderer = new T.WebGLRenderer({
  canvas: $('canvas'),
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
})
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.15
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 50)
camera.position.set(0, 0, 4)
scene.environment = await load('hdr')
scene.environmentIntensity = 0.38
const light = (color, power, x, y, z) => {
  const l = new T.DirectionalLight(color, power)
  l.position.set(x, y, z)
  scene.add(l)
}
light(0xffdaae, 3, 4, 5, 4)
light(0x87aef9, 0.97, -4, 1, 2)
light(0x6adfff, 4.8, -3, 3, -4)
light(0xffb76a, 3.1, 3, 2, -3)
scene.add(new T.HemisphereLight(0xc9dcfa, 0x806064, 0.6))
const mount = new T.Group(),
  stage = new T.Group(),
  sparks = new T.Group()
scene.add(mount, sparks)
mount.add(stage)
for (const [r, h, y, color] of [
  [0.352, 0.048, -0.026, 0x122127],
  [0.355, 0.005, -0.014, 0xd4974a],
  [0.379, 0.012, -0.048, 0x795028],
  [0.39, 0.022, -0.063, 0x12161a],
]) {
  disc(stage, r, h, solid(color, 0.69, 0.35), y)
}
shadow(stage, 0, 0, 0.63, 0)
for (let i = 0; i < 64; i++) {
  const a = i * 2.3999
  glow(
    sparks,
    i % 3 ? 0xffbd66 : 0x90d3d9,
    0.008 + 0.01 * Math.abs(Math.sin(i)),
    0.38 * Math.cos(a) + 0.11 * Math.sin(2 * a),
    0,
    -0.8,
    0.47,
  )
}
const keys = Object.keys(profiles),
  cache = new Map()
let index = 0,
  figure,
  pose,
  clock = 0,
  mode = 'idle',
  zoom = new URLSearchParams(location.search).has('detail') ? 4.25 : 1,
  angle = 0.32,
  still = matchMedia('(prefers-reduced-motion: reduce)').matches,
  paused = still

const portrait = { ranger: [0.33, 0.873, 0.31], guard: [0.365, 0.87, -0.37], seer: [0.322, 0.844, -0.21] }
function view(w, h, span, y) {
  if (renderer.domElement.width !== w || renderer.domElement.height !== h) renderer.setSize(w, h, false)
  camera.top = span / 2
  camera.bottom = -span / 2
  camera.right = (span * w) / h / 2
  camera.left = -camera.right
  camera.updateProjectionMatrix()
  mount.position.y = -y
}
async function select(i) {
  index = (i + keys.length) % keys.length
  const key = keys[index]
  const src = await load(key)
  if (key !== keys[index]) return
  if (!cache.has(key)) {
    const body = model(new T.Group(), src, 0, 0, 0, 1)
    const base = key === 'guard' ? 0.049 : 0
    body.position.y = -base
    const pivot = new T.Group()
    pivot.add(body)
    cache.set(key, { pivot, animate: rig(body, key) })
  }
  if (figure) figure.removeFromParent()
  ;({ pivot: figure, animate: pose } = cache.get(key))
  mount.add(figure)
  angle = portrait[key]?.[2] ?? 0.36
  clock = 0
  $('h1').textContent = profiles[key][0]
  $('p').textContent = profiles[key][1]
  $('output').textContent = index + 1 + ' / ' + keys.length
}
function draw() {
  const key = keys[index]
  const factor = Math.min(devicePixelRatio, 2)
  const hero = portrait[key]
  const detail = Math.min(1, (zoom - 1) / (hero ? 3.25 : 1.8))
  const focus = hero
    ? hero[1] - (key === 'guard' ? 0.049 : 0)
    : key === 'dragon'
      ? 0.58
      : key === 'wolf'
        ? 0.68
        : 0.805
  const span =
    Math.max(1.41, ((key === 'dragon' ? 1.65 : 1.04) * innerHeight) / innerWidth) /
    (hero ? zoom : Math.min(zoom, 3.7))
  view(
    Math.round(innerWidth * factor),
    Math.round(innerHeight * factor),
    span,
    T.MathUtils.lerp(0.49, focus, detail),
  )
  mount.rotation.x = 0.1
  figure.rotation.y = angle
  const frame = { still }
  if (mode === 'walk') Object.assign(frame, { walk: 1, stride: clock * 1.1 })
  if (mode === 'action')
    Object.assign(frame, {
      action:
        { ranger: 'spell', seer: 'heal', guard: 'rush', lich: 'spell', demon: 'spell' }[key] || 'strike',
      progress: (clock % 2) / 2,
    })
  if (mode === 'react') frame.recoil = Math.max(0, Math.sin((clock % 2) * Math.PI)) ** 4
  pose(clock, frame)
  sparks.children.forEach((s, i) => (s.position.y = ((i * 0.382 + clock * 0.049) % 1.4) - 0.7))
  renderer.render(scene, camera)
}
const update = () => {
  $('#play').textContent = paused ? 'Play' : 'Pause'
  $('#detail').textContent = zoom > 1 ? 'Full figure' : 'Detail'
  document
    .querySelectorAll('[data-pose]')
    .forEach((b) => b.setAttribute('aria-pressed', mode === b.dataset.pose))
}
$('#next').onclick = () => select(index + 1)
$('#prev').onclick = () => select(index - 1)
$('#play').onclick = () => {
  still = false
  paused = !paused
  update()
}
$('#detail').onclick = () => {
  zoom = zoom > 1 ? 1 : portrait[keys[index]] ? 4.25 : 2.55
  update()
}
document.querySelectorAll('[data-pose]').forEach(
  (b) =>
    (b.onclick = () => {
      clock = 0
      mode = b.dataset.pose
      still = false
      paused = false
      update()
    }),
)
let x
const canvas = $('canvas')
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  x = e.clientX
}
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) {
    angle += (e.clientX - x) * 0.012
    x = e.clientX
  }
}
canvas.onwheel = (e) => {
  zoom = T.MathUtils.clamp(zoom - e.deltaY * 0.003, 1, portrait[keys[index]] ? 6 : 3.7)
  update()
}
window.onkeydown = (e) => {
  if (e.key === 'ArrowRight') select(index + 1)
  if (e.key === 'ArrowLeft') select(index - 1)
}
await select(Math.max(0, keys.indexOf(location.hash.slice(1))))
update()
let last = 0
renderer.setAnimationLoop((time) => {
  if (!paused) clock += Math.min(0.08, (time - last) / 1000)
  last = time
  draw()
})
// The portrait job uses the same scene and meshes without stage scenery.
window.renderPortrait = async (key) => {
  renderer.setAnimationLoop(null)
  await select(keys.indexOf(key))
  const [span, y, yaw] = portrait[key]
  stage.visible = sparks.visible = false
  view(320, 320, span, y - (key === 'guard' ? 0.049 : 0))
  mount.rotation.x = 0.05
  figure.rotation.y = yaw
  pose(0, { still: true })
  renderer.render(scene, camera)
  return canvas.toDataURL()
}
