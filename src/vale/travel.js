import { fullscreenButton } from './fullscreen.js'
import { crossing } from './crossing.js'
import { shadowSize } from './graphics.js'
import * as T from 'three'
import { icon } from '../icons.js'
import { load, model, shadow, ring, flat, glow } from './scenery.js'
import { rig } from './rig.js'
import { acts } from './campaign.js'
import { geography, zone, sea, span, limit, resolution, clampWorld, discover, stream } from './expanse.js'
import { regions } from './regions.js'
import './travel.css'

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const fogColors = [0x658583, 0xa0b9cb, 0x966059]
const V = T.Vector3
const radarRadius = 80
const directions = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}
const pointAt = (camera, v, w, h) => {
  const p = v.clone().project(camera)
  if (p.z > 1 || p.z < -1) return
  return [(1 + p.x) * w * 0.5, (1 - p.y) * h * 0.5]
}
function atlas(canvas, land, j, mission, nearby, goal, yaw) {
  const ctx = canvas.getContext('2d')
  const r = radarRadius
  const data = ctx.createImageData(80, 80)
  for (let row = 0; row < 80; row++)
    for (let col = 0; col < 80; col++) {
      const s = land.sample(j.x + (col - 40) * 2, j.z + (row - 40) * 2)
      const c =
        s.height < sea
          ? [28, 77, 93]
          : s.path > 0.42
            ? [191, 158, 100]
            : s.climate < 0.5
              ? [52, 78, 58]
              : s.climate < 1.5
                ? [112, 140, 159]
                : [106, 62, 51]
      const v = 0.86 + s.lush * 0.21 + s.height * 0.042
      data.data.set([...c.map((n) => n * v), 255], (row * 80 + col) * 4)
    }
  ctx.putImageData(data, 0, 0)
  ctx.drawImage(canvas, 0, 0, 80, 80, 0, 0, 2 * r, 2 * r)
  ctx.lineWidth = 1.5
  if (goal) {
    ctx.strokeStyle = '#ffde81'
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(r, r)
    ctx.lineTo(r + goal.x - j.x, r + goal.z - j.z)
    ctx.stroke()
    ctx.setLineDash([])
  }
  for (const s of [...nearby, mission]) {
    const x = r + s.x - j.x,
      y = r + s.z - j.z
    ctx.beginPath()
    ctx.arc(x, y, s === mission ? 5 : 3.5, 0, Math.PI * 2)
    ctx.fillStyle =
      s.color ??
      (s === mission
        ? '#ffcd5b'
        : s.index !== undefined
          ? '#e1d8ce'
          : j.found.includes(s.id)
            ? '#738678'
            : '#93f5ff')
    ctx.fill()
    ctx.strokeStyle = '#081012'
    ctx.stroke()
  }
  ctx.save()
  ctx.translate(r, r)
  ctx.rotate(-yaw)
  ctx.fillStyle = '#fffae4'
  ctx.beginPath()
  ctx.moveTo(0, -8)
  ctx.lineTo(5, 6)
  ctx.lineTo(0, 4)
  ctx.lineTo(-5, 6)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

export async function travel({
  renderer,
  draw,
  prepare,
  graphics,
  container,
  state,
  prefs,
  audio,
  save,
  exit,
  fight,
  files,
  progress,
}) {
  const names = [
    'hdr',
    'soil-diff.jpg',
    'soil-normal.jpg',
    'ice-diff.jpg',
    'ash-diff.jpg',
    'rock-diff.jpg',
    'rock-normal.jpg',
    'paving-diff.jpg',
    'ranger',
    'guard',
    'bone',
    'seer',
    'tower',
    'keep',
    'arch',
    'abbey',
    'idol',
    'column',
  ]
  const lib = {}
  let done = 0
  await Promise.all(
    names.map(async (name) => {
      lib[name] = await load(name)
      progress(++done / names.length)
    }),
  )
  const j = state.journey,
    land = geography(j.seed),
    mission = land.missions[state.index]
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(43, 1, 0.12, 108)
  scene.environment = lib.hdr
  scene.environmentIntensity = 0.38
  scene.background = new T.Color()
  scene.fog = new T.Fog(0x648384, 29, 69)
  const sun = new T.DirectionalLight(0xffdfad, 2.77)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -25, right: 25, bottom: -25, top: 25, near: 0.1, far: 91 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.036
  const fill = new T.DirectionalLight(0x9dc6ff, 1.15)
  fill.position.set(6, 7, 5)
  scene.add(sun, sun.target, fill, new T.HemisphereLight(0xc9e6ff, 0x523c37, 0.88))
  const chunks = regions(scene, land, lib)
  const manager = stream(chunks.build, chunks.release)
  const waves = lib['rock-normal.jpg'].clone()
  waves.repeat.set(14, 14)
  waves.needsUpdate = true
  const water = new T.Mesh(
    new T.PlaneGeometry(190, 190),
    new T.MeshStandardMaterial({
      color: 0x155665,
      normalMap: waves,
      normalScale: new T.Vector2(0.33, 0.32),
      roughness: 0.22,
      metalness: 0.25,
    }),
  )
  water.rotation.x = -Math.PI / 2
  scene.add(water)
  const marker = ring(scene, 0.82, 0.078, flat(0xffd468), 0)
  const spark = glow(scene, 0xffcb76, 2, 0, 0, 0)
  const party = state.units
    .slice(0, 3)
    .filter((u) => u.hp)
    .map((u, i) => {
      const root = new T.Group()
      scene.add(root)
      const body = model(
        root,
        lib[u.type],
        0,
        u.type === 'guard' ? -0.11 : 0.018,
        0,
        [2.13, 2.26, 2.17][u.id],
      )
      const contact = shadow(root, 0, 0, 2.13)
      return { root, body, contact, pose: rig(body, u.type), offset: i === 0 ? 0 : i === 1 ? -1.31 : 1.31 }
    })
  container.innerHTML = `
 <div id="trail" aria-label="Exploration terrain"></div>
 <div id="places"></div>
 <div class="travel-title"><span class="eyebrow">Veilfall ◆ World</span><h1></h1>
 <div id="travel-pos"></div><div id="discoveries"></div>
 <label class="travel-choice"><input type="checkbox" id="between" ${j.between ? 'checked' : ''}/> Travel between battles</label>
 <div class="travel-options"><button class="travel-choice" id="travel-sound"></button>
 <button class="travel-choice" id="travel-files">Saves</button>${fullscreenButton('travel-choice')}</div>
 <button class="travel-choice" id="reedford"></button><div id="patrol"></div></div>
 <div class="travel-radar"><button id="north" title="Face north">N</button><canvas id="compass-map" width="160" height="160" aria-label="World map. Tap to travel."></canvas></div>
 <div class="travel-bar">
 <div class="travel-goal"><div class="eyebrow">Campaign destination</div><b>${mission.name}</b> <span id="travel-distance"></span></div>
 <div class="travel-tools">
 <button id="seek" class="alt">${icon('Compass')} Find ruins</button>
 <button id="navigate" class="alt"></button>
 <button id="return" class="primary">${icon('Swords')} Resume battle</button>
 </div>
 <div class="travel-tip">Tap terrain or the map to travel · Drag to look around · WASD or arrows to walk · Shift to run · Esc to return</div>
 </div>
 <div id="travel-notice" role="status"></div>`
  const $ = (q) => container.querySelector(q)
  const trail = $('#trail'),
    radar = $('#compass-map'),
    places = $('#places')
  const listeners = new AbortController()
  const on = (el, event, handler) => el.addEventListener(event, handler, { signal: listeners.signal })
  const mute = $('#travel-sound')
  const soundLabel = () => {
    mute.innerHTML = icon(prefs.sound ? 'Volume2' : 'VolumeX') + (prefs.sound ? 'Mute' : 'Enable sound')
  }
  soundLabel()
  on(mute, 'click', () => {
    prefs.sound = !prefs.sound
    audio.refresh()
    soundLabel()
    save()
  })
  on(container, 'click', audio.unlock)
  on(container, 'pointerup', audio.unlock)
  on(window, 'keydown', audio.unlock)
  const keys = new Set()
  const pins = new Map()
  let yaw = 0,
    pitch = 0.57,
    zoom = 21,
    facing = Math.PI,
    goal = null,
    drag = null,
    stopped = false,
    dirty = true,
    raf,
    noticeTimer
  let stride = 0,
    prior = 0,
    lastSave = 0,
    lastHud = -1000,
    changed = false,
    clock = 0,
    wasMoving = false
  const ferry = crossing({ scene, land, lib, state, container, prefs, goto, save, notice, audio, fight })
  const blocked = () => ferry.open || !!document.querySelector('#files, #display-help')
  on($('#travel-files'), 'click', () => {
    goto(null)
    files()
  })
  function notice(message) {
    clearTimeout(noticeTimer)
    $('#travel-notice').textContent = message
    noticeTimer = setTimeout(() => ($('#travel-notice').textContent = ''), 2900)
  }
  function goto(target) {
    goal = target ? { ...target, x: clampWorld(target.x), z: clampWorld(target.z) } : null
    keys.clear()
    dirty = true
  }
  function nearby(radius) {
    const list = []
    for (let i = zone(j.x) - radius; i <= zone(j.x) + radius; i++)
      for (let k = zone(j.z) - radius; k <= zone(j.z) + radius; k++) list.push(...land.sites(i, k))
    return list
  }
  function seek() {
    const target = nearby(4)
      .filter((s) => s.index === undefined && !j.found.includes(s.id))
      .sort((a, b) => distance(j, a) - distance(j, b))[0]
    if (target) {
      goto(target)
      notice('Travelling to ' + target.name)
    } else notice('All nearby ruins explored. Travel farther to find more.')
  }
  function command(site) {
    if (site.index === state.index && distance(j, mission) < 5) return exit()
    goto(site)
  }
  on($('#between'), 'change', (e) => {
    j.between = e.target.checked
    save()
  })
  on($('#return'), 'click', exit)
  on($('#north'), 'click', () => {
    yaw = 0
    pitch = 0.57
    zoom = 21
    dirty = true
  })
  on($('#seek'), 'click', seek)
  on($('#navigate'), 'click', () => (goal ? goto(null) : command(mission)))
  on(radar, 'click', (e) => {
    const rect = radar.getBoundingClientRect()
    const to = {
      x: j.x + ((e.clientX - rect.left) / rect.width - 0.5) * 2 * radarRadius,
      z: j.z + ((e.clientY - rect.top) / rect.height - 0.5) * 2 * radarRadius,
    }
    goto(nearby(3).find((s) => distance(s, to) < 6) || to)
  })
  const ray = new T.Raycaster()
  on(trail, 'pointerdown', (e) => {
    trail.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, yaw, pitch }
  })
  on(trail, 'pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (Math.hypot(dx, dy) > 6) drag.moved = true
    if (!drag.moved) return
    yaw = drag.yaw - dx * 0.006
    pitch = T.MathUtils.clamp(drag.pitch + dy * 0.004, 0.29, 1.24)
    dirty = true
  })
  on(trail, 'pointercancel', () => (drag = null))
  on(trail, 'pointerup', (e) => {
    if (drag?.id !== e.pointerId) return
    const clicked = !drag.moved
    drag = null
    if (!clicked) return
    ray.setFromCamera(
      new T.Vector2((2 * e.clientX) / innerWidth - 1, 1 - (2 * e.clientY) / innerHeight),
      camera,
    )
    const hit = ray.intersectObjects(
      [water, ...Array.from(manager.live.values(), (c) => c.value.ground)],
      false,
    )[0]
    if (hit) goto({ x: hit.point.x, z: hit.point.z })
  })
  on(trail, 'wheel', (e) => {
    e.preventDefault()
    zoom = T.MathUtils.clamp(zoom * Math.exp(e.deltaY * 0.0012), 9, 36)
    dirty = true
  })
  on(window, 'keydown', (e) => {
    if (blocked()) return
    if (e.code === 'KeyR' && !e.repeat) return ferry.approach()
    if (e.code === 'Escape') {
      exit()
      return
    }
    if (directions[e.code] || e.code.startsWith('Shift')) {
      e.preventDefault()
      if (directions[e.code]) goal = null
      keys.add(e.code)
      dirty = true
    }
  })
  on(window, 'keyup', (e) => keys.delete(e.code))
  on(window, 'blur', () => {
    keys.clear()
    drag = null
  })
  const resize = new ResizeObserver(() => {
    dirty = true
  })
  resize.observe(renderer.domElement)
  on(window, 'resize', () => {
    dirty = true
  })
  function flush() {
    if (changed) {
      save()
      changed = false
    }
  }
  on(window, 'pagehide', flush)
  on(document, 'visibilitychange', flush)
  function updateHud(now, sites) {
    lastHud = now
    const act = Math.round(land.climate(j.x, j.z))
    audio.landscape(act, true)
    $('.travel-title h1').textContent = acts[act]
    $('#travel-pos').textContent =
      Math.round(Math.abs(j.x)) +
      (j.x < 0 ? ' W' : ' E') +
      ' · ' +
      Math.round(Math.abs(j.z)) +
      (j.z > 0 ? ' S' : ' N')
    $('#discoveries').textContent =
      j.found.length + (j.found.length === 1 ? ' ruin' : ' ruins') + ' discovered  ·  ' + state.gold + ' gold'
    const bearing = Math.atan2(mission.x - j.x, j.z - mission.z)
    const compass = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][
      (Math.round(bearing / (Math.PI / 4)) + 8) % 8
    ]
    const edge = Math.round(limit - Math.max(Math.abs(j.x), Math.abs(j.z)))
    $('#travel-distance').textContent = '◆ ' + Math.round(distance(j, mission)) + ' m ' + compass
    if (edge <= 50) $('#travel-pos').textContent += ' · World edge ' + edge + ' m'
    ferry.updateLabel()
    $('#navigate').textContent = goal
      ? 'Stop travel'
      : distance(j, mission) < 5
        ? 'Enter battle'
        : 'Follow beacon'
    atlas(radar, land, j, mission, [...sites, ...ferry.markers()], goal, yaw)
    container.dataset.chunks = manager.live.size
    container.dataset.region = zone(j.x) + ',' + zone(j.z)
  }
  function updatePins() {
    const visible = new Set()
    for (const c of manager.live.values())
      for (const s of c.value.sites) {
        const dist = distance(s, j)
        if (dist > 41) continue
        const v = new V(s.x, Math.max(sea, land.height(s.x, s.z)) + (s.index === undefined ? 3.7 : 4.85), s.z)
        const coords = pointAt(camera, v, innerWidth, innerHeight)
        if (!coords || coords[1] < 40 || coords[1] > innerHeight * 0.8) continue
        // Reserve the HUD corners and keep short labels inside the viewport.
        const margin = Math.min(118, innerWidth * 0.29)
        if (coords[0] < -25 || coords[0] > innerWidth + 25) continue
        coords[0] = T.MathUtils.clamp(coords[0], margin, innerWidth - margin)
        const radarWidth = Math.max(106, Math.min(innerWidth * 0.14, 200))
        if (coords[0] > innerWidth - radarWidth - margin - 40)
          coords[1] = Math.max(coords[1], radarWidth + innerWidth * 0.025 + 34)
        if (coords[0] < margin + 194) coords[1] = Math.max(coords[1], 231)
        visible.add(s.id)
        let button = pins.get(s.id)
        if (!button) {
          button = document.createElement('button')
          button.className = 'site-pin'
          button.onclick = () => command(s)
          places.append(button)
          pins.set(s.id, button)
        }
        const status =
          s.index === undefined
            ? j.found.includes(s.id)
              ? 'Explored'
              : 'Ruin'
            : s.index === state.index
              ? 'Campaign'
              : s.index < state.index
                ? 'Cleared'
                : 'Locked'
        button.classList.toggle('dest', s.index === state.index)
        button.textContent = status + ' · ' + s.name
        button.style.transform = 'translate(' + coords[0] + 'px,' + coords[1] + 'px) translate(-50%,-50%)'
      }
    for (const [id, pin] of pins)
      if (!visible.has(id)) {
        pin.remove()
        pins.delete(id)
      }
  }
  // Match the exact interpolated triangle under each hero, including the
  // edge where a foot crosses into a neighboring region.
  function floorAt(x, z) {
    const i = zone(x),
      k = zone(z)
    const mesh = manager.live.get(i + ',' + k)?.value.ground
    if (!mesh) return land.height(x, z)
    const u = ((x - i * span) * resolution) / span,
      v = ((z - k * span) * resolution) / span
    const a = Math.min(resolution - 1, Math.floor(u)),
      b = Math.min(resolution - 1, Math.floor(v))
    const dx = u - a,
      dz = v - b,
      row = resolution + 1,
      index = a + b * row
    const p = mesh.geometry.attributes.position
    if (dx + dz <= 1) return p.getY(index) * (1 - dx - dz) + p.getY(index + 1) * dx + p.getY(index + row) * dz
    return (
      p.getY(index + row + 1) * (dx + dz - 1) + p.getY(index + 1) * (1 - dz) + p.getY(index + row) * (1 - dx)
    )
  }
  function move(dt) {
    let x = 0,
      z = 0
    for (const key of keys) {
      const d = directions[key]
      if (d) {
        x += d[0] * Math.cos(yaw) + d[1] * Math.sin(yaw)
        z += d[1] * Math.cos(yaw) - d[0] * Math.sin(yaw)
      }
    }
    let speed = goal || keys.has('ShiftLeft') || keys.has('ShiftRight') ? 9.5 : 5.2
    if (goal) {
      x = goal.x - j.x
      z = goal.z - j.z
      if (goal.quest && Math.hypot(x, z) < 2.5) {
        goal = null
        dirty = true
        ferry.talk()
        return false
      }
      if (Math.hypot(x, z) < 0.06) {
        goal = null
        dirty = true
        return false
      }
      // Stop at the entrance, just in front of a landmark.
      if (goal.id && Math.hypot(x, z) < 2.9) {
        goal = null
        dirty = true
        return false
      }
      // Approach campaign destinations along the main road, then turn
      // towards the actual gate. Off-road waypoints still go straight there.
      if (goal.index !== undefined && Math.abs(z) > 7 && Math.abs(j.x - land.road(j.z)) < 36) {
        z = Math.sign(z) * 5
        x = land.road(j.z + z) - j.x
      }
      speed = Math.min(speed * dt, Math.hypot(x, z))
    } else speed *= dt
    const len = Math.hypot(x, z)
    if (!len) return false
    const beforeX = j.x,
      beforeZ = j.z
    j.x = clampWorld(j.x + (speed * x) / len)
    j.z = clampWorld(j.z + (speed * z) / len)
    const traveled = Math.hypot(j.x - beforeX, j.z - beforeZ)
    if (traveled === 0) {
      goto(null)
      return false
    }
    facing = Math.atan2(x, z)
    const lastStep = Math.floor(stride * 2)
    stride += traveled / 2.1
    if (Math.floor(stride * 2) !== lastStep) audio.cue('step')
    changed = true
    return true
  }
  function frame(now) {
    if (stopped) return
    raf = requestAnimationFrame(frame)
    if (blocked() || document.hidden) {
      graphics.reset()
      prior = now
      return
    }
    const elapsed = now - prior
    if (!graphics.due(now, dirty)) return
    const dt = Math.max(0, Math.min(0.12, elapsed * 0.001))
    prior = now
    const moving = move(dt)
    ferry.tick(dt, moving)
    manager.center(j.x, j.z)
    const pending = manager.pump(2)
    if (!moving && !wasMoving && !dirty && !pending && !prefs.motion && !goal && !graphics.calibrating) return
    prepare(now)
    const profile = graphics.profile
    shadowSize(sun.shadow, profile.shadow)
    scene.fog.far = profile.distance
    camera.far = profile.distance + 10
    for (const { value } of manager.live.values()) {
      const grass = value.grass
      if (grass) grass.count = Math.ceil(grass.instanceMatrix.count * profile.density)
    }
    if (prefs.motion) clock += dt
    if (moving || dirty) {
      for (const c of manager.live.values())
        for (const s of c.value.sites) {
          if (discover(state, s)) {
            audio.cue('discovery')
            notice(s.name + ' discovered · +2 gold')
            save()
            lastHud = -1000
          }
        }
    }
    if ((wasMoving && !moving) || now - lastSave > 1500) {
      flush()
      lastSave = now
    }
    const height = Math.max(sea, land.height(j.x, j.z))
    const center = new V(j.x - 2.95 * Math.sin(yaw), height + 1.32, j.z - 2.95 * Math.cos(yaw))
    camera.aspect = innerWidth / innerHeight
    camera.fov = camera.aspect < 0.87 ? 56 : 43
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(zoom)
      .add(center)
    chunks.focus.set(j.x, height + 1, j.z)
    // Keep the eye above nearby ridges when looking downhill.
    for (let i = 1; i <= 10; i++) {
      const t = i / 10
      const x = j.x + (camera.position.x - j.x) * t,
        z = j.z + (camera.position.z - j.z) * t
      const h = land.height(x, z) + 0.75
      camera.position.y = Math.max(camera.position.y, height + 1 + (h - height - 1) / t)
    }
    camera.lookAt(center)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
    sun.position.copy(center).add(new V(-19, 26, -18))
    sun.target.position.copy(center)
    water.position.set(j.x, sea, j.z)
    waves.offset.set((j.x * 14) / 190 + 0.006 * clock, (-j.z * 14) / 190 + 0.009 * clock)
    const climate = land.climate(j.x, j.z)
    scene.fog.color
      .set(fogColors[Math.floor(climate)])
      .lerp(new T.Color(fogColors[Math.ceil(climate)]), climate % 1)
    scene.background.copy(scene.fog.color)
    const cos = Math.cos(facing),
      sin = Math.sin(facing)
    for (const [k, f] of party.entries()) {
      const x = j.x + f.offset * cos - (k ? 1.32 : 0) * sin,
        z = j.z - f.offset * sin - (k ? 1.32 : 0) * cos
      const y = floorAt(x, z)
      f.root.position.set(x, Math.max(y, sea - 0.41), z)
      f.contact.visible = y > sea
      f.body.rotation.y = facing
      f.pose(clock + k * 1.6, {
        walk: moving && prefs.motion ? 1 : 0,
        stride: stride + 0.21 * k,
        still: !prefs.motion,
      })
    }
    marker.visible = spark.visible = !!goal
    if (goal) {
      marker.position.set(goal.x, Math.max(sea, land.height(goal.x, goal.z)) + 0.12, goal.z)
      spark.position.copy(marker.position)
      spark.position.y += 0.36
    }
    if (dirty || (moving && now - lastHud > 180) || (wasMoving && !moving) || lastHud < 0)
      updateHud(now, nearby(3))
    updatePins()
    draw(scene, camera)
    wasMoving = moving
    dirty = !!pending
  }
  manager.center(j.x, j.z)
  manager.pump(25)
  frame(performance.now())
  return () => {
    stopped = true
    cancelAnimationFrame(raf)
    clearTimeout(noticeTimer)
    listeners.abort()
    resize.disconnect()
    ferry.dispose()
    manager.clear()
    chunks.dispose()
    for (const f of party) {
      f.body.traverse((m) => m.skeleton?.dispose())
      f.contact.geometry.dispose()
      f.contact.material.dispose()
    }
    marker.geometry.dispose()
    marker.material.dispose()
    spark.material.dispose()
    waves.dispose()
    water.material.dispose()
    water.geometry.dispose()
    sun.shadow.dispose()
    container.replaceChildren()
  }
}
