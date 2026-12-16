// Rebuild the campaign mix from a clean set of the 0.5.3 recordings.
// Usage: node scripts/sound.mjs <dry audio directory> [destination]
import { readFileSync, mkdirSync, realpathSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'

const [, , dry, dest = 'public/audio'] = process.argv
if (!dry) throw Error('Provide the unprocessed 0.5.3 audio directory.')
mkdirSync(dest, { recursive: true })
if (realpathSync(dry) === realpathSync(dest)) throw Error('Keep dry recordings separate.')
const rate = 44100,
  turn = Math.PI * 2
const pcm = ['-f', 'f32le', '-ar', String(rate), '-ac', '2']
const seconds = (t) => Math.round(t * rate)
const sound = (t) => new Float32Array(seconds(t) * 2)
function ffmpeg(args, input) {
  const result = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    input,
    maxBuffer: 40 << 20,
  })
  if (result.status !== 0) throw Error(String(result.stderr))
  return result.stdout
}
function original(name, filter = 'anull') {
  const b = ffmpeg(['-i', 'pipe:', '-af', filter, ...pcm, 'pipe:'], readFileSync(resolve(dry, name + '.mp3')))
  return new Float32Array(b.buffer, b.byteOffset, b.length / 4)
}

let seed = 5721
const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const noise = () => random() * 2 - 1
// All sounds are rendered offline. Keep the action frame exactly at the first transient.
function paint(out, start, len, pan, signal) {
  const left = Math.sqrt(1 - pan),
    right = Math.sqrt(1 + pan)
  const begin = seconds(start),
    n = seconds(len)
  for (let i = 0; i < n; i++) {
    const k = ((begin + i) * 2) % out.length,
      t = i / rate
    const x = signal(t, i / n) * Math.min(1, (n - i) / 130)
    out[k] += x * left
    out[k + 1] += x * right
  }
}
function note(out, at, hz, volume, decay, { pan = 0, attack = 0.002, bend = 0, drift = 0.024 } = {}) {
  paint(out, at, Math.min(decay * 8, out.length / (2 * rate) - at), pan, (t) => {
    const phase = turn * hz * (t + bend * drift * (1 - Math.exp(-t / drift)))
    return volume * Math.sin(phase) * (1 - Math.exp(-t / attack)) * Math.exp(-t / decay)
  })
}
function air(out, at, duration, lo, hi, amt, pan = 0, peak = 0.06) {
  let a = 0,
    b = 0
  const f = 1 - Math.exp((-turn * lo) / rate),
    g = 1 - Math.exp((-turn * hi) / rate)
  paint(out, at, duration, pan, (t, u) => {
    const x = noise()
    a += f * (x - a)
    b += g * (x - b)
    return (b - a) * amt * (1 - Math.exp((-4 * u) / peak)) * Math.exp(-4 * Math.max(0, u - peak))
  })
}
function chime(out, at, hz, amp, length, pan = 0) {
  for (const [ratio, strength, tail] of [
    [1, 1, 1],
    [2.007, 0.39, 0.66],
    [2.87, 0.21, 0.45],
    [4.32, 0.08, 0.23],
    [5.41, 0.03, 0.18],
  ]) {
    note(out, at, hz * ratio, amp * strength, length * tail, { pan, attack: 0.006 })
  }
}
// Irregular early reflections, followed by a diffuse stereo tail.
function room(out, wet, size) {
  const dry = out.slice()
  for (let n = 0; n < 48; n++) {
    const t = (0.013 + 0.003 * n + 0.00019 * n * n + random() * 0.006) * size
    const d = seconds(t) * 2
    const gain = (wet * (0.75 + random() * 0.5) * Math.exp((-6 * t) / size)) / (1 + n * 0.09)
    for (let i = d + (n % 2); i < out.length; i += 2) out[i] += dry[(i - d) ^ 1] * gain
  }
}
function encode(name, out, peak = 0.73, loop = false) {
  let max = 0
  for (const x of out) max = Math.max(max, Math.abs(x))
  if (!(max > 0)) throw Error(name)
  const fade = seconds(0.052)
  for (let i = 0; i < out.length; i++) {
    const gain = loop ? 1 : Math.min(1, (out.length - i) / (2 * fade))
    out[i] = (out[i] * gain * peak) / max
  }
  const raw = Buffer.from(out.buffer, out.byteOffset, out.byteLength)
  ffmpeg(
    [
      ...pcm,
      '-i',
      'pipe:',
      '-map_metadata',
      '-1',
      '-c:a',
      'libmp3lame',
      '-b:a',
      loop ? '112k' : '144k',
      resolve(dest, name + '.mp3'),
    ],
    raw,
  )
}
function texture(out, name, at, level, speed = 1, filter = 'anull') {
  const data = original(name, filter)
  let peak = 0
  for (const x of data) peak = Math.max(peak, Math.abs(x))
  // Trim the lead-in, preserving a millisecond before the first audible sound.
  const start = Math.max(0, Math.floor(data.findIndex((x) => Math.abs(x) > peak * 0.07) / 2) - 44)
  const offset = seconds(at) * 2
  for (let i = 0; offset + 2 * i < out.length; i++) {
    const j = 2 * (start + Math.floor(i * speed))
    if (j + 1 >= data.length) break
    for (let c = 0; c < 2; c++) out[offset + 2 * i + c] += (data[j + c] * level) / peak
  }
}
function render(name, length, fn, wet = 0.11) {
  const out = sound(length)
  fn(out)
  room(out, wet, 0.85)
  encode(name, out)
}

