// The shipped clips have different headroom. These are linear gains measured
// against the source files, with space for narration over a battle.
const levels = {
  vale: 1.1,
  march: 0.46,
  cinders: 0.09,
  step: 0.65,
  click: 0.12,
  impact: 7,
  guard: 3.2,
  spell: 0.22,
  heal: 0.4,
  discovery: 3.5,
  win: 0.24,
  loss: 0.86,
}
const regions = ['vale', 'march', 'cinders']
// Music is optional. The source distribution builds without the recordings.
const themeUrl = import.meta.env.VITE_TITLE_THEME
const valeUrl = import.meta.env.VITE_VALE_THEME

export function soundscape(prefs, onVoice) {
  let context,
    mix,
    bed,
    voice,
    region,
    warmed = false,
    lastStep = -Infinity
  let atTitle = false,
    traveling = false
  const titleTrack = musicTrack(themeUrl, 0.62)
  const valeTrack = musicTrack(valeUrl, 0.45)
  const files = new Map()
  const playing = new Set()

  function load(name) {
    if (!files.has(name)) {
      const file = fetch('/audio/' + name + '.mp3')
        .then((r) => {
          if (!r.ok) throw new Error('Audio unavailable')
          return r.arrayBuffer()
        })
        .then((data) => context.decodeAudioData(data))
        .catch(() => {
          files.delete(name)
          return null
        })
      files.set(name, file)
    }
    return files.get(name)
  }
  function play(buffer, gain, loop = false, rate = 1) {
    const source = context.createBufferSource()
    const volume = context.createGain()
    source.buffer = buffer
    source.loop = loop
    source.playbackRate.value = rate
    volume.gain.value = gain
    source.connect(volume).connect(mix)
    source.start()
    return { source, gain: volume.gain }
  }
  function fade(out, seconds) {
    if (!out) return
    const now = context.currentTime
    out.gain.cancelScheduledValues(now)
    out.gain.setTargetAtTime(0, now, seconds / 4)
    out.source.stop(now + seconds)
  }
  function musicTrack(url, volume) {
    let stream,
      gain,
      timer,
      target = 0
    function update(inScene, enabled) {
      if (!url || !context) return
      const audible = enabled && prefs.sound
      const level = inScene && audible ? (voice ? 0.105 : volume) : 0
      if (level === target && (!level || !stream.paused)) return
      target = level
      clearTimeout(timer)
      if (!stream) {
        stream = new Audio(url)
        stream.loop = true
        const node = context.createGain()
        gain = node.gain
        gain.value = 0
        context.createMediaElementSource(stream).connect(node).connect(mix)
      }
      const now = context.currentTime
      gain.cancelScheduledValues(now)
      if (level) {
        if (stream.paused) stream.play().catch(() => {})
        gain.setTargetAtTime(level, now, voice ? 0.075 : 0.35)
      } else {
        const seconds = audible ? 1.4 : 0.12
        gain.setTargetAtTime(0, now, seconds / 6)
        timer = setTimeout(() => stream.pause(), seconds * 1000)
      }
    }
    return {
      update,
      get playing() {
        return target > 0 && !stream.paused
      },
    }
  }
  function score() {
    titleTrack.update(atTitle, prefs.music)
    valeTrack.update(!atTitle && traveling && region === 0, prefs.travelMusic)
  }
  function titleMusic(show) {
    atTitle = show
    score()
  }
  function balance() {
    score()
    if (bed?.gain) bed.gain.setTargetAtTime(levels[bed.name] * (voice ? 0.4 : 1), context.currentTime, 0.32)
  }
  async function landscape(act, onRoad = false) {
    region = act
    traveling = onRoad
    score()
    const name = regions[act]
    if (!context || !prefs.sound || !prefs.ambience || bed?.name === name || !name) return
    const previous = bed
    const pending = { name }
    bed = pending
    if (previous?.source) fade(previous, 1.3)
    const buffer = await load(name)
    if (bed !== pending) return
    if (!buffer) {
      bed = null
      return
    }
    Object.assign(bed, play(buffer, 0, true))
    balance()
  }
  function unlock() {
    if (!prefs.sound || !window.AudioContext) return
    if (!context) {
      try {
        context = new AudioContext()
        mix = context.createDynamicsCompressor()
        mix.threshold.value = -9
        mix.connect(context.destination)
      } catch {
        context = null
        return
      }
    }
    if (context.state !== 'running') context.resume().catch(() => {})
    landscape(region, traveling)
    if (prefs.effects && !warmed) {
      warmed = true
      for (const name of Object.keys(levels)) if (!regions.includes(name)) load(name)
    }
  }
  function stopVoice() {
    if (!voice) return
    if (voice.source) fade(voice, 0.12)
    voice = null
    balance()
    onVoice(false)
  }
  async function narrate(index) {
    if (!context || !prefs.sound) return
    stopVoice()
    const pending = { name: 'chapter-' + (index + 1) }
    voice = pending
    balance()
    onVoice(true)
    const buffer = await load(pending.name)
    files.delete(pending.name)
    if (voice !== pending) return
    if (!buffer) {
      stopVoice()
      return
    }
    Object.assign(voice, play(buffer, 0.9))
    balance()
    voice.source.onended = () => {
      if (voice === pending) {
        voice = null
        balance()
        onVoice(false)
      }
    }
  }
  async function cue(name, bounce = 1) {
    if (!context || !prefs.sound || !prefs.effects || document.hidden) return
    const now = context.currentTime
    if (name === 'lift') {
      // A soft rising chord follows the die into focus.
      for (const hz of [440, 660, 880]) {
        const source = context.createOscillator(),
          volume = context.createGain()
        source.frequency.setValueAtTime(hz * 0.75, now)
        source.frequency.exponentialRampToValueAtTime(hz, now + 0.52)
        volume.gain.setValueAtTime(0, now)
        volume.gain.linearRampToValueAtTime(0.016, now + 0.35)
        volume.gain.exponentialRampToValueAtTime(0.0001, now + 1.18)
        source.connect(volume).connect(mix)
        const note = { source, gain: volume.gain }
        playing.add(note)
        source.onended = () => playing.delete(note)
        source.start(now)
        source.stop(now + 1.2)
      }
      return
    }
    if (name === 'die') {
      // A short wooden tap and higher overtones decay with each bounce.
      for (const frequency of [430, 1050, 1740]) {
        const source = context.createOscillator(),
          gain = context.createGain()
        source.frequency.setValueAtTime(frequency + bounce * 39, now)
        source.frequency.exponentialRampToValueAtTime(frequency * 0.62, now + 0.03)
        gain.gain.setValueAtTime(0.085 / bounce, now)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055)
        source.connect(gain).connect(mix)
        source.start(now)
        source.stop(now + 0.06)
      }
      return
    }
    if (name === 'step') {
      if (now - lastStep < 0.18) return
      lastStep = now
    }
    const buffer = await load(name)
    if (!buffer || !prefs.sound || !prefs.effects || document.hidden || context.currentTime - now > 1) return
    const rate = ['step', 'impact', 'click'].includes(name) ? 0.93 + Math.random() * 0.14 : 1
    const effect = play(buffer, levels[name] * (voice ? 0.52 : 1), false, rate)
    playing.add(effect)
    effect.source.onended = () => playing.delete(effect)
  }
  function refresh() {
    if (!prefs.sound || !prefs.effects) {
      for (const effect of playing) fade(effect, 0.05)
      playing.clear()
    }
    if (!prefs.sound || !prefs.ambience) {
      if (bed?.source) fade(bed, 0.15)
      bed = null
    }
    if (!prefs.sound || !prefs.narration) stopVoice()
    if (prefs.sound) unlock()
    else score()
  }
  document.addEventListener('visibilitychange', () => {
    if (!context) return
    if (document.hidden) context.suspend().catch(() => {})
    else if (prefs.sound) unlock()
  })
  return {
    hasTheme: !!themeUrl,
    hasValeTheme: !!valeUrl,
    get themePlaying() {
      return titleTrack.playing
    },
    titleMusic,
    unlock,
    refresh,
    landscape,
    cue,
    narrate,
    stopVoice,
    get speaking() {
      return !!voice
    },
  }
}
