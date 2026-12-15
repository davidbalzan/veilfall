import * as T from 'three'
import { model, glow, shadow } from './scenery.js'
import { rig } from './rig.js'
import { random } from './terrain.js'
import { profiles } from './campaign.js'
import { patrol } from './encounters.js'
import { beginPatrol, patrolPosition, questText, resolved } from './reedford.js'

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export function crossing({ scene, land, lib, state, container, prefs, goto, save, notice, audio, fight }) {
  const j = state.journey
  const town = land.town,
    landing = land.landing
  const button = container.querySelector('#reedford')
  const panel = document.createElement('dialog')
  panel.id = 'ferry'
  panel.setAttribute('aria-labelledby', 'ferry-title')
  document.body.append(panel)
  const stage = () => j.reedford?.stage
  const complete = () => resolved(j.reedford)
  const goal = () => (stage() === 'path' ? landing : town)
  const current = land.missions[state.index]
  const available = () => state.index < 6 || complete()
  const watch = () => patrolPosition(land, j.reedford?.clock ?? 0)
  function change(stage) {
    j.reedford = { stage, clock: j.reedford?.clock ?? 0 }
    save()
    updateLabel()
  }
  function updateLabel() {
    button.hidden = !available()
    if (button.hidden) return
    const site = goal()
    const near = distance(j, site) < 5
    button.textContent =
      (complete() ? '◆ Ferry' : stage() === 'path' ? '◆ Old landing' : '◆ Reedford') +
      (near ? ' · Speak' : ' · ' + Math.round(distance(j, site)) + ' m')
    const danger = container.querySelector('#patrol')
    danger.textContent =
      state.index < 6 && stage() !== 'crossing' && distance(j, town) < 38
        ? 'Watch · ' + Math.round(distance(j, watch())) + ' m ' + (watch().north ? '↑ north' : '↓ south')
        : ''
  }
  function approach() {
    if (!available()) return
    const site = goal()
    if (distance(j, site) < 5) return talk()
    goto(site)
    notice('Following the lanterns to ' + site.name)
  }
  function talk() {
    goto(null)
    if (!j.reedford) change('offered')
    const options = []
    const add = (text, id, fn) => options.push({ text, id, fn })
    let mara, orrin
    if (complete()) {
      mara =
        stage() === 'crossing'
          ? 'Hear that? The bell sounds above water again. My boat is yours.'
          : 'You came back through the reeds. We can sail under the watch’s noses.'
      orrin =
        stage() === 'crossing'
          ? 'The watch has scattered. I can light the bridge again.'
          : 'The patrol still walks the bridge. Our blue lamps mark the way around it.'
      add('Take ferry to ' + current.name, 'sail', () => {
        j.x = land.road(current.z + 3) + 4
        j.z = current.z + 3
        goto(null)
        save()
        audio.cue('discovery')
        notice('Arrived at ' + current.name)
      })
    } else if (stage() === 'path' && distance(j, landing) < 5) {
      mara = 'That green rope was my father’s. Pull it. The bell is tied beneath the landing.'
      orrin = 'The water has kept its voice for fifty years. Ring it here, and the ferries will hear.'
      add('Recover the bell · Open shortcut', 'recover', () => {
        change('shortcut')
        audio.cue('discovery')
        talk()
      })
    } else {
      mara = 'The old watch sank our bell. Every time they cross the bridge, the water rises another inch.'
      orrin = 'We can drive them off, or follow the blue lamps west through the reeds to the old landing.'
      if (state.departure) {
        add('Challenge the watch · ' + patrol.reward + ' gold', 'challenge', () => {
          change('tracked')
          const next = beginPatrol(state)
          if (next) fight(next)
        })
      } else {
        add('Track patrol for after training', 'track', () => {
          j.between = true
          container.querySelector('#between').checked = true
          change('tracked')
          notice('Tracked · Return after training in Act I')
        })
      }
      add('Follow the blue lanterns', 'path', () => {
        change('path')
        approach()
      })
    }
    const threat =
      complete() || stage() === 'path'
        ? ''
        : `<p class="risk">Watch · ${watch().north ? 'Northbound' : 'Southbound'} · ${patrol.types.map((t) => profiles[t][0]).join(' · ')}<br>${state.departure ? 'Optional battle. Retreat to the road at any time.' : 'Your battle is paused. Fight here between missions in Act I.'}</p>`
    add('Leave the crossing', 'leave', () => {})
    panel.innerHTML = `<div class="eyebrow">Hollow Vale · Reedford</div><h2 id="ferry-title">${patrol.name}</h2><div class="rule">◆</div>
      <div class="copy"><h3>Mara · Ferrymaster</h3><p>${mara}</p>
      <h3>Orrin · Lamp keeper</h3><p>${orrin}</p></div>
      ${threat}${complete() ? '<strong>' + questText(state) + '</strong>' : ''}<div id="routes"></div>`
    for (const [i, opt] of options.entries()) {
      const b = document.createElement('button')
      b.className = i === 0 ? 'primary' : 'alt'
      b.dataset.route = opt.id
      b.textContent = opt.text
      b.onclick = () => {
        panel.close()
        opt.fn()
      }
      panel.querySelector('#routes').append(b)
    }
    panel.showModal()
  }
  button.onclick = approach
  updateLabel()
  const props = new T.Group()
  scene.add(props)
  const wood = new T.MeshStandardMaterial({ color: 0xb08561, map: lib['rock-diff.jpg'] })
  const plaster = new T.MeshStandardMaterial({ color: 0xdfbe89, map: lib['rock-diff.jpg'] })
  const roof = new T.MeshStandardMaterial({ color: 0x607582, map: lib['paving-diff.jpg'], roughness: 0.82 })
  const lamp = new T.MeshBasicMaterial({ color: 0xffce68 })
  const cube = new T.BoxGeometry()
  // The cottages share four instanced batches, including rafters, shingles
  // and window frames. Their foundations follow the banks, away from the ford.
  const rng = random(land.seed ^ 712)
  const batches = new Map()
  const t = new T.Object3D()
  const box = (x, y, z, w, h, d, m, tilt = 0, yaw = 0) => {
    t.position.set(x, y, z)
    t.scale.set(w, h, d)
    t.rotation.set(0, yaw, tilt, 'YXZ')
    t.updateMatrix()
    if (!batches.has(m)) batches.set(m, [])
    batches.get(m).push(t.matrix.clone())
  }
  for (const [dx, z, yaw] of [
    [6, -72, -0.27],
    [8, -57, -0.39],
    [-8, -73, 0.42],
  ]) {
    const x = land.road(z) + dx,
      y = land.height(x, z)
    const local = (u, h, v, w, b, d, m, tilt = 0) =>
      box(
        x + u * Math.cos(yaw) + v * Math.sin(yaw),
        y + h,
        z + v * Math.cos(yaw) - u * Math.sin(yaw),
        w,
        b,
        d,
        m,
        tilt,
        yaw,
      )
    local(0, 0.4, 0, 4.35, 2.4, 3.8, plaster)
    local(0, 2.16, 0, 4.6, 1.56, 4.1, plaster)
    local(0, 0, 0, 4.6, 0.42, 4, wood)
    local(0, 1.44, 0, 4.78, 0.28, 4.29, wood)
    for (const side of [-1, 1]) {
      local(side * 1.35, 3.65, 0, 3.44, 0.23, 4.95, wood, -side * 0.61)
      for (let n = 0; n < 9; n++) {
        const d = 0.18 + n * 0.301
        for (let tile = 0; tile < 11; tile++) {
          local(
            side * d,
            4.79 - d * 0.697 + rng() * 0.039,
            -2.27 + tile * 0.454,
            0.49,
            0.138,
            0.448,
            roof,
            -side * 0.48,
          )
        }
      }
      local(side * 1.37, 3.7, 2.49, 3.49, 0.19, 0.16, wood, -side * 0.61)
      for (const row of [-1, 1]) {
        local(side * 2.15, 1.39, row * 1.96, 0.21, 3.26, 0.24, wood)
        local(side * 1.35, 2.17, row * 2.1, 0.75, 0.84, 0.09, lamp)
        local(side * 1.35, 2.17, row * 2.18, 0.07, 0.86, 0.12, wood)
        local(side * 1.35, 2.17, row * 2.18, 0.8, 0.07, 0.14, wood)
        local(side * 1.35, 1.74, row * 2.18, 1, 0.1, 0.28, wood)
        local(side * 2.31, 2.12, row * 1.46, 0.15, 1.73, 0.14, wood)
      }
      local(side * 1.3, 0.71, 1.92, 0.18, 1.78, 0.12, wood, side * 0.67)
      local(side * 2.32, 2.17, 0, 0.12, 0.76, 0.89, lamp)
      local(side * 2.39, 2.17, 0, 0.09, 0.82, 0.08, wood)
    }
    local(0, 0.96, 1.93, 0.99, 2.1, 0.11, wood)
    local(0, 2.92, 0, 4.86, 0.2, 4.31, wood)
    local(0, 4.8, 0, 0.31, 0.24, 5.19, wood)
    local(-1.28, 4.1, -1.1, 0.73, 2.8, 0.71, plaster)
    local(-1.28, 5.49, -1.1, 0.88, 0.23, 0.84, wood)
    for (let i = 0; i < 8; i++) local(0, 3.08 + i * 0.19, 0, 4.23 - i * 0.52, 0.21, 4.1, plaster)
    local(0, 3.64, 2.1, 0.17, 1.48, 0.12, wood)
    local(0, 3.42, 2.1, 3.05, 0.15, 0.14, wood)
  }
  for (let i = -7; i <= 7; i++) {
    const z = -64 + i * 0.66,
      x = land.road(z)
    box(x, 0.68, z, 4.3, 0.18, 0.65, wood)
    if (i % 2 !== 0)
      for (const d of [-1, 1]) {
        box(x + d * 2, 0.35, z, 0.19, 2.7, 0.22, wood)
        if (i < 7) {
          const delta = land.road(z + 1.32) - x
          box(
            x + delta / 2 + d * 2,
            1.54,
            z + 0.66,
            0.13,
            0.16,
            Math.hypot(delta, 1.32),
            wood,
            0,
            Math.atan2(delta, 1.32),
          )
        }
        if (Math.abs(i) === 7) {
          box(x + d * 2, 1.92, z, 0.25, 0.46, 0.25, lamp)
          box(x + d * 2, 2.18, z, 0.41, 0.11, 0.41, wood)
        }
      }
  }
  // Moor a low wooden ferry on the south bank.
  for (let i = -5; i <= 5; i++) {
    const x = land.road(-63) + 6 + i * 0.43
    const width = 1.84 - i * i * 0.048
    box(x, -0.1, -63, 0.43, 0.2, width, wood)
    for (const side of [-1, 1]) box(x, 0.12 + i * i * 0.006, -63 + side * width * 0.5, 0.47, 0.49, 0.12, wood)
    if (i % 3 === 0) box(x, 0.32, -63, 0.29, 0.11, width, wood)
  }
  for (let k = 0; k < 8; k++) {
    const x = landing.x + 0.63 * k
    box(x, 0.63, landing.z, 0.6, 0.19, 3.3, wood)
  }
  const lights = []
  for (let k = 0; k <= 6; k++) {
    const x = T.MathUtils.lerp(town.x, landing.x, k / 6)
    const z = T.MathUtils.lerp(town.z, landing.z, k / 6) + Math.sin(k * 0.8) * 1.5
    const y = Math.max(0, land.height(x, z))
    box(x, y + 0.34, z, 0.12, 2.9, 0.12, wood)
    lights.push(glow(props, 0x6affff, 2.6, x, y + 1.83, z))
  }
  const instances = []
  for (const [material, transforms] of batches) {
    const mesh = new T.InstancedMesh(cube, material, transforms.length)
    mesh.castShadow = mesh.receiveShadow = material !== lamp
    transforms.forEach((matrix, index) => {
      mesh.setMatrixAt(index, matrix)
      if (material !== lamp) mesh.setColorAt(index, new T.Color().setScalar(0.7 + rng() * 0.55))
    })
    instances.push(mesh)
    props.add(mesh)
  }
  const guard = new T.Group()
  props.add(guard)
  const body = model(guard, lib.bone, 0, 0, 0, 2.32)
  const pose = rig(body, 'bone')
  const shade = shadow(guard, 0, 0, 2.2)
  const red = glow(guard, 0xff5221, 1.62, 0, 2.85, 0)
  function tick(dt, moving) {
    props.visible = distance(j, town) < 94
    if (!props.visible) return
    if (available() && !j.reedford && distance(j, town) < 34) change('offered')
    if (moving && j.reedford && stage() !== 'crossing' && state.index < 6)
      j.reedford.clock = (j.reedford.clock + dt / 24) % 1
    for (const light of lights) light.visible = stage() === 'path' || stage() === 'shortcut'
    guard.visible = stage() !== 'crossing' && state.index < 6
    if (guard.visible) {
      const p = watch()
      guard.position.set(p.x, land.height(p.x, p.z) + 0.04, p.z)
      body.rotation.y = p.north ? Math.PI : 0
      const seconds = (j.reedford?.clock ?? 0) * 24
      pose(seconds, { walk: moving && prefs.motion ? 1 : 0, stride: seconds * 1.3, still: !prefs.motion })
    }
  }
  return {
    talk,
    approach,
    tick,
    updateLabel,
    get open() {
      return panel.open
    },
    markers() {
      if (!available()) return []
      return [
        { ...goal(), color: '#85ffe5' },
        ...(stage() !== 'crossing' && state.index < 6 ? [{ ...watch(), color: '#f4664d' }] : []),
      ]
    },
    dispose() {
      panel.remove()
      body.traverse((m) => m.skeleton?.dispose())
      for (const owned of [
        ...instances,
        cube,
        wood,
        plaster,
        roof,
        lamp,
        shade.geometry,
        shade.material,
        red.material,
        ...lights.map((l) => l.material),
      ])
        owned.dispose()
      props.removeFromParent()
    },
  }
}