render(
  'click',
  0.33,
  (out) => {
    note(out, 0, 391, 0.65, 0.022, { bend: 0.17 })
    note(out, 0.006, 885, 0.29, 0.031)
    air(out, 0, 0.045, 1100, 6400, 0.56)
  },
  0.04,
)
render(
  'die',
  0.35,
  (out) => {
    note(out, 0, 237, 0.7, 0.033, { bend: 0.46 })
    for (const f of [647, 1381, 2277]) note(out, 0, f, 0.24, 0.018)
    air(out, 0, 0.06, 320, 7200, 0.86)
  },
  0.04,
)
render(
  'step',
  0.47,
  (out) => {
    texture(out, 'step', 0, 0.64, 1, 'highpass=f=76')
    note(out, 0.003, 96, 0.31, 0.043, { bend: 0.45 })
    air(out, 0.025, 0.17, 500, 2800, 0.45)
    for (let i = 0; i < 16; i++) air(out, random() * 0.107, 0.014, 1200, 4900, 0.15, noise() * 0.3)
  },
  0.07,
)
render('guard', 1, (out) => {
  texture(out, 'guard', 0, 0.56, 1, 'highpass=f=140')
  note(out, 0, 117, 0.62, 0.074, { bend: 0.67 })
  air(out, 0, 0.095, 630, 5500, 0.73)
  for (const f of [317, 591, 1016, 1544]) note(out, 0.011, f, 0.15, 0.23, { pan: noise() * 0.42 })
  air(out, 0.084, 0.19, 2200, 8000, 0.21)
})
for (const [name, base, weight] of [
  ['impact', 88, 0.81],
  ['slam', 61, 1.25],
  ['bite', 128, 0.49],
  ['burst', 98, 0.64],
]) {
  render(
    name,
    name === 'slam' ? 1.24 : 0.84,
    (out) => {
      note(out, 0, base, weight, name === 'slam' ? 0.135 : 0.066, { bend: 1.75, drift: 0.022 })
      note(out, 0.006, base * 1.67, 0.43, 0.051, { bend: 0.32 })
      air(out, 0, 0.16, 280, 4200, 1.13)
      air(out, 0.023, 0.24, 75, 857, 1.9)
      if (name === 'bite') {
        for (let i = 0; i < 15; i++) air(out, 0.018 + i * 0.006, 0.036, 300, 7800, 0.47, noise() * 0.45)
        note(out, 0.041, 149, 0.17, 0.082, { bend: 0.96 })
      } else if (name === 'burst') {
        for (let j = 0; j < 7; j++)
          chime(out, 0.016 + j * 0.011, 440 * 2 ** (j / 5), 0.09, 0.17, noise() * 0.5)
      } else {
        texture(out, 'impact', 0, 0.81, name === 'slam' ? 0.84 : 1, 'highpass=f=105')
        for (let i = 0; i < 6; i++)
          note(out, 0.02 + random() * 0.055, 343 + 926 * random(), 0.07, 0.15, { pan: noise() * 0.43 })
      }
    },
    0.18,
  )
}
render(
  'spell',
  0.94,
  (out) => {
    texture(out, 'spell', 0, 0.33, 1.1, 'highpass=f=210')
    air(out, 0, 0.36, 200, 1700, 1.12, -0.2, 0.26)
    air(out, 0.04, 0.45, 1900, 7400, 0.16, 0.29, 0.41)
    for (const f of [220, 330, 440, 662])
      note(out, 0, f, 0.095, 0.15, { attack: 0.032, bend: -0.53, drift: 0.11, pan: noise() * 0.3 })
  },
  0.14,
)
for (const [name, notes, length] of [
  ['lift', [220, 330, 440, 660], 1.45],
  ['heal', [293.66, 440, 587.33, 739.99, 880], 1.92],
]) {
  render(
    name,
    length,
    (out) => {
      const gap = name === 'heal' ? 0.082 : 0.103
      notes.forEach((f, i) => {
        const pan = 0.53 * ((2 * i) / (notes.length - 1) - 1)
        chime(out, i * gap, f, 0.27, 0.39, pan)
        note(out, i * gap, f * 0.5, 0.34, 0.41, { pan: -pan, attack: 0.09 })
      })
      air(out, 0, 0.82, 720, 3600, 0.28, 0, 0.36)
    },
    0.16,
  )
}
// Plucked strings and a short sympathetic octave for map discoveries.
render(
  'discovery',
  2.08,
  (out) => {
    const notes = [196, 293.66, 392, 493.88, 587.33]
    for (const [i, hz] of notes.entries()) {
      const at = [0, 0.062, 0.109, 0.274, 0.51][i]
      const pan = (i - 2) * 0.21
      air(out, at, 0.042, 900, 7400, 0.22, pan)
      for (let n = 1; n < 10; n++) {
        const weight = Math.sin(n * Math.PI * 0.23) / n
        note(out, at, hz * n * (1 + 0.00013 * n * n), weight, (i === 4 ? 0.65 : 0.41) / Math.sqrt(n), {
          pan,
          bend: 0.017,
          attack: 0.001,
        })
      }
    }
  },
  0.17,
)
for (const won of [true, false]) {
  render(
    won ? 'win' : 'loss',
    4.15,
    (out) => {
      // Related cadences, with a descending bell answer on defeat.
      const phrase = won ? [293.66, 369.99, 440, 587.33] : [293.66, 220, 196, 146.83]
      phrase.forEach((f, i) => {
        const at = [0, 0.29, 0.61, 1.08][i]
        chime(out, at, f, 0.32, i === 3 ? 0.85 : 0.43)
        for (const ratio of [0.5, 1, 1.5, 2])
          for (const s of [-1, 1]) {
            note(out, at, f * ratio * (1 + s * 0.003), 0.13 / ratio, i === 3 ? 0.79 : 0.34, {
              pan: s * 0.58,
              attack: 0.08,
            })
          }
      })
      note(out, 1.07, 73.42, 0.34, 0.51, { bend: 0.11 })
      air(out, 0, 1.74, 91, 930, 0.5, 0, 0.62)
    },
    0.14,
  )
}

