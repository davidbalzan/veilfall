import { tableDice } from './dice.js'
import { miniatureLens } from './lens.js'
import { rig, releaseAt, contactAt } from './rig.js'
import * as T from 'three'
import { waterline } from './landscape.js'
import { passable } from './terrain.js'
import {
  worldPoint,
  terrainFor,
  step,
  assets,
  scenery,
  flat,
  ring,
  shadow,
  model,
  geometry,
  glow,
} from './scenery.js'
import { allies } from './campaign.js'
const clamp = T.MathUtils.clamp
const height = {
  ranger: 2.13,
  guard: 2.26,
  seer: 2.17,
  wolf: 1.26,
  bone: 2.06,
  lich: 2.27,
  troll: 2.28,
  golem: 2.23,
  demon: 2.24,
  dragon: 2.7,
}
const colors = { move: 0x5aded1, attack: 0xff6558, skill: 0xd9a0ff }
const ray = new T.Raycaster(),
  ndc = new T.Vector2()
const up = new T.Vector3(0, 1, 0)
export function board(canvas, labels, interaction, graphics) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const lens = miniatureLens(renderer)
  const dice = tableDice(labels, interaction.cue)
  let miniature = true
  const draw = (scene, camera, overhead = false) =>
    lens(scene, camera, miniature, graphics.profile.samples, overhead, dice.focus)
  const meter = document.createElement('div')
  meter.id = 'graphics-meter'
  document.body.append(meter)
  document.addEventListener('visibilitychange', graphics.reset)
  function prepare(now) {
    if (!document.hidden && document.body.classList.contains('ready')) graphics.sample(now)
    if (renderer.getPixelRatio() !== graphics.ratio)
      renderer.setDrawingBufferSize(canvas.clientWidth, canvas.clientHeight, graphics.ratio)
    let reading = ''
    if (graphics.calibrating) reading = 'Calibrating graphics…'
    else if (showFps && graphics.fps) reading = graphics.fps + ' FPS'
    else if (showFps && reduce) reading = 'FPS · Idle'
    if (meter.textContent !== reading) meter.textContent = reading
  }
  const camera = new T.PerspectiveCamera(36, 1, 0.1, 95)
  let scene,
    state,
    weather,
    tiles = [],
    figures = [],
    runes = [],
    rayObjects = [],
    active,
    aimed,
    hover,
    view,
    lib,
    raf,
    prior = 0,
    time = 0
  let dirty = true,
    moving = null,
    paused = false,
    showFps = false,
    reduce = false
  const point = (p, y) => worldPoint(state.map, p, y)
  const base = () => {
    const center = new T.Vector3(0, 0.35, 0)
    if (state) {
      const team = allies(state)
      for (const u of team) center.addScaledVector(point(u.pos), 1 / team.length)
      if (team.length) center.x += 2.82
    }
    return { yaw: 0.17, pitch: 0.61, zoom: 0.96, center }
  }
  function frameMap() {
    const { width, height } = state.map
    const tan = Math.max(0.338, 0.45 / camera.aspect)
    const radius =
      Math.max(
        ((width * step) / 2 + 1.4) / (tan * camera.aspect),
        ((height * step) / 2 + 1.1) / (tan * 0.69),
      ) + 3
    view = { yaw: 0, pitch: 1.425, zoom: 18.7 / radius, center: new T.Vector3(0, -0.8, 0) }
    dirty = true
  }
  function centerAt(p) {
    dirty = true
    view = { ...base(), center: point(p, 0.38) }
  }
  view = base()
  function size() {
    dirty = true
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    graphics.resize(w, h, window.devicePixelRatio)
    renderer.setDrawingBufferSize(w, h, graphics.ratio)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  size()
  new ResizeObserver(size).observe(canvas)
  function cameraUpdate() {
    const { yaw, pitch, zoom, center } = view
    const radius = 18.7 / zoom
    scene.fog.near = radius + 1
    scene.fog.far = radius + 32
    camera.position
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(radius)
      .add(center)
    camera.lookAt(center)
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.max(0.338, 0.45 / camera.aspect)))
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()
  }
  function project(v) {
    v.project(camera)
    return [
      Math.round(((1 + v.x) * canvas.clientWidth) / 2),
      Math.round(((1 - v.y) * canvas.clientHeight) / 2),
    ]
  }
  function figure(u) {
    const root = new T.Group()
    scene.add(root)
    root.position.copy(point(u.pos))
    const h = (height[u.type] || 2.05) * (u.boss ? 1.18 : 1)
    const color = u.ally ? 0x4fe3dd : 0xfe6242
    const r = u.boss ? 0.8 : 0.66
    const contact = shadow(root, 0, 0, r * 3.35)
    const rim = ring(root, r - 0.04, 0.049, flat(color), 0.04)
    const base = ring(root, r + 0.14, 0.033, flat(0xffda73), 0.039)
    const aura = glow(root, 0xffbc47, 2.4, 0, 0.26, 0, 0.27)
    const body = model(root, lib[u.type], 0, u.type === 'guard' ? -0.101 : 0.026, 0, h, u.ally ? 1.28 : -0.85)
    const pose = rig(body, u.type)
    body.traverse((m) => {
      if (m.isMesh) {
        m.userData.id = u.id
        rayObjects.push(m)
      }
    })
    const el = document.createElement('button')
    el.className = 'unit ' + (u.ally ? 'ally' : 'foe')
    el.innerHTML = '<i></i><b></b>'
    el.addEventListener('click', () => interaction.click(u.pos))
    el.addEventListener('pointerenter', () => interaction.hover(u.pos))
    el.addEventListener('pointerleave', () => interaction.hover())
    labels.append(el)
    return { u, root, body, base, aura, rim, contact, el, h, pose, motion: {}, yaw: body.rotation.y }
  }
  // These meshes start in local XY and are rotated onto the ground.
  // Leave their original XY intact so a new pose never accumulates drift.
  function conform(mesh, origin, scale = 1) {
    const pos = mesh.geometry.attributes.position
    const surface = terrainFor(state.map).surface
    for (let i = 0; i < pos.count; i++) {
      const x = origin.x + pos.getX(i) * scale,
        z = origin.z - pos.getY(i) * scale
      pos.setZ(i, (Math.max(waterline, surface(x, z)) - origin.y) / scale)
    }
    pos.needsUpdate = true
  }
  function marks() {
    for (const p of state.map.cells) {
      if (!passable(state.map, p)) continue
      const g = new T.Group()
      g.position.copy(point(p, 0.036))
      const face = geometry(g, new T.RingGeometry(0, 0.66, 36, 5), flat(colors.move, 0.115))
      face.rotation.x = -Math.PI / 2
      const edge = ring(g, 0.68, 0.022, flat(colors.move, 0.8), 0.025)
      for (const m of [face, edge]) conform(m, point(p))
      const pip = geometry(g, new T.PlaneGeometry(0.097, 0.097), flat(0xe5fff6, 0.87), 0, 0.012, 0)
      pip.rotation.set(-Math.PI / 2, 0, Math.PI / 4)
      scene.add(g)
      tiles.push({ p, g, face, edge, pip })
    }
    for (const pos of [...state.runes, ...state.map.springs]) {
      const spring = state.map.springs.includes(pos)
      const group = new T.Group()
      scene.add(group)
      group.position.copy(point(pos, 0.04))
      const mat = flat(0xffcc66)
      ring(group, 0.75, 0.03, mat, 0)
      ring(group, 0.66, 0.013, mat, 0)
      for (let j = 0; j < 2; j++) {
        const square = new T.Mesh(new T.RingGeometry(0.39, 0.46, 4), mat)
        square.geometry.rotateZ((j * Math.PI) / 4)
        square.rotation.x = -Math.PI / 2
        group.add(square)
      }
      const aura = glow(group, 0xffb735, 2, 0, 0.3, 0, 0.52)
      if (spring) {
        group.scale.setScalar(0.66)
        glow(group, 0x68ffcf, 1.35, 0, 0.62, 0, 0.78)
      }
      for (const child of group.children) if (child.isMesh) conform(child, point(pos), group.scale.x)
      runes.push({ pos, mat, group, aura, spring })
    }
  }
  function highlight(id, mode, allowed = [], selected, pending = []) {
    dirty = true
    active = id
    aimed = selected
    const color = colors[mode] || colors.move
    for (const { g, face, edge, pip, p } of tiles) {
      g.visible = allowed.includes(p)
      face.material.color.set(p === selected ? 0xffdc83 : color)
      edge.material.color.set(p === selected ? 0xffdc83 : color)
      edge.material.opacity = p === selected ? 1 : 0.8
      pip.visible = mode === 'move'
    }
    for (const { u, root, el, base, aura, rim } of figures) {
      const on = u.id === id
      base.visible = aura.visible = on
      rim.material.color.set(on ? 0xffd878 : u.ally ? 0x5cdddf : 0xff6742)
      el.classList.toggle('chosen', on)
      el.classList.toggle('spent', !u.ap && u.ally)
      el.classList.toggle('target', allowed.includes(u.pos))
      el.classList.toggle('aimed', u.pos === selected)
      // Keep the pre-hit label and figure until the blow actually lands.
      if (pending.some((change) => change.id === u.id)) continue
      root.visible = !!u.hp
      el.hidden = !u.hp
      el.setAttribute('aria-label', u.name + ' ' + u.hp + ' of ' + u.max + ' health')
      el.querySelector('i').style.width = (100 * u.hp) / u.max + '%'
      el.querySelector('b').textContent = u.guard ? '◆' : u.stunned ? '✧' : u.boss ? '♛' : ''
    }
    for (const { pos, mat, aura, group, spring } of runes) {
      group.visible = !state.spent.includes(pos)
      mat.color.set(spring ? 0x49ffce : state.lit.includes(pos) ? 0x72ffce : 0xffcc66)
      aura.material.color.copy(mat.color)
    }
  }
  function dispose() {
    if (!scene) return
    dice.clear()
    lib.release()
    const shared = new Set()
    for (const asset of Object.values(lib)) {
      if (asset.isTexture) shared.add(asset)
      asset.traverse?.((m) => {
        if (m.isMesh) {
          shared.add(m.geometry)
          shared.add(m.material)
        }
      })
    }
    scene.traverse((m) => {
      if (m.geometry && !m.isSprite && !shared.has(m.geometry)) m.geometry.dispose()
      if (m.material && !shared.has(m.material)) {
        if (!m.isSprite) {
          for (const k of ['map', 'normalMap', 'roughnessMap']) {
            const texture = m.material[k]
            if (texture && !shared.has(texture)) texture.dispose()
          }
        }
        m.material.dispose()
      }
      m.shadow?.dispose()
      m.skeleton?.dispose()
      if (m.isInstancedMesh) m.dispose()
    })
    labels.replaceChildren()
    figures = []
    tiles = []
    runes = []
    rayObjects = []
  }
  async function load(s, report) {
    cancelAnimationFrame(raf)
    const bundle = await assets(s, report)
    dispose()
    state = s
    lib = bundle
    scene = new T.Scene()
    view = base()
    hover = undefined
    weather = scenery(scene, state, lib)
    marks()
    figures = state.units.map(figure)
    highlight(0, 'move')
    cameraUpdate()
    await renderer.compileAsync(scene, camera)
    graphics.reset()
    frame(performance.now())
    requestAnimationFrame(() => {
      if (lib === bundle)
        bundle.refine(() => {
          if (lib === bundle) dirty = true
        })
    })
  }
  function effect(ev) {
    if (!ev) return Promise.resolve()
    const f = figures[ev.id]
    for (const c of ev.changes) figures[c.id].root.visible = true
    const path = [f.root.position.clone(), ...ev.path.map((p) => point(p))]
    const dest = point(ev.pos, 1.08)
    const color = f.u.ally ? (ev.mode === 'skill' ? 0xc984ff : 0x61e8fc) : 0xff622b
    const bolt = glow(scene, color, 1.3, 0, 0, 0, 1)
    const length = [0]
    for (let i = 1; i < path.length; i++) length.push(length[i - 1] + path[i].distanceTo(path[i - 1]))
    const strideLength = f.h * (f.u.type === 'wolf' ? 1.27 : 0.89)
    const cycles = Math.max(1, Math.round(length.at(-1) / strideLength))
    const travel = reduce ? 0 : length.at(-1) / (ev.mode === 'skill' ? 7.8 : 5.25)
    const action =
      ev.mode === 'guard'
        ? 'guard'
        : ev.mode === 'potion' ||
            (ev.mode === 'move' && ev.changes.length) ||
            (f.u.type === 'seer' && ev.mode === 'skill')
          ? 'heal'
          : ev.changes.length === 0
            ? ''
            : f.u.range > 1
              ? 'spell'
              : ev.mode === 'skill'
                ? 'rush'
                : 'strike'
    const duration = ev.rolls ? 1.24 : !action ? 0.09 : action === 'spell' || action === 'heal' ? 0.94 : 0.76
    const dur = reduce ? 0.02 : travel + duration
    let start
    const previousYaw = f.yaw
    const trail = Array.from({ length: 8 }, (_, j) =>
      glow(scene, color, 0.52 - j * 0.048, 0, 0, 0, 0.85 - j * 0.084),
    )
    const wave = ring(scene, 0.8, 0.036, flat(action === 'heal' ? 0x7dffb8 : color), 0)
    for (const effect of [wave, bolt, ...trail]) effect.visible = false
    wave.position.copy(dest)
    wave.position.y -= 1
    const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t
    // Keep an off-screen action in view. Manual camera input remains available.
    if (!reduce && view.zoom > 0.65) {
      const [x, y] = project(path.at(-1).clone().add(up))
      if (x < 40 || x > canvas.clientWidth - 40 || y < 85 || y > canvas.clientHeight * 0.8) {
        const center = path[0].clone().lerp(path.at(-1), 0.6)
        center.y += 0.4
        view = { ...view, zoom: Math.min(view.zoom, 1), center }
      }
    }
    cameraUpdate()
    const roll = dice.cast(scene, camera, state, ev, f.root.position, view.yaw, reduce, () => {
      dirty = true
    })
    const flashes = ev.changes.map((c) => {
      const target = figures[c.id]
      const flare = glow(target.root, c.delta > 0 ? 0x7dffb8 : color, 2.4, 0, 1.2, 0, 0)
      return { c, flare, target }
    })
    const magic = action === 'spell' || action === 'heal'
    const impact = contactAt(action)
    const launch = new T.Vector3()
    const hand = magic && ['ranger', 'seer'].includes(f.u.type) ? f.body.getObjectByName('elbow1') : null
    const contactSound =
      action === 'guard'
        ? 'guard'
        : magic
          ? 'burst'
          : f.u.type === 'wolf'
            ? 'bite'
            : action === 'rush' || ['golem', 'troll'].includes(f.u.type)
              ? 'slam'
              : 'impact'
    let lastStep = -1,
      launched = false,
      sounded = false
    return new Promise((resolve) => {
      moving = {
        id: f.u.id,
        tick: (now) => {
          if (start === undefined) {
            if (roll?.(now)) return
            start = performance.now()
          }
          // A frame timestamp can precede a click handled in that same frame.
          const elapsed = Math.max(0, now - start) * 0.001
          const part = reduce ? 1 : clamp((elapsed - travel) / duration, 0, 1)
          const movingNow = elapsed < travel
          const t = travel ? Math.min(elapsed / travel, 1) : 1
          const stepIndex = Math.floor(t * cycles * 2)
          if (ev.path.length && stepIndex !== lastStep && (movingNow || reduce)) {
            lastStep = stepIndex
            interaction.cue('step')
          }
          // Parameterize by distance so diagonal strides have the same speed.
          if (movingNow) {
            const d = t * length.at(-1)
            const j = Math.max(
              1,
              length.findIndex((v) => v >= d),
            )
            const a = path[j - 1],
              b = path[j]
            const segment = (d - length[j - 1]) / (length[j] - length[j - 1])
            f.root.position.lerpVectors(a, b, segment)
            const floor = terrainFor(state.map).surface(f.root.position.x, f.root.position.z)
            f.root.position.y = Math.max(floor, f.root.position.y - 0.035)
            f.yaw = turn(f.yaw, Math.atan2(b.x - a.x, b.z - a.z), 0.56)
          } else f.root.position.copy(path.at(-1))
          f.motion.walk = movingNow ? Math.min(1, t * 9, (1 - t) * 9) : 0
          f.motion.stride = t * cycles
          f.motion.progress = part
          f.motion.action = action
          if (!movingNow && ev.changes.length && ev.pos !== f.u.pos) {
            const delta = dest.clone().sub(f.root.position)
            const to = Math.atan2(delta.x, delta.z)
            f.yaw = turn(travel ? f.yaw : previousYaw, to, Math.min(part * 4.5, 1))
          }
          // Freeze the release point in world space so the hand can withdraw
          // while the bolt is in flight. Trigger contact once even on a slow frame.
          if (magic && part >= releaseAt && !launched) {
            launched = true
            if (hand) {
              // Wrist offsets relative to the forearm in each sculpt's bind pose.
              f.body.rotation.y = f.yaw
              f.pose(time + f.u.id * 2.39, f.motion)
              if (f.u.type === 'ranger') launch.set(0.016, -0.124, 0.043)
              else launch.set(0.1, 0.12, 0.105)
              hand.localToWorld(launch)
            } else launch.copy(f.root.position).addScaledVector(up, f.h * 0.68)
            interaction.cue(action)
          }
          if (action && !sounded && part >= impact) {
            sounded = true
            if (action !== 'heal' && !(reduce && magic)) interaction.cue(contactSound)
          }
          const flight = (part - releaseAt) / (impact - releaseAt)
          for (const [j, spark] of [bolt, ...trail].entries()) {
            const pct = flight - j * 0.027
            spark.visible = magic && pct > 0 && pct < 1
            if (!spark.visible) continue
            spark.position.copy(launch).lerp(dest, pct)
            spark.position.y += Math.sin(pct * Math.PI) * 1.32
          }
          wave.visible = !!action && part > impact
          const waveT = Math.max(0, (part - impact) / (1 - impact))
          wave.scale.setScalar(0.16 + waveT * (ev.mode === 'skill' ? 2.9 : 1.32))
          wave.material.opacity = (1 - waveT) * 0.9
          for (const hit of flashes) {
            hit.flare.material.opacity =
              part < impact ? 0 : 1 - T.MathUtils.smoothstep(part, impact + 0.04, 1)
            hit.target.motion.recoil =
              hit.c.delta < 0
                ? T.MathUtils.smoothstep(part, impact, impact + 0.09) * hit.flare.material.opacity
                : 0
            if (part >= impact && !hit.shown) {
              hit.shown = true
              const { el, u } = hit.target
              el.querySelector('i').style.width = (100 * u.hp) / u.max + '%'
              el.setAttribute('aria-label', u.name + ' ' + u.hp + ' of ' + u.max + ' health')
              const pop = document.createElement('span')
              pop.className = 'float ' + (hit.c.delta > 0 ? 'plus' : '')
              pop.textContent = (hit.c.delta > 0 ? '+' : '') + hit.c.delta
              const [x, y] = project(
                hit.target.root.position.clone().addScaledVector(up, hit.target.h * 0.72),
              )
              pop.style.left = x + 'px'
              pop.style.top = y + 'px'
              labels.append(pop)
              setTimeout(() => pop.remove(), 960)
            }
            if (!hit.target.u.hp) {
              const fall = T.MathUtils.smoothstep(part, impact + 0.1, 1)
              hit.target.motion.fall = fall
              hit.target.root.position.y = point(hit.target.u.pos).y - fall * 0.63
            }
          }
          if (elapsed >= dur) {
            f.root.position.copy(point(f.u.pos))
            f.motion = {}
            for (const hit of flashes) hit.target.motion.recoil = 0
            wave.removeFromParent()
            wave.geometry.dispose()
            wave.material.dispose()
            for (const sprite of [bolt, ...trail, ...flashes.map((v) => v.flare)]) {
              sprite.removeFromParent()
              sprite.material.dispose()
            }
            moving = null
            resolve()
          }
        },
      }
    })
  }
  function frame(now) {
    raf = requestAnimationFrame(frame)
    if (!scene || (paused && !moving)) return
    if (!moving && !dirty && reduce && !graphics.calibrating) return
    if (!graphics.due(now, dirty)) return
    prepare(now)
    dirty = false
    const dt = Math.min(0.08, (now - prior) * 0.001)
    prior = now
    if (!reduce) time += dt
    cameraUpdate()
    moving?.tick(now)
    for (const f of figures) {
      if (!f.root.visible) continue
      if (f.lastPosition?.equals(f.root.position) !== true) {
        for (const m of [f.base, f.rim, f.contact]) conform(m, f.root.position)
        f.lastPosition = f.root.position.clone()
      }
      f.body.rotation.y = f.yaw + Math.sin(time * 1.35 + f.u.id) * 0.018
      const motion = f.motion
      motion.guard = f.u.guard
      motion.still = reduce
      f.pose(time + f.u.id * 2.39, motion)
      f.aura.material.opacity = 0.29 + Math.sin(time * 3) * 0.1
      const anchor = f.root.position.clone().addScaledVector(up, f.h + 0.29)
      const [x, y] = project(anchor)
      f.el.style.visibility =
        anchor.z > 1 || anchor.z < -1 || view.zoom > 2.3 || y < canvas.clientHeight * 0.07
          ? 'hidden'
          : 'visible'
      f.el.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%)'
    }
    for (const { p, face } of tiles) face.material.opacity = p === aimed ? 0.62 : p === hover ? 0.37 : 0.095
    for (const r of runes) r.aura.material.opacity = 0.49 + Math.sin(time * 2.35) * 0.1
    weather(time, reduce ? 0 : dt, graphics.profile)
    draw(scene, camera, view.pitch > 1.3)
    dice.render(renderer, camera)
    interaction.camera?.(
      view.center.x / step + state.map.width / 2,
      view.center.z / step + state.map.height / 2,
    )
  }
  function pick(e) {
    const rect = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - rect.x) / rect.width) * 2 - 1, 1 - ((e.clientY - rect.y) / rect.height) * 2)
    cameraUpdate()
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(rayObjects, false).find((v) => state.units[v.object.userData.id].hp)
    if (hit) return state.units[hit.object.userData.id].pos
    return terrainFor(state.map).pick(ray.ray.origin, ray.ray.direction)
  }
  let drag
  const touches = new Map()
  const gap = () => [...touches.values()][0].distanceTo([...touches.values()][1])
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    touches.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
    drag = {
      x: e.clientX,
      y: e.clientY,
      yaw: view.yaw,
      pitch: view.pitch,
      zoom: view.zoom,
      pan: e.button === 2 || e.shiftKey,
      center: view.center.clone(),
      moved: touches.size > 1,
      gap: touches.size === 2 ? gap() : 0,
    }
  }
  canvas.onpointermove = (e) => {
    if (!state) return
    if (!drag) {
      const p = pick(e)
      if (p !== hover) {
        dirty = true
        hover = p
        interaction.hover(p)
      }
      return
    }
    dirty = true
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    touches.get(e.pointerId)?.set(e.clientX, e.clientY)
    if (touches.size === 2) {
      view.zoom = clamp((drag.zoom * gap()) / Math.max(1, drag.gap), 0.25, 3.8)
      return
    }
    if (Math.hypot(dx, dy) < 5 || drag.gap) return
    drag.moved = true
    if (drag.pan) {
      const v = new T.Vector3(-dx, 0, -dy).multiplyScalar(0.016 / view.zoom).applyAxisAngle(up, view.yaw)
      view.center.copy(drag.center).add(v)
      view.center.x = clamp(view.center.x, -state.map.width * 0.86, state.map.width * 0.86)
      view.center.z = clamp(view.center.z, -state.map.height * 0.86, state.map.height * 0.86)
    } else {
      view.yaw = clamp(drag.yaw - dx * 0.006, -1.23, 1.23)
      view.pitch = clamp(drag.pitch + dy * 0.004, 0.22, 1.44)
    }
  }
  canvas.onpointerup = (e) => {
    touches.delete(e.pointerId)
    if (state && drag && !drag.moved && !drag.pan) interaction.click(pick(e))
    if (!touches.size) drag = null
  }
  canvas.onpointercancel = () => {
    touches.clear()
    drag = null
  }
  canvas.onwheel = (e) => {
    e.preventDefault()
    dirty = true
    view.zoom = clamp(view.zoom * Math.exp(-e.deltaY * 0.0012), 0.25, 3.8)
  }
  return {
    load,
    highlight,
    effect,
    reset: () => {
      dirty = true
      view = base()
    },
    renderer,
    draw,
    prepare,
    pause(value) {
      graphics.reset()
      paused = value
      dirty = true
    },
    settings: (p) => {
      miniature = p.miniature
      showFps = p.fps
      reduce = !p.motion
      dirty = true
    },
    focus: () => {
      dirty = true
      if (figures[active])
        view = { yaw: 0.92, pitch: 0.31, center: figures[active].root.position.clone().add(up), zoom: 3.3 }
    },
    overhead: frameMap,
    centerAt,
    reveal(pos) {
      const [x, y] = project(point(pos, 1))
      if (x < 40 || y < 85 || x > canvas.clientWidth - 40 || y > canvas.clientHeight * 0.79) centerAt(pos)
    },
  }
}
