import * as T from 'three'
import { dieShape, enamel, landing } from './d20.js'
import { glow, shadow, ring, flat, worldPoint, terrainFor } from './scenery.js'
import { passable } from './terrain.js'
import { rollPhase, dieLayout, dialTexture } from './reveal.js'
import './dice.css'

const V = T.Vector3
const up = new V(0, 1, 0)
const axis = new V(0.82, 0.47, -0.32).normalize()
const clamp = T.MathUtils.clamp
export function tableDice(labels, cue) {
  let shape, group, tag, timer, dial
  let focus = 0
  // During pickup, keep the same meshes but draw them in front of the defocused landscape.
  const closeup = new T.Scene()
  const key = new T.DirectionalLight(0xffebce, 2.3)
  closeup.add(key, new T.HemisphereLight(0xd4faff, 0x9b7d72, 1.65))
  const lifted = new T.Group()
  closeup.add(lifted)
  function render(renderer, camera) {
    if (!focus) return
    key.position.set(-2, 3, 4).applyQuaternion(camera.quaternion)
    const auto = renderer.autoClear
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(closeup, camera)
    renderer.autoClear = auto
  }
  const materials = new Map()
  function clear() {
    clearTimeout(timer)
    tag?.remove()
    group?.removeFromParent()
    for (const parent of [group, lifted]) {
      parent?.traverse((m) => {
        if (m.isMesh) m.geometry.dispose()
        m.material?.dispose()
      })
      parent?.clear()
    }
    closeup.environment = null
    focus = 0
    labels.parentElement.style.removeProperty('--roll-focus')
    group = tag = null
  }
  function cast(scene, camera, state, ev, origin, yaw, reduce, redraw) {
    clear()
    if (!ev.rolls?.length) return
    shape ??= dieShape()
    const actor = state.units[ev.id]
    if (!materials.has(actor.ally)) materials.set(actor.ally, enamel(shape.faces, actor.ally))
    const terrain = terrainFor(state.map)
    group = new T.Group()
    group.visible = false
    scene.add(group)
    closeup.environment = scene.environment
    closeup.environmentIntensity = 0.38
    const occupied = new Set(
      state.units.filter((u) => u.hp || ev.rolls.some((r) => r.target === u.id)).map((u) => u.pos),
    )
    // Prefer an open tile in the foreground near the attacker, away from HUD edges.
    const spots = state.map.cells
      .filter(
        (p) =>
          passable(state.map, p) && !occupied.has(p) && worldPoint(state.map, p).distanceTo(origin) > 1.4,
      )
      .map((p) => {
        const point = worldPoint(state.map, p)
        const clip = point.clone().add(up).project(camera)
        const cost =
          point.distanceTo(origin) * 0.065 +
          Math.hypot(clip.x, clip.y + 0.16) +
          Math.max(0, Math.abs(clip.x) - 0.73) * 8 +
          Math.max(0, Math.abs(clip.y) - 0.48) * 8
        return { point, cost }
      })
      .sort((a, b) => a.cost - b.cost)
    const dice = ev.rolls.map(({ roll }, i) => {
      const end = spots[i].point
      const geometry = shape.geometry.clone()
      const colors = new T.BufferAttribute(new Float32Array(60 * 3).fill(1), 3)
      geometry.setAttribute('color', colors)
      const mat = materials.get(actor.ally).clone()
      mat.vertexColors = true
      mat.emissiveIntensity = 0.1
      const die = new T.Mesh(geometry, mat)
      die.castShadow = true
      group.add(die)
      const radius = clamp(end.distanceTo(camera.position) * 0.052, 0.72, ev.rolls.length > 1 ? 0.81 : 1.08)
      die.scale.setScalar(radius)
      const shade = shadow(group, 0, 0, 3.2 * radius)
      const seal = ring(
        group,
        1.08 * radius,
        0.024,
        flat(roll >= 18 ? 0xffcc55 : actor.ally ? 0x79ffee : 0xff784d),
        0,
      )
      const index = shape.faces.findIndex((f) => f.value === roll)
      const stop = landing(shape.faces[index], yaw)
      const start = end.clone().add(new V(-2.1, 0, -2.8).applyAxisAngle(up, yaw + i * 0.32))
      const aura = glow(group, seal.material.color, 5 * radius, 0, 0, 0, 0)
      const dialSprite = new T.Sprite(
        new T.SpriteMaterial({
          map: (dial ??= dialTexture()),
          transparent: true,
          opacity: 0,
          depthWrite: false,
          blending: T.AdditiveBlending,
        }),
      )
      group.add(dialSprite)
      return { die, shade, seal, radius, start, end, stop, colors, index, aura, dialSprite }
    })
    tag = document.createElement('div')
    tag.className = 'cast' + (actor.ally ? '' : ' hostile')
    tag.setAttribute('role', 'status')
    tag.hidden = true
    labels.append(tag)
    tag.classList.toggle('instant', reduce)
    tag.innerHTML =
      '<span>' +
      actor.name +
      ' · d20</span>' +
      ev.rolls
        .map(
          ({ roll, target }) =>
            '<b class="' +
            (roll >= 18 ? 'crit' : '') +
            '">' +
            (ev.rolls.length > 1 ? '<small>' + state.units[target].name + '</small>' : '') +
            roll +
            (roll >= 18 ? ' · Critical +3' : roll <= 3 ? ' · Glancing −1' : ' · Hit') +
            '</b>',
        )
        .join('')
    const captions = [...tag.querySelectorAll('b')]
    let bounce = 0,
      last,
      seconds = 0
    return (now) => {
      // A stalled frame or a background tab should never consume the entire reveal.
      seconds += Math.min(0.1, (now - (last ?? now)) * 0.001)
      last = now
      const phase = rollPhase(reduce ? 2 : seconds)
      if (phase.phase === 'attack') {
        clear()
        return false
      }
      const { t, lift, out, hold } = phase
      focus = reduce ? 0 : phase.focus
      group.visible = true
      if (tag.dataset.phase !== phase.phase) {
        tag.dataset.phase = phase.phase
        if (phase.phase === 'lift') cue('lift')
      }
      labels.parentElement.style.setProperty('--roll-focus', focus)
      const hop =
        t < 0.51
          ? (0.51 - t) * (t + 0.13) * 21
          : t < 0.82
            ? (t - 0.51) * (0.82 - t) * 21
            : (t - 0.82) * (1 - t) * 21
      const contact = t >= 1 ? 3 : t >= 0.82 ? 2 : t >= 0.51 ? 1 : 0
      if (contact > bounce && !reduce) {
        bounce = contact
        cue('die', contact)
      }
      const width = labels.clientWidth,
        height = labels.clientHeight
      for (const [i, d] of dice.entries()) {
        const { die, shade, seal, radius, start, end, stop, colors, index, aura, dialSprite } = d
        if (t === 1 && !d.landed) {
          d.landed = true
          colors.array.fill(0.22)
          colors.array.fill(1.48, index * 9, index * 9 + 9)
          colors.needsUpdate = true
        }
        if (!d.rest) {
          die.position.lerpVectors(start, end, 1 - (1 - t) ** 1.35)
          const { x, z } = die.position
          const ground = terrain.surface(x, z)
          die.quaternion.setFromAxisAngle(axis, (1 - t) ** 1.32 * (9 + i * 0.6)).multiply(stop)
          const vertices = shape.geometry.attributes.position
          let clearance = 0
          const v = new V()
          for (let j = 0; j < vertices.count; j++)
            clearance = Math.max(
              clearance,
              -v.fromBufferAttribute(vertices, j).applyQuaternion(die.quaternion).y,
            )
          die.position.y = ground + clearance * radius + hop + 0.035
          shade.position.set(x, ground + 0.04, z)
          shade.material.opacity = 0.86 / (1 + hop)
          seal.position.set(x, ground + 0.055, z)
          seal.material.opacity = clamp((t - 0.8) * 4, 0, 0.8)
          aura.position.copy(die.position)
          if (t === 1) d.rest = die.position.clone()
        }
        if (reduce) continue
        const flare = phase.glow * (1 - lift)
        die.material.emissiveIntensity = 0.1 + flare * 0.85 - 0.06 * focus
        aura.material.opacity = flare * 0.92 + focus * (0.54 + 0.08 * Math.sin(hold * 4))
        seal.scale.setScalar(1 + phase.glow * 0.25)
        if (t === 1) seal.material.opacity = 0.8 * (1 - lift)
        if (t === 1) shade.material.opacity = 0.86 * (1 - lift)
        if (!lift) continue
        if (die.parent !== lifted) {
          lifted.add(die, aura, dialSprite)
          die.castShadow = false
        }
        const layout = dieLayout(width, height, dice.length, i)
        if (i === 0)
          tag.firstElementChild.style.top =
            Math.min(height * 0.17, layout.y - layout.radius * 1.35 - height * 0.08) + 'px'
        const caption = captions[i]
        caption.style.left = layout.x + 'px'
        caption.style.top = layout.y + layout.radius * 1.32 + 'px'
        caption.style.width = layout.space + 'px'
        caption.style.fontSize = clamp(Math.min(layout.space * 0.083, layout.radius * 0.31), 11, 26) + 'px'
        // Interpolate projected size as the die rises. This also follows orbit and resize.
        const toEye = d.rest.clone().applyMatrix4(camera.matrixWorldInverse)
        const distance = T.MathUtils.lerp(Math.max(1, -toEye.z), 3.2, lift)
        const pixel = (2 * Math.tan((camera.fov * Math.PI) / 360)) / height
        const screen = d.rest.clone().project(camera)
        const x = T.MathUtils.lerp(screen.x, (layout.x * 2) / width - 1, lift)
        const y =
          T.MathUtils.lerp(screen.y, 1 - (layout.y * 2) / height, lift) +
          0.11 * Math.sin(lift * Math.PI) +
          0.007 * Math.sin(hold * 3) +
          0.09 * out
        die.position
          .set(x * width * 0.5 * pixel * distance, y * height * 0.5 * pixel * distance, -distance)
          .applyMatrix4(camera.matrixWorld)
        const size = T.MathUtils.lerp(radius / Math.max(1, -toEye.z), layout.radius * pixel, lift) * distance
        die.scale.setScalar(size * Math.max(0.001, 1 - out))
        const facing = camera.quaternion.clone().multiply(shape.faces[index].toLocal)
        die.quaternion.slerpQuaternions(stop, facing, lift)
        die.rotateZ(Math.sin(lift * Math.PI) * 0.17)
        const behind = die.position.clone().addScaledVector(camera.getWorldDirection(new V()), size * 0.45)
        for (const sprite of [aura, dialSprite]) sprite.position.copy(behind)
        aura.scale.setScalar(size * 5.8)
        dialSprite.scale.setScalar(size * 2.9)
        dialSprite.material.opacity = focus * 0.8
        dialSprite.material.rotation = 0.32 * lift + hold * 0.05
      }
      if (phase.phase === 'result' && tag.hidden) tag.hidden = false
      if (reduce) {
        timer = setTimeout(() => {
          clear()
          redraw()
        }, 1550)
        return false
      }
      tag.style.opacity = 1 - out
      return true
    }
  }
  return {
    cast,
    clear,
    render,
    get focus() {
      return focus
    },
  }
}
