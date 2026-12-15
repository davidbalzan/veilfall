import * as T from 'three'

// Times in seconds. Combat waits until the close-up has cleared the board.
const tumble = 0.88
const pickup = tumble + 0.36
const reveal = pickup + 0.62
const release = reveal + 2.2
const finish = release + 0.3
export function rollPhase(seconds) {
  const smooth = T.MathUtils.smoothstep
  const phase =
    seconds < tumble
      ? 'roll'
      : seconds < pickup
        ? 'glow'
        : seconds < reveal
          ? 'lift'
          : seconds < release
            ? 'result'
            : seconds < finish
              ? 'release'
              : 'attack'
  const lift = smooth(seconds, pickup, reveal)
  const out = smooth(seconds, release, finish)
  return {
    phase,
    t: Math.min(1, seconds / tumble),
    glow: smooth(seconds, tumble, pickup),
    lift,
    out,
    focus: lift * (1 - out),
    hold: Math.max(0, seconds - reveal),
  }
}

// Reserve a common horizontal band for the dice and their target captions.
// Coordinates are in CSS pixels, independent of the WebGL render resolution.
export function dieLayout(width, height, count, index) {
  const cols = Math.min(count, width / height > 1.55 ? 6 : width < 620 ? 2 : 4)
  const rows = Math.ceil(count / cols)
  const row = Math.floor(index / cols)
  const cells = Math.min(cols, count - row * cols)
  const space = Math.min((width * 0.91) / cols, height * 0.41)
  const rowHeight = (height * 0.55) / rows
  const radius = Math.min(space * 0.329, rowHeight * (rows > 1 ? 0.26 : 0.33))
  return {
    x: width * 0.5 + space * (index - row * cols + (1 - cells) * 0.5),
    y: height * 0.437 + rowHeight * (row - (rows - 1) * 0.5),
    radius,
    space,
  }
}

// A transparent, gold-etched dial behind the lifted die. One texture per board.
export function dialTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 768
  const c = canvas.getContext('2d')
  c.translate(384, 384)
  c.strokeStyle = '#ffdb8d'
  c.fillStyle = '#ffdf98'
  for (const [r, alpha, line] of [
    [255, 0.8, 2.4],
    [267, 0.38, 1.8],
    [319, 0.5, 1.4],
  ]) {
    c.globalAlpha = alpha
    c.lineWidth = line
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.stroke()
  }
  for (let i = 0; i < 120; i++) {
    c.rotate(Math.PI / 60)
    c.globalAlpha = i % 5 === 0 ? 0.95 : 0.54
    if (i % 15 === 0) {
      c.beginPath()
      for (const [x, y] of [
        [0, 260],
        [5, 304],
        [17, 319],
        [5, 332],
        [0, 363],
        [-5, 332],
        [-17, 319],
        [-5, 304],
      ])
        c.lineTo(x, y)
      c.fill()
    } else c.fillRect(-1, 279, 2, i % 5 === 0 ? 23 : 9)
  }
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}
