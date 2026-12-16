import { MathUtils } from 'three'
const smooth = MathUtils.smoothstep
const pulse = (t, start, peak, finish) => smooth(t, start, peak) * (1 - smooth(t, peak, finish))
const tau = Math.PI * 2
const hold = (t, start, end, ease) => smooth(t, start, start + ease) * (1 - smooth(t, end, end + ease))

// Eyes lead the turn, then relax back to centre as the head catches up.
// Evaluate from the game clock so a paused or replayed pose is reproducible.
function attention(t, lag, ease) {
  const time = t - lag
  return hold(time, 0.62, 2.45, ease) - hold(time, 4.13, 5.84, ease) + 0.58 * hold(time, 8.4, 9.1, ease)
}

// Each GLB contains the full bind pose. All layers share a single joint hierarchy.
export function rig(body, type) {
  const { skeleton } = body.getObjectByProperty('isSkinnedMesh', true)
  const joints = Object.fromEntries(skeleton.bones.map((bone) => [bone.name, bone]))
  const b = (name) => joints[name]
  const baseY = b('hips').position.y
  const wolf = type === 'wolf',
    dragon = type === 'dragon',
    winged = dragon || type === 'demon'
  const robe = type === 'seer' || type === 'lich'
  const seer = type === 'seer',
    warden = type === 'guard'
  const face = body.getObjectByName('Expression')
  const rate = seer ? 1.64 : warden ? 1.83 : 2.15
  return function pose(
    t,
    { stride = 0, walk = 0, action = '', progress = 0, recoil = 0, fall = 0, guard = false, still = false },
  ) {
    const attack = action === 'strike' || action === 'rush',
      magic = action === 'spell' || action === 'heal'
    const windup = pulse(progress, 0, 0.26, 0.56)
    const impact = pulse(progress, 0.3, 0.54, 1)
    const cast = pulse(progress, 0.03, 0.44, 0.98)
    const brace = guard ? 0.84 : action === 'guard' ? cast : 0
    const swing = attack ? impact - windup * 0.64 : 0
    const breath = still ? 0 : Math.sin(t * rate),
      sway = still ? 0 : Math.sin(t * 1.31)
    const phase = stride * tau
    const gait = walk * (robe ? 0.42 : dragon ? 0.12 : 1)
    const stepLift = gait * Math.abs(Math.sin(phase))
    const bob = stepLift * (wolf ? 0.039 : 0.028) + breath * 0.004
    const lift = type === 'lich' || dragon ? 0.04 + 0.024 * breath + walk * 0.16 : 0
    b('hips').position.y = baseY + (bob + lift - 0.035 * brace - 0.038 * windup - 0.07 * fall)
    b('hips').position.z = 0.12 * swing - 0.06 * recoil
    b('hips').rotation.set(
      0.08 * walk - 0.84 * fall,
      0.075 * Math.cos(phase) * gait,
      0.018 * sway + 0.29 * fall,
    )
    b('spine').rotation.set(
      0.035 * breath + 0.23 * swing - 0.31 * recoil + 0.19 * brace - 0.14 * (magic ? cast : 0),
      0.07 * sway + 0.47 * swing - 0.15 * Math.cos(phase) * gait,
      0.025 * breath + 0.09 * recoil,
    )
    b('head').rotation.set(
      -0.04 * breath + 0.14 * impact - 0.19 * recoil,
      0.23 * sway - 0.2 * swing,
      0.04 * sway,
    )
    if (face || warden) {
      const time = (t + (seer ? 3.18 : warden ? 6.4 : 0)) % 11.6
      const intent = Math.max(attack || magic ? cast : 0, brace, recoil, fall)
      const idle = still ? 0 : (1 - intent) * (1 - 0.72 * walk)
      const turn = idle * attention(time, 0.12, warden ? 0.66 : seer ? 0.54 : 0.36)
      const head = b('head').rotation
      head.y = 0.19 * turn - 0.045 * sway - 0.33 * swing
      head.z = (seer ? -0.08 : 0.025) * turn - 0.055 * recoil
      head.x += (seer ? -0.065 : 0.045) * turn + 0.28 * fall
      if (warden) {
        head.x += 0.13 * brace + 0.09 * windup - 0.065 * recoil
        b('spine').rotation.y += 0.075 * turn
        b('spine').rotation.x += 0.045 * brace
      }
      if (face) {
        head.x += 0.14 * recoil
        const weights = face.morphTargetInfluences
        const channels = face.morphTargetDictionary
        const blink = still
          ? 0
          : Math.max(
              pulse(time, 1.31, 1.395, 1.55),
              pulse(time, 5.05, 5.135, 5.29),
              pulse(time, 9.42, 9.505, 9.66),
              smooth(recoil, 0.38, 0.9),
              smooth(fall, 0.1, 0.65),
            )
        const open = still ? 0 : 1 - blink
        const gaze = open * (idle * attention(time, 0, 0.11) - 0.62 * turn)
        const heal = action === 'heal' ? cast : 0
        weights[channels.blink] = blink
        weights[channels.lookRight] = Math.max(0, gaze)
        weights[channels.lookLeft] = Math.max(0, -gaze)
        weights[channels.focus] = open * Math.max(0, intent - heal, 0.24 * Math.abs(turn))
        weights[channels.soften] = open * (0.82 * heal + idle * (0.12 + 0.09 * breath))
      }
    }
    for (const s of [-1, 1]) {
      const footPhase = phase + (s < 0 ? Math.PI : 0)
      for (const pair of wolf ? ['hind', 'fore'] : ['hind']) {
        const leg = pair + s
        const angle = footPhase + (pair === 'fore' ? Math.PI : 0)
        const flex = Math.max(0, Math.sin(angle)) * gait
        const thigh = 0.47 * Math.cos(angle) * gait - 0.33 * flex - 0.21 * brace
        const knee = 0.72 * flex + brace * 0.43
        b(leg).rotation.x = thigh
        b('knee' + leg).rotation.x = knee
        b('ankle' + leg).rotation.x = -(thigh + knee) * 0.81
      }
      if (!wolf) {
        const raising = magic ? cast * (s === -1 ? 0.74 : 0.53) : 0
        b('arm' + s).rotation.set(
          -0.29 * Math.cos(footPhase) * gait + 0.028 * breath - 0.58 * swing - 0.3 * brace - raising,
          0.21 * s * swing,
          s * (0.025 * sway + raising * 0.53 + 0.08 * brace),
        )
        b('elbow' + s).rotation.x = -0.26 * cast - 0.16 * brace - 0.12 * walk
      }
      if (winged)
        b('wing' + s).rotation.z =
          s *
          ((still ? 0 : Math.sin(t * 4.4)) * (dragon ? 0.28 : 0.12) +
            walk * 0.24 * Math.sin(phase) +
            cast * 0.24)
    }
    if (joints.mantle) {
      // Keep folds behind the feet. Delayed motion at the hem follows each step.
      const ripple = still ? 0 : Math.sin(t * rate - 1.1)
      const trail = type === 'seer' ? 0.29 : 1
      b('mantle').rotation.set(
        trail * (walk * 0.25 + 0.08 * cast + 0.12 * recoil + 0.024 * ripple),
        -0.07 * sway,
        0.035 * breath + 0.08 * gait * Math.sin(phase),
      )
      b('hem').rotation.set(
        trail * (0.09 * gait * Math.cos(phase) + 0.08 * impact + 0.034 * breath),
        0.06 * ripple,
        0.05 * sway,
      )
    }
    if (type === 'guard') {
      const lift = 0.48 * windup + 0.23 * impact + 0.17 * brace + 0.105 * walk
      b('grip').rotation.set(-lift, 0.24 * swing, 0.17 * swing)
    }
    if (wolf || dragon) b('tail').rotation.y = 0.25 * sway + 0.18 * Math.sin(phase) * walk
  }
}
