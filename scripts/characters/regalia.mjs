import { sin, cos, PI, tau, mix, steps, gold, pale, bronze, silver, iron } from './geometry.mjs'
const sides = [-1, 1]
const clamp = (t) => Math.max(0, Math.min(1, t))
const tip = (t) => 0.015 + sin(PI * t) ** 0.73

// Two hinges per lock. The hairline belongs entirely to the skull.
export function lock(side) {
  return (x, y, z) => {
    const t = clamp(((z < 0 ? 937 : 907) - y) / 140) * 2
    return t < 1 ? ['head', 'lock' + side, t] : ['lock' + side, 'tip' + side, t - 1]
  }
}

function braid(a, s) {
  const bind = lock(s)
  const strand = (t, r, angle) => [
    87 + s * (50 + 13 * sin(PI * t) + 7 * t + cos(angle) * r),
    938 - t * 175,
    48 + 60 * t + sin(angle * 2) * r * 0.58 + 8 * t * t,
  ]
  a.use(bind, 'hair')
  for (let j = 0; j < 3; j++) {
    a.sweep(
      steps(62, (t) => strand(t, 5.3, 6 * PI * t + (j * tau) / 3)),
      (t) => 3.7 * tip(t) ** 0.32,
      [0xcb602d, 0x762110, 0xa73413][j],
      0.92,
      6,
      62,
    )
  }
  a.use(bind)
  for (const t of [0.22, 0.85, 0.89]) {
    a.wire(
      steps(14, (u) => {
        const [x, y, z] = strand(t, 0, 0)
        return [x + 8 * cos(u * tau), y + 2 * cos(u * tau), z + 7 * sin(u * tau)]
      }),
      1.55,
      pale,
    )
  }
  const [x, y, z] = strand(0.94, 0, 0)
  a.jewel(x, y, z + 3, 4, 0x40bfa5)
}
function leaves(a) {
  a.use('spine')
  for (const s of sides) {
    // Raised laurel relief around the ranger's clasp.
    for (let i = 0; i < 5; i++) {
      const h = i * 8
      a.sweep(
        [
          [87 + s * (5 + h), 752 + h * 0.63, 112 - h * 0.25],
          [87 + s * (7 + h), 764 + h * 0.75, 113 - h * 0.25],
          [87 + s * (14 + h), 777 + h * 0.71, 110 - h * 0.25],
        ],
        (t) => 4.8 * tip(t),
        i % 2 ? pale : gold,
        0.38,
        6,
        9,
      )
    }
    braid(a, s)
    a.use('spine')
  }
}
function solar(a) {
  // Fluted brow and a chased sunburst on the cuirass.
  for (const s of sides) {
    a.use('head')
    for (let i = 0; i < 4; i++) {
      a.sweep(
        [
          [s * (6 + i * 7), 930 + i, 103 - i * 5],
          [s * (10 + i * 8), 952 - i, 97 - i * 6],
          [s * (8 + i * 10), 968 - i, 87 - i * 6],
          [s * (6 + i * 9), 983 - i * 3, 67 - i * 6],
        ],
        (t) => (4.5 - i * 0.45) * tip(t),
        i % 2 ? bronze : gold,
        0.52,
        6,
        14,
      )
    }
    a.use('spine')
    for (let j = 0; j < 10; j++) {
      const rad = ((j + 0.5) * PI) / 10
      const ray = steps(6, (t) => {
        const d = mix(21, j % 2 ? 39 : 51, t)
        const x = s * d * sin(rad),
          y = 739 + d * cos(rad)
        return [x, y, 115 - 0.0025 * x * x - 0.21 * (y - 739)]
      })
      a.sweep(ray, (t) => 3.4 * tip(t), j % 2 ? bronze : pale, 0.43, 5, 7)
    }
  }
  for (const r of [26, 30])
    a.wire(
      steps(40, (t) => [r * sin(tau * t), 739 + r * cos(tau * t), 114 - 6 * cos(tau * t)]),
      1.25,
      gold,
    )
  // Each hinged cheek has a brass rosette.
  a.use('head')
  for (const s of sides) {
    for (const r of [11, 17])
      a.wire(
        steps(20, (t) => [s * 66, 905 + r * cos(tau * t), 22 + r * sin(tau * t)]),
        2,
        pale,
      )
    a.oval([s * 67, 905, 22], [4, 9, 9], bronze)
  }
}
function moon(a) {
  for (const s of sides) {
    a.use(lock(s), 'hair')
    for (let j = 0; j < 7; j++) {
      const q = j / 6
      const path = [
        [s * (23 + 10 * q), 901, 108 - 7 * q],
        [s * (37 + 8 * q), 876, 99 - 11 * q],
        [s * (37 + 11 * q), 844, 98 - 12 * q],
        [s * (43 + 14 * q), 822, 93 - 10 * q],
        [s * (37 + 12 * q), 790, 102 - 10 * q],
        [s * (42 + 17 * q), 762 + 10 * sin(j), 112 - 10 * q],
      ]
      a.sweep(
        path,
        (t) => (3.4 + 1.5 * cos(17 * t + j)) * tip(t) ** 0.52,
        [0x9486ac, 0xe9dcef, 0xa59cc7][j % 3],
        0.72,
        7,
        26,
      )
    }
    a.use(lock(s))
    for (let j = 0; j < 3; j++) a.bead([s * 44, 812 - 7 * j, 99 + j], 2.65, j === 1 ? gold : silver)
    a.jewel(s * 44, 789, 102, 4.6, 0xb184e7, 1.8)
    // An inset blue-black velvet gorget closes the neckline beneath the hood.
    a.use('spine', 'fabric')
    const bib = (u, v) => [
      s * u * (43 + 36 * v),
      813 - 81 * v + 18 * u * u,
      69 + 40 * v - 40 * u * u + 3 * cos(v * 19),
    ]
    a.grid(20, 18, bib, (u, v) => [0x382553, 0.75 + 0.23 * cos(19 * v)])
    a.use('spine')
    for (const v of [0.04, 0.15, 0.57])
      a.wire(
        steps(17, (t) => bib(t, v)),
        1.6,
        v < 0.1 ? gold : silver,
      )
    a.use('head')
    for (let j = 0; j < 5; j++) {
      const x = 9 + 9 * j
      const path = [
        [2 + s * x, 927 + j * 3, 118 - 3 * j],
        [2 + s * (x + 3), 943 + 3 * j, 105 - 4 * j],
        [2 + s * (x + 6), 946 + 5 * j, 91 - 5 * j],
      ]
      a.sweep(path, (t) => 2.3 * tip(t), silver, 0.66)
    }
  }
  a.use('spine')
  a.jewel(0, 796, 84, 5.4, 0xd398ff)
  // A tilted pair of orbits around the oracle's light.
  const hand = ['arm-1', 'elbow-1', 0.72]
  a.use(hand)
  for (const s of sides) {
    const orbit = (t) => [
      -250 + 47 * sin(t * tau),
      929 + 18 * cos(t * tau) + s * 22 * sin(t * tau),
      182 + 44 * cos(t * tau),
    ]
    a.wire(steps(36, orbit), 1.55, s === 1 ? gold : silver)
    for (const t of [0.12, 0.45, 0.72]) a.bead(orbit(t), 3.7, pale)
  }
}

