import { MathUtils } from 'three'
const smooth = MathUtils.smoothstep
const pulse = (t, start, peak, finish) => smooth(t, start, peak) * (1 - smooth(t, peak, finish))
// Shared by the poses, projectile flight, audio and health-bar reveal.
export const releaseAt = 0.37
export const contactAt = (action) =>
  action === 'spell' || action === 'heal' ? 0.64 : action === 'guard' ? 0.32 : 0.48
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
  const heavy = type === 'golem' || type === 'troll'
  const ranger = type === 'ranger'
  // Two-link leg lengths and resting knee offset come from the bind pose.
  const upper = b('kneehind1').position,
    lower = b('anklehind1').position
  const l1 = upper.length(),
    l2 = lower.length(),
    height = -upper.y - lower.y
  const hipRest = Math.atan2(upper.z, -upper.y)
  const kneeRest = hipRest - Math.atan2(lower.z, -lower.y)
  const acos = (x) => Math.acos(MathUtils.clamp(x, -1, 1))
  const face = body.getObjectByName('Expression')
  const rate = seer ? 1.64 : warden ? 1.83 : 2.15
  return function pose(
    t,
    { stride = 0, walk = 0, action = '', progress = 0, recoil = 0, fall = 0, guard = false, still = false },
  ) {
    const attack = action === 'strike' || action === 'rush',
      magic = action === 'spell' || action === 'heal'
    // A held anticipation, fast transfer of weight and slower recovery.
    const windup = pulse(progress, 0, heavy ? 0.34 : 0.28, 0.49)
    const impact = attack || magic ? pulse(progress, 0.32, contactAt(action), heavy ? 0.96 : 0.84) : 0
    const follow = pulse(progress, 0.53, 0.73, 1)
    const cast = magic ? hold(progress, 0.02, 0.51, 0.34) : 0
    const release = magic ? pulse(progress, 0.26, releaseAt + 0.05, 0.78) : 0
    const gather = magic ? pulse(progress, 0, 0.24, 0.46) : 0
    // The guard flag persists until the next turn. Settle into that stance
    // from the peak instead of springing upright at the end of the action.
    const stance = guard ? 0.84 : 0
    const brace =
      action === 'guard'
        ? smooth(progress, 0, contactAt(action)) - (1 - stance) * smooth(progress, contactAt(action), 1)
        : stance
    const swing = attack ? impact - windup * 0.68 - 0.12 * follow : 0
    const duck = attack ? (wolf ? 0.079 : heavy ? 0.057 : 0.038) * windup : 0.015 * gather
    const reach = attack ? (wolf ? 0.21 : warden ? 0.114 : heavy ? 0.082 : 0.095) * swing : 0.025 * release
    const twist = attack
      ? (wolf ? 0.085 : heavy ? 0.38 : warden ? 0.28 : 0.52) * swing
      : magic
        ? (seer ? -0.14 : 0.32) * (release - gather)
        : 0
    const breath = still ? 0 : Math.sin(t * rate),
      sway = still ? 0 : Math.sin(t * 1.31)
    const phase = stride * tau
    const gait = walk * (robe ? 0.42 : dragon ? 0.12 : 1)
    const stepLift = gait * Math.abs(Math.sin(phase))
    const bob = stepLift * (wolf ? 0.039 : 0.028) + breath * 0.004
    const lift = type === 'lich' || dragon ? 0.04 + 0.024 * breath + walk * 0.16 : 0
    const shift = reach - 0.046 * recoil
    const sink = 0.028 * brace + duck + 0.019 * recoil + (shift * shift) / (2 * height)
    b('hips').position.y = baseY + bob + lift - sink - 0.07 * fall
    b('hips').position.z = shift
    let hipAngle = 0,
      kneeAngle = 0
    if (sink > 0) {
      const d = Math.hypot(height - sink, shift)
      hipAngle = hipRest + Math.atan2(shift, height - sink) - acos((d * d + l1 * l1 - l2 * l2) / (2 * d * l1))
      kneeAngle = acos((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2)) - kneeRest
    }
    b('hips').rotation.set(
      0.08 * walk - 0.84 * fall,
      0.075 * Math.cos(phase) * gait,
      0.018 * sway + 0.29 * fall,
    )
    b('spine').rotation.set(
      0.035 * breath +
        (wolf ? 0.1 : heavy ? 0.31 : 0.21) * swing -
        0.24 * recoil +
        0.16 * brace +
        0.12 * release -
        0.135 * gather -
        (seer ? 0.11 : 0.045) * cast,
      0.07 * sway + twist - 0.15 * Math.cos(phase) * gait,
      0.025 * breath + 0.09 * recoil + 0.078 * swing + (seer ? 0.065 : -0.05) * release,
    )
    b('head').rotation.set(
      -0.04 * breath +
        (wolf ? 0.29 : dragon ? 0.23 : -0.09) * impact -
        0.19 * recoil +
        0.12 * gather -
        0.07 * release,
      0.17 * sway - 0.64 * twist,
      0.04 * sway,
    )
    if (face || warden) {
      const time = (t + (seer ? 3.18 : warden ? 6.4 : 0)) % 11.6
      const intent = Math.max(attack ? Math.max(windup, impact) : cast, brace, recoil, fall)
      const idle = still ? 0 : (1 - intent) * (1 - 0.72 * walk)
      const turn = idle * attention(time, 0.12, warden ? 0.66 : seer ? 0.54 : 0.36)
      const head = b('head').rotation
      head.y = 0.19 * turn - 0.045 * sway - 0.83 * twist
      head.z = (seer ? -0.08 : 0.025) * turn - 0.055 * recoil
      head.x += (seer ? -0.065 : 0.045) * turn + 0.28 * fall
      if (warden) {
        head.x += 0.12 * brace + 0.13 * windup - 0.065 * recoil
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
        // Counter the hips' fore/aft travel to keep the feet planted.
        const thigh = 0.48 * Math.cos(angle) * gait - 0.31 * flex + hipAngle
        const knee = 0.74 * flex + kneeAngle
        b(leg).rotation.x = thigh
        b('knee' + leg).rotation.x = knee
        b('ankle' + leg).rotation.x = -(thigh + knee) + 0.24 * flex
      }
      if (!wolf) {
        const lead = s === -1
        let lift = 0,
          spread = 0,
          flex = 0
        if (magic) {
          // Aelira reaches forward while Lyra lifts the staff and opens her palm.
          if (seer) {
            lift = lead ? 0.59 * cast + 0.11 * gather : 0.17 * cast + 0.32 * release
            spread = lead ? 0.12 * cast : 0.33 * cast
            flex = lead ? 0.08 * cast : 0.29 * gather
          } else if (ranger) {
            lift = lead ? 0.6 * cast : 0.86 * cast + 0.47 * release
            spread = lead ? 0.21 * cast : 0.46 * gather + 0.08 * cast
            flex = lead ? 0.24 * gather : 0.62 * gather + 0.14 * release
          } else {
            lift = (lead ? 0.73 : 0.45) * cast + 0.24 * release
            spread = 0.27 * cast
            flex = 0.27 * gather
          }
        } else if (attack) {
          lift = lead
            ? 0.86 * windup + (heavy ? 1.12 : 0.9) * impact + 0.22 * follow
            : 0.42 * windup - 0.21 * impact
          spread = lead ? 0.38 * windup + 0.1 * impact : 0.18 * impact
          flex = lead ? 0.56 * windup + 0.09 * impact : 0.15 * windup
        }
        b('arm' + s).rotation.set(
          -0.31 * Math.cos(footPhase) * gait + 0.028 * breath - lift - 0.3 * brace + 0.11 * recoil,
          -0.38 * twist + s * 0.08 * recoil,
          s * (0.025 * sway + spread + 0.08 * brace + 0.09 * recoil),
        )
        b('elbow' + s).rotation.x = -flex - 0.16 * brace - 0.12 * walk - 0.24 * recoil
      }
      if (joints['lock' + s]) {
        // Inertial lag along the two hinged locks, sampled from action phase.
        const lag = pulse(progress, 0.31, 0.56, 0.81) - 0.52 * pulse(progress, 0.62, 0.84, 1)
        const drag = 0.09 * Math.sin(phase) * gait + 0.13 * lag - 0.09 * recoil
        b('lock' + s).rotation.set(
          0.46 * drag - 0.025 * breath,
          -0.24 * twist,
          0.037 * sway + 0.038 * s * lag,
        )
        b('tip' + s).rotation.set(drag - 0.024 * sway, -0.32 * twist, 0.055 * s * breath + 0.053 * lag)
      }
      if (winged)
        b('wing' + s).rotation.z =
          s *
          ((still ? 0 : Math.sin(t * 4.4)) * (dragon ? 0.28 : 0.12) +
            walk * 0.24 * Math.sin(phase) +
            cast * 0.34 +
            0.16 * windup -
            0.2 * follow)
    }
    if (joints.mantle) {
      // Keep folds behind the feet. Delayed motion at the hem follows each step.
      const ripple = still ? 0 : Math.sin(t * rate - 1.1)
      const trail = type === 'seer' ? 0.29 : 1
      b('mantle').rotation.set(
        trail * (walk * 0.25 + 0.16 * windup + 0.09 * cast + 0.12 * recoil + 0.024 * ripple),
        -0.07 * sway - 0.46 * twist,
        0.035 * breath + 0.08 * gait * Math.sin(phase),
      )
      b('hem').rotation.set(
        trail * (0.09 * gait * Math.cos(phase) + 0.16 * impact - 0.08 * follow + 0.034 * breath),
        0.06 * ripple - 0.28 * twist,
        0.05 * sway,
      )
    }
    if (type === 'guard') {
      const lift = (attack ? 0.69 * windup + 0.61 * impact + 0.2 * follow : 0) + 0.27 * brace + 0.105 * walk
      b('grip').rotation.set(-lift, -0.16 * swing, 0.21 * windup - 0.12 * impact)
    }
    if (wolf || dragon) b('tail').rotation.y = 0.25 * sway + 0.18 * Math.sin(phase) * walk
  }
}
