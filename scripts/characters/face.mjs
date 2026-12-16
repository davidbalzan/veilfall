import { sin, cos, abs, PI, mix, steps } from './geometry.mjs'
import { Color } from 'three'
const cubic = (t, a, b, c, d) =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))

// Section curves from chin to hairline. Sculpt the bridge, orbital hollows,
// cheeks, philtrum and vermilion border in the same space as the eyelids.
const sections = [
  [-73, 22, -34],
  [-62, 27, -12],
  [-58, 30, 2],
  [-55, 30, 8],
  [-46, 31, 10],
  [-33, 34, 8],
  [-17, 39, 6],
  [0, 41, 4],
  [12, 42, 6],
  [24, 43, 5],
  [36, 41, 1],
  [44, 34, -8],
]
const gaussian = (x, y, w, h) => Math.exp(-((x / w) ** 2 + (y / h) ** 2))
function blend(a, b, t) {
  return new Color(a).lerp(new Color(b), Math.min(1, t)).getHex()
}
// Preserve vertex order between the neutral sculpt and each blend shape.
export function face(
  { use, grid, sweep, bead },
  seer,
  { blink = 0, lookLeft = 0, lookRight = 0, focus = 0, soften = 0 } = {},
) {
  const scale = seer ? 0.895 : 1,
    cx = seer ? 2 : 86,
    cy = seer ? 882 : 932,
    cz = seer ? 107 : 79
  const X = (x) => cx + x * scale,
    Y = (y) => cy + y * scale
  function section(y, i) {
    const k = sections.findIndex((r) => r[0] >= y)
    if (k <= 0) return sections[k === 0 ? 0 : sections.length - 1][i]
    const a = sections[k - 1],
      b = sections[k],
      t = (y - a[0]) / (b[0] - a[0])
    return cubic(t, (sections[k - 2] || a)[i], a[i], b[i], (sections[k + 1] || b)[i])
  }
  function depth(x, y) {
    const u = abs(x),
      G = (cx, cy, w, h) => gaussian(u - cx, y - cy, w, h)
    return (
      cz +
      scale *
        (section(y, 2) -
          0.018 * x * x -
          5 * (u / section(y, 1)) ** 6 +
          4 * G(22, -12, 13, 9) -
          3 * G(18, 0, 10, 6) +
          2.4 * G(14, 9, 13, 4) +
          7 * G(0, -8, 5.4, 16) +
          9 * G(0, -16, 5.5, 4) +
          3.6 * G(6, -18, 3.8, 2.7) +
          2.6 * G(3, -27, 8, 2.6) +
          2.9 * G(0, -33, 10, 3) -
          1.4 * G(0, -39, 8, 3) -
          0.7 * G(0, -23, 1.8, 4))
    )
  }
  function point(x, y, d = 0) {
    // Lift the cheek and lip corners together. Focus tightens the mouth.
    const corners = gaussian(abs(x) - 14, y + 29, 9, 7)
    const cheek = gaussian(abs(x) - 23, y + 14, 11, 9)
    const lip = gaussian(x, y + 30, 14, 5)
    return [
      X(x + soften * corners * x * 0.06),
      Y(y + soften * (3 * corners + 1.6 * cheek) - focus * (0.8 * corners + 0.18 * (y + 30) * lip)),
      depth(x, y) + d + 0.84 * soften * cheek,
    ]
  }
  const skin = seer ? 0xd4a28d : 0xedb699
  use('head', 'face')
  grid(
    66,
    91,
    (u, v) => {
      const y = mix(-73, 44, v),
        x = (2 * u - 1) * section(y, 1)
      // Roll the chin back under the jaw and into the neck.
      const underside = Math.min(1, Math.max(0, (-y - 31) / 26))
      const [a, b, c] = point(x, y)
      return [a, b + scale * underside * (x * x * 0.018 + Math.max(0, -y - 59) * 1.48), c]
    },
    (u, v) => {
      const y = mix(-73, 44, v),
        x = abs((2 * u - 1) * section(y, 1)),
        G = (a, b, w, h) => gaussian(x - a, y - b, w, h)
      let col = blend(skin, 0xaa5648, 0.57 * G(27, -15, 14, 8) + 0.22 * G(0, -16, 8, 7))
      col = blend(col, seer ? 0x412244 : 0x71393c, 0.87 * G(19, 3, 14, 6) + 0.28 * G(21, -4, 12, 4))
      col = blend(col, 0x762832, 0.45 * G(14, -30, 4, 3) + 0.33 * G(6, -19, 4, 2))
      const shade =
        1 - 0.28 * (2 * u - 1) ** 4 - 0.45 * G(0, -64, 34, 11) - (seer ? 0.45 : 0.06) * G(0, 22, 55, 18)
      return [col, shade + 0.013 * sin(371 * u + v * 573)]
    },
  )
  const line = (coords, w, c, d = 0.52) =>
    sweep(
      coords.map(([x, y]) => point(x, y, d)),
      (t) => w * (0.04 + sin(PI * t) ** 0.68),
      c,
      0.65,
      6,
      coords.length * 3,
    )
  for (const s of [-1, 1]) {
    // The upper lid closes most of the opening. The lower lid rises slightly
    // and both meet in an arc just below the pupil.
    const edge = (t, upper) => {
      const curve = sin(t * PI) ** 0.87
      const open = upper ? 4.1 - 1.6 * focus : -2.95 + 0.65 * focus + 0.35 * soften
      return [s * (8 + 22 * t), -1.6 + 3 * t + mix(open, -1.7, blink) * curve]
    }
    const arch = (x) => Math.max(0, 1 - ((abs(x) - 19) / 11) ** 2)
    const eyePoint = (x, y, d = 0) => point(x, y, 0.65 + arch(x) * (2.68 - 0.038 * y * y) + d)
    grid(
      32,
      10,
      (u, v) => {
        const [x, y] = edge(u, true)
        return eyePoint(x, mix(edge(u, false)[1], y, v), -blink * 0.72)
      },
      (u, v) => [0xf5dfca, 0.33 + 0.5 * sin(u * PI) * (1 - 0.32 * v)],
    )
    // Model the iris in concentric rings, with a dark limbus, pupil and
    // radial streaks. Glints move with the eye, behind the closing lids.
    const eyeX = s * 18.6 + (lookRight - lookLeft) * 2.7
    const iris = (dx, dy, z) => eyePoint(eyeX + dx, 0.41 + dy, z - 1.08 * blink)
    grid(
      36,
      12,
      (u, v) => iris(4.07 * v * sin(u * 2 * PI), 4.07 * v * cos(u * 2 * PI), 0.45 - 0.28 * v * v),
      (u, v) => {
        const pigment = seer ? 0x829ce4 : 0x45ab91
        return [
          v > 0.89 || v < 0.48 ? 0x101524 : pigment,
          (0.84 + 0.22 * sin(91 * u) + 0.18 * cos(127 * u)) * (1 - 0.46 * cos(2 * PI * u)),
        ]
      },
      true,
    )
    bead(iris(-1.28, 1.14, 0.77 - 1.6 * blink), 0.73, 0xfffcf4)
    bead(iris(1.81, -1.64, 0.72 - 0.64 * blink), 0.35, 0xf5e4d7)
    for (const upper of [true, false]) {
      grid(
        32,
        8,
        (u, v) => {
          const [x, y] = edge(u, upper)
          const h = mix(y, (upper ? 8 : -6.6) + u, v)
          return point(
            x,
            h,
            mix(-0.18 + 4.76 * arch(x) ** 0.56, -0.45, v) + (0.38 + blink * 1.35) * sin(PI * v),
          )
        },
        (u, v) => [blend(upper ? (seer ? 0x593153 : 0x8c4f43) : 0xb46354, skin, v), 0.75 + 0.18 * v],
      )
      // A tapered lash follows the margin through the entire blink.
      const contour = steps(24, (u) => {
        const [x, y] = edge(u, upper)
        return point(x, y, 0.24 + 4.72 * arch(x) ** 0.56)
      })
      if (upper) contour.push(point(s * 34, 5.2 - 3 * blink, 1.2))
      sweep(
        contour,
        (t) => 0.055 + (upper ? 1.08 : 0.4) * sin(PI * t) ** 0.65,
        upper ? 0x2a181a : 0x713a35,
        0.62,
        6,
        36,
      )
    }
    line(
      [
        [s * 10, 3 - blink],
        [s * 18, 6 - 2 * blink],
        [s * 26, 6 - 2 * blink],
        [s * 30, 4 - blink],
      ],
      0.45,
      0x70342e,
      1.15,
    )
    const brow = (seer ? 1.65 : 0) + soften * 2.3 - focus * 2.5
    line(
      [
        [s * 7, 8 + brow],
        [s * 16, 10.2 + 0.65 * brow],
        [s * 25, 13.2 + 0.5 * soften],
        [s * 34, 10.7],
      ],
      seer ? 1.48 : 1.86,
      seer ? 0x291e28 : 0x5d291d,
      1.35,
    )
    line(
      [
        [s * 2.7, -19.2],
        [s * 5.2, -18.4],
        [s * 7.4, -19],
      ],
      0.85,
      0x6b3934,
    )
    if (!seer)
      for (let i = 0; i < 17; i++)
        bead(point(s * (11 + ((i * 37) % 19)), -10 - ((i * 19.7) % 7), 0.22), 0.28 + 0.17 * cos(i), 0xb57857)
  }
  for (const s of [-1, 1]) {
    grid(
      34,
      5,
      (u, v) => {
        const x = (2 * u - 1) * 15,
          y = -29.6 - 0.42 * cos((PI * x) / 7)
        return point(
          x,
          y + s * v * sin(PI * u) ** 0.8 * (s > 0 ? 3.5 - 1.6 * gaussian(x, 0, 2.5, 1) : 4.4),
          0.67,
        )
      },
      (u, v) => [s > 0 ? (seer ? 0x823955 : 0xa44f4f) : seer ? 0xb65f74 : 0xc87061, 0.56 + 0.52 * v],
    )
  }
  line(
    [
      [-16, -30],
      [-8, -29],
      [0, -30],
      [8, -29],
      [16, -30],
    ],
    0.84,
    0x672c2c,
    1.5,
  )
}