// Brow ridges conform to each enemy's actual silhouette. Use short paths so
// gaps in a mask or a deep eye socket never bridge to the other side.
const brows = {
  bone: [39, 909, 21, 10, bronze],
  shade: [0, 927, 18, 6, silver],
  lich: [2, 854, 17, 8, bronze],
  wolf: [1, 784, 49, 13, 0x564738],
  troll: [30, 790, 45, 11, 0xd2c7af],
  demon: [0, 808, 21, 9, 0x9b4831],
  dragon: [0, 568, 28, 8, 0x845d43],
  golem: [0, 908, 32, 12, 0x53757b],
}
function visage(a, name) {
  const [cx, cy, dx, w, color] = brows[name]
  const fur = name === 'wolf' || name === 'troll'
  for (const s of sides) {
    a.use('head', fur ? 'hair' : 'metal')
    for (let j = 0; j < (fur ? 9 : 4); j++) {
      const path = steps(8, (t) => {
        const x = cx + s * (dx + w * (2.25 * t - 1 + j * 0.14))
        const y = cy + w * (0.47 + 1.1 * t + 0.28 * j + 0.3 * sin(PI * t))
        return [x, y, a.front(x, y) + w * (0.2 + 0.22 * sin(t * PI))]
      })
      if (path.every((p, i) => Number.isFinite(p[2]) && (!i || Math.abs(p[2] - path[i - 1][2]) < w * 2)))
        a.sweep(path, (t) => w * (fur ? 0.35 : 0.24) * tip(t), j % 2 && !fur ? iron : color, 0.65, 6, 10)
    }
    a.use('head', 'gem')
    const x = cx + s * dx
    a.oval([x, cy, a.front(x, cy) + w * 0.67], [w * 0.32, w * 0.22, w * 0.18], 0xffedb5)
  }
  if (name === 'golem' || name === 'lich' || name === 'demon') {
    a.use('spine')
    const [y, z, r] = name === 'golem' ? [680, 176, 49] : name === 'lich' ? [674, 89, 29] : [634, 123, 29]
    for (let i = 0; i < 12; i++) {
      const theta = (tau * i) / 12
      const p = [r * sin(theta), y + r * cos(theta), z]
      a.oval(p, [r * 0.055, r * 0.155, r * 0.084], i % 3 ? bronze : pale, -theta, 6, 4)
    }
  }
}
export function regalia(a, name) {
  if (name === 'ranger') leaves(a)
  else if (name === 'guard') solar(a)
  else if (name === 'seer') moon(a)
  else visage(a, name)
}
