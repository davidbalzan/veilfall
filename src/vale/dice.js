import * as T from 'three'
import { dieShape, enamel, landing } from './d20.js'
import { shadow, ring, flat, worldPoint, terrainFor } from './scenery.js'
import { passable } from './terrain.js'
import './dice.css'

const V = T.Vector3
const up = new V(0, 1, 0)
const axis = new V(0.82, 0.47, -0.32).normalize()
const clamp = T.MathUtils.clamp
export function tableDice(labels, cue) {
  let shape, group, tag, timer
  const materials = new Map()
  function clear() {
    clearTimeout(timer)
    tag?.remove()
    group?.removeFromParent()
    group?.traverse((m) => {
      if (!m.isMesh || m.geometry === shape.geometry) return
      m.geometry.dispose()
      m.material.dispose()
    })
    group = tag = null
  }
  function cast(scene, camera, state, ev, yaw, reduce, redraw) {
    clear()
    if (!ev.rolls?.length) return
    shape ??= dieShape()
    const actor = state.units[ev.id]
    if (!materials.has(actor.ally)) materials.set(actor.ally, enamel(shape.faces, actor.ally))
    const terrain = terrainFor(state.map)
    group = new T.Group()
    group.visible = false
    scene.add(group)
    const origin = worldPoint(state.map, actor.pos)
    const occupied = new Set(
      state.units.filter((u) => u.hp || ev.rolls.some((r) => r.target === u.id)).map((u) => u.pos),
    )
    // Prefer an open tile in the foreground near the attacker, away from HUD edges.
    const spots = state.map.cells
      .filter((p) => passable(state.map, p) && !occupied.has(p))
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
      return { die, shade, seal, radius, start, end, stop, colors, index }
    })
    tag = document.createElement('div')
    tag.className = 'cast' + (actor.ally ? '' : ' hostile')
    tag.setAttribute('role', 'status')
    tag.hidden = true
    labels.append(tag)
    let bounce = 0
    return (part) => {
      group.visible = true
      const t = reduce ? 1 : clamp(part / 0.57, 0, 1)
      const hop =
        t < 0.51
          ? (0.51 - t) * (t + 0.13) * 21
          : t < 0.82
            ? (t - 0.51) * (0.82 - t) * 21
            : (t - 0.82) * (1 - t) * 21
      const contact = t >= 0.999 ? 3 : t >= 0.82 ? 2 : t >= 0.51 ? 1 : 0
      if (contact > bounce && !reduce) {
        bounce = contact
        cue('die', contact)
      }
      for (const [i, { die, shade, seal, start, end, radius, stop, colors, index }] of dice.entries()) {
        if (t === 1 && tag.hidden) {
          colors.array.fill(0.22)
          colors.array.fill(1.7, index * 9, index * 9 + 9)
          colors.needsUpdate = true
        }
        die.position.lerpVectors(start, end, 1 - (1 - t) ** 1.35)
        const { x, z } = die.position
        const ground = terrain.surface(x, z)
        die.quaternion.setFromAxisAngle(axis, (1 - t) ** 1.32 * (9 + i * 0.6)).multiply(stop)
        // Rotate about the lowest vertex to keep the solid above the table.
        const vertices = shape.geometry.attributes.position
        let lift = 0
        const v = new V()
        for (let j = 0; j < vertices.count; j++)
          lift = Math.max(lift, -v.fromBufferAttribute(vertices, j).applyQuaternion(die.quaternion).y)
        die.position.y = ground + lift * radius + hop + 0.035
        shade.position.set(x, ground + 0.04, z)
        shade.material.opacity = 0.86 / (1 + hop)
        seal.position.set(x, ground + 0.055, z)
        seal.material.opacity = clamp((t - 0.8) * 4, 0, 0.8)
      }
      if (t === 1 && tag.hidden) {
        tag.hidden = false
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
                (ev.rolls.length > 1 ? state.units[target].name + ' ' : '') +
                roll +
                (roll >= 18 ? ' · Critical +3' : roll <= 3 ? ' · Glancing −1' : ' · Normal') +
                '</b>',
            )
            .join('')
      }
      if (part === 1)
        timer = setTimeout(
          () => {
            clear()
            redraw()
          },
          reduce ? 1550 : 1150,
        )
    }
  }
  return { cast, clear }
}
