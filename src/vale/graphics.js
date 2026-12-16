// Caps are in drawing-buffer pixels per CSS pixel. HUD text stays at native resolution.
export const presets = [
  { name: 'Performance', ratio: 1, fps: 30, shadow: 1024, samples: 0, density: 0.5, distance: 52 },
  { name: 'Balanced', ratio: 1.5, fps: 45, shadow: 2048, samples: 2, density: 0.8, distance: 62 },
  { name: 'High', ratio: 2, fps: 60, shadow: 2048, samples: 2, density: 1, distance: 69 },
  { name: 'Ultra', ratio: 3, fps: 60, shadow: 2048, samples: 4, density: 1, distance: 69 },
]
export const modes = ['Auto', ...presets.map((p) => p.name)]

export function graphicsController(saved, save) {
  let mode = modes.includes(saved?.mode) ? saved.mode : 'Auto'
  let result = saved?.result
  if (!presets.some((p) => p.name === result?.name)) result = null
  let tier,
    ceiling,
    trial,
    maxRatio = 1,
    pixels = 0
  let last, due, elapsed, frames, warmup, slow, fast, fps
  function reset() {
    last = due = undefined
    elapsed = frames = slow = fast = 0
    warmup = 5
    fps = 0
  }
  function persist() {
    save({ mode, result })
  }
  function select() {
    const name = mode === 'Auto' ? (result?.name ?? 'Balanced') : mode
    tier = presets.findIndex((p) => p.name === name)
    trial = mode === 'Auto' && Number.isFinite(result?.ratio) && result.ratio >= 1 ? result.ratio : undefined
    ceiling = tier
    reset()
  }
  select()

  function calibrate(ms) {
    // Measured frame time includes both GPU work and display sync. Probe the
    // next tier with headroom, then verify it on the actual scene before saving.
    const budget = 1000 / 45
    const ratio = trial ?? Math.min(maxRatio, presets[tier].ratio)
    const estimate = Math.floor(ratio * Math.sqrt(budget / ms) * 8) / 8
    if (ms > budget && tier > 0) {
      // Try one intermediate scale before falling back to the last passing tier.
      if (!trial && estimate > presets[tier - 1].ratio) {
        trial = estimate
        reset()
        return
      }
      tier--
      trial = undefined
      if (tier === 0) {
        reset()
        return
      }
    } else if (!trial && tier > 0 && estimate > ratio && tier + 1 < presets.length && ratio < maxRatio) {
      tier++
      reset()
      return
    }
    ceiling = tier
    result = { name: presets[tier].name, pixels, ratio: trial ?? presets[tier].ratio }
    persist()
    reset()
  }
  function adapt(ms) {
    // Keep temporary drops out of storage. Recover slowly up to the tested ceiling.
    slow = ms > 1000 / 40 ? slow + 1 : 0
    fast = ms < 1000 / 53 ? fast + 1 : 0
    if (slow >= 2 && tier > 0) tier--
    else if (fast >= 10 && tier < ceiling) tier++
    else return
    reset()
  }
  return {
    get mode() {
      return mode
    },
    get profile() {
      return presets[tier]
    },
    get ratio() {
      return Math.min(maxRatio, this.profile.ratio, trial ?? Infinity)
    },
    get calibrating() {
      return mode === 'Auto' && !result
    },
    get fps() {
      return fps
    },
    reset,
    choose(name, retry = false) {
      if (!modes.includes(name)) return
      mode = name
      if (retry) result = null
      select()
      persist()
    },
    resize(w, h, dpr) {
      // Bound the HDR lens target and multisample buffers on large displays.
      maxRatio = Math.min(dpr, 3, 4096 / Math.max(w, h), Math.sqrt(4200000 / (w * h)))
      pixels = Math.round(w * h * maxRatio ** 2)
      if (!result || !(result.pixels >= pixels * 0.65 && result.pixels <= pixels * 1.55)) {
        result = null
        select()
      } else reset()
    },
    due(now, dirty) {
      // Carry fractional deadlines across refreshes (45 FPS on a 60 Hz panel).
      const interval = 1000 / (mode === 'Auto' ? 60 : this.profile.fps)
      if (!dirty && now + 1 < due) return false
      due = due > now - interval && due <= now + 1 ? due + interval : now + interval
      return true
    },
    sample(now) {
      const dt = now - last
      last = now
      // Calibration draws continuously, even with reduced motion. A slow GPU
      // can take over half a second per frame and still needs a finite test.
      if (!(dt > 0) || (!this.calibrating && dt >= 500)) {
        frames = elapsed = 0
        return
      }
      if (warmup > 0) {
        warmup--
        return
      }
      elapsed += dt
      frames++
      if (elapsed < 1000) return
      const ms = elapsed / frames
      fps = Math.round(1000 / ms)
      frames = elapsed = 0
      if (this.calibrating) calibrate(ms)
      else if (mode === 'Auto') adapt(ms)
    },
  }
}

export function shadowSize(shadow, size) {
  if (shadow.mapSize.x === size) return
  shadow.mapSize.set(size, size)
  shadow.map?.dispose()
  shadow.map = null
}