// Crossfade through the loop point rather than fading to silence.
// Read the source in both channels with slightly different wind envelopes.
for (const [act, name] of ['vale', 'march', 'cinders'].entries()) {
  const stereo = original(name, 'highpass=f=48,lowpass=f=11200')
  const length = stereo.length / 2,
    overlap = seconds(1.15),
    span = length - overlap
  const out = new Float32Array(span * 2 * 3)
  let energy = 0
  for (const x of stereo) energy += x * x
  const gain = 0.078 / Math.sqrt(energy / stereo.length)
  for (let i = 0; i < out.length / 2; i++)
    for (let c = 0; c < 2; c++) {
      const u = i / (out.length / 2),
        p = i % span
      const a = (Math.min(1, p / overlap) * Math.PI) / 2
      const x = stereo[p * 2 + c] * Math.sin(a) + (p < overlap ? stereo[(p + span) * 2 + c] * Math.cos(a) : 0)
      out[2 * i + c] = x * gain * (0.83 + 0.18 * Math.cos(2 * turn * u + c) + 0.1 * Math.sin(turn * 5 * u))
    }
  if (act === 0) {
    // Distant stream and two brief replies across the valley.
    for (const at of [0, 7, 15, 23, 29]) air(out, at, 11, 460, 4700, 0.039, 0.37, 0.49)
    for (const [at, f, pan] of [
      [4.7, 1960, -0.52],
      [22, 1630, 0.51],
    ]) {
      for (let i = 0; i < 3; i++)
        note(out, at + i * 0.19, f + i * 129, 0.016, 0.061, { pan, bend: -0.26, attack: 0.02, drift: 0.041 })
    }
  } else if (act === 1) {
    for (const at of [1, 11, 21, 28]) {
      air(out, at, 9, 83, 660, 0.57, noise() * 0.72, 0.45)
      note(out, at, 183 + noise() * 27, 0.026, 1.71, {
        bend: 0.14,
        attack: 1.55,
        drift: 1.78,
        pan: noise() * 0.51,
      })
    }
  } else {
    for (let i = 0; i < 148; i++) {
      const at = (random() * out.length) / (2 * rate)
      air(out, at, 0.01 + 0.13 * random(), 720, 3800, 0.025 + 0.072 * random(), noise() * 0.79)
    }
    for (const at of [4, 17, 26]) air(out, at, 5, 49, 221, 0.79, -0.23, 0.29)
  }
  encode(name, out, 0.58, true)
}

// A light presence boost, de-mudding, close voice compression and a small
// stereo room. Normalize after the reflections and reserve headroom for cues.
for (let n = 1; n <= 18; n++) {
  const name = 'chapter-' + n
  const input = original(
    name,
    [
      'highpass=f=68',
      'equalizer=f=245:t=q:w=1:g=-2.2',
      'equalizer=f=3000:t=q:w=1:g=2.3',
      'equalizer=f=7500:t=q:w=1:g=-1',
      'acompressor=threshold=0.083:ratio=2.8:attack=11:release=148:makeup=1.6',
      'atempo=.975',
    ].join(','),
  )
  const out = new Float32Array(input.length + seconds(0.32) * 2)
  out.set(input)
  room(out, 0.037, 0.66)
  ffmpeg(
    [
      ...pcm,
      '-i',
      'pipe:',
      '-af',
      'loudnorm=I=-18.5:TP=-2.7:LRA=8,aresample=44100',
      '-map_metadata',
      '-1',
      '-c:a',
      'libmp3lame',
      '-b:a',
      '128k',
      resolve(dest, name + '.mp3'),
    ],
    Buffer.from(out.buffer),
  )
}
