import { lock } from './regalia.mjs'
import {
  sin,
  cos,
  abs,
  PI,
  tau,
  mix,
  steps,
  gold,
  pale,
  bronze,
  iron,
  silver,
  obsidian,
} from './geometry.mjs'
export const heroes = { ranger, guard, seer }
const jade = 0x26f7ba,
  azure = 0x48cbff,
  lilac = 0xd6a2ff
const sides = [-1, 1]
const clothWeight = (x, y) => ['hem', 'mantle', Math.min(1, Math.max(0, (y - 280) / 330))]
const torso = (x, y) => ['hips', 'spine', Math.min(1, Math.max(0, (y - 470) / 175))]
const feather = (t) => 0.018 + sin(t * PI) ** 0.68 * (1.34 - 0.82 * t)
function mantle({ use, grid, wire, sweep }, cx, green) {
  use(clothWeight, 'fabric')
  const fabric = green ? 0x075258 : 0x83172b
  function field(u, v, lift = 0) {
    const a = u * 2 - 1,
      w = (green ? 88 : 128) + (green ? 120 : 89) * v ** 0.67
    const drape = (green ? 702 : 680) - 33 * abs(a) + 23 * cos(PI * a * 2.7)
    const fold = cos(31 * u + sin(v * 4 + u * 5)) + 0.37 * sin(61 * u) + 0.2 * cos(93 * u - 2 * v)
    return [
      cx + w * a + v * v * 18 * sin(5 * u + 0.4),
      827 - 34 * a * a - v * drape,
      -(green ? 92 : 98) - v * (green ? 107 : 99) + 34 * a * a - (6 + 11 * v) * fold - lift,
    ]
  }
  grid(88, 27, field, (u, v) => [
    fabric,
    (0.8 + 0.28 * cos(31 * u + sin(v * 4 + u * 5)) + 0.07 * sin(u * 61)) * (0.48 + 0.63 * v ** 0.3),
  ])
  use(clothWeight)
  for (const u of [0.012, 0.032, 0.968, 0.988])
    wire(
      steps(24, (v) => field(u, v, 1.3)),
      u === 0.012 || u === 0.988 ? 2.45 : 1,
      gold,
    )
  for (const v of [0.942, 0.982])
    wire(
      steps(80, (u) => field(u, v, 1.8)),
      v === 0.942 ? 1.2 : 2.4,
      gold,
    )
  for (let i = 0; i < 16; i++) {
    const u = (i + 0.5) / 16
    wire(
      steps(6, (t) => field(u + (t - 0.5) * 0.043, 0.965 - 0.013 * sin(PI * t), 2)),
      1.35,
      gold,
    )
  }
  // Heraldic boughs follow each pleat, including the back view on the road.
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const p = [
        [0.5, 0.57],
        [0.5 + s * (0.042 + 0.032 * i), 0.49 - i * 0.058],
        [0.5 + s * (0.15 + 0.029 * i), 0.46 - i * 0.073],
      ]
      const curve = steps(24, (t) =>
        field(0.5 + s * t * (0.15 + 0.029 * i), mix(0.57, 0.46 - i * 0.073, t) - 0.025 * sin(t * PI), 4),
      )
      sweep(curve, (t) => 5 * feather(t), gold, 0.65, 6, 24)
    }
    wire(
      steps(20, (t) => field(0.5 + s * 0.31 * sin(t * PI), 0.245 + 0.42 * t, 2)),
      1.5,
      bronze,
    )
  }
  wire(
    steps(16, (t) => field(0.5, 0.31 + t * 0.33, 3)),
    3,
    pale,
  )
}
function shoulders({ use, grid, sweep, wire, bead }, cx, knight) {
  for (const s of sides) {
    use(
      knight
        ? (x, y) => ['grip', 'spine', Math.min(1, Math.max(0, (y - 650) / 140))]
        : ['arm' + s, 'spine', 0.72],
    )
    const base = knight ? 129 : 103,
      top = knight ? 849 : 854,
      w = knight ? 75 : 55
    for (let i = 0; i < 3; i++) {
      const surface = (u, v) => {
        const a = 2 * PI * u,
          angle = (i === 0 ? 0.045 : 1.04) + v * (i === 0 ? 1.55 : 0.64)
        const flute = 1 + 0.044 * cos(10 * a) + 0.02 * cos(20 * a)
        const cap = Math.sin(angle) * flute
        return [
          cx + s * (base + sin(a) * (w - i * 4) * cap + 9 * i),
          top - 76 - 31 * i + 76 * cos(angle) - sin(a) * v * 13,
          (knight ? 3 : -9) + cos(a) * ((knight ? 104 : 80) - i * 8) * cap,
        ]
      }
      grid(
        48,
        i === 0 ? 14 : 6,
        surface,
        (u, v) => [
          v > 0.89 ? bronze : knight ? 0x324463 : 0x28616a,
          0.69 + 0.26 * cos(20 * PI * u) + 0.38 * v,
        ],
        true,
      )
      wire(
        steps(48, (t) => surface(t, 1)),
        i === 0 ? 4.7 : 3,
        gold,
      )
      if (i === 0) {
        for (let j = 0; j < 10; j++) {
          const a = j / 10
          sweep(
            steps(6, (t) => surface(a, t)),
            (t) => 0.5 + 2.7 * feather(t),
            pale,
            0.8,
            5,
            8,
          )
          bead(surface(a, 0.84), 3.7, gold)
        }
      }
    }
    for (let i = 0; i < 3; i++) {
      const tip = base + 61 + 10 * i
      const path = [
        [base - 22, top - 54, 50],
        [base + 14, top - 22 - i * 21, 54],
        [base + 55 + i * 5, top - 14 - i * 24, 23],
        [tip, top + 29 - i * 31, -13],
      ].map(([x, y, z]) => [cx + s * x, y, z])
      sweep(path, (t) => 9 * feather(t), gold, 0.67)
      sweep(
        path.map(([x, y, z]) => [x, y + 1, z + 4]),
        (t) => 5 * feather(t),
        pale,
        0.6,
        5,
      )
    }
  }
}
function chain({ use, wire, bead }, cx, y, w, z, drop, n) {
  use('spine')
  const pos = (t) => [cx + w * (2 * t - 1), y - drop * sin(PI * t), z + 20 * sin(PI * t)]
  wire(steps(16, pos), 1.25, gold)
  for (let i = 0; i <= n; i++) bead(pos(i / n), i % 3 ? 2.3 : 3, pale)
}
function ranger(a) {
  const { use, wire, sweep, grid, lit, jewel, bead, oval } = a
  lit(0x10ba92)
  mantle(a, 87, true)
  shoulders(a, 87, false)
  for (const s of sides) {
    const row = (p) => p.map(([x, y, z]) => [87 + x * s, y, z])
    use('spine', 'fabric')
    const collar = (u, v) => [
      87 + s * (u * 83),
      863 + 9 * u - 56 * v + 16 * u * u,
      61 - u * u * 64 + v * 22 + 5 * sin(12 * v + u * 2),
    ]
    grid(18, 15, collar, (u, v) => [0x075258, 0.76 + 0.24 * sin(12 * v + u * 2)])
    use('spine')
    for (const v of [0.07, 0.87])
      wire(
        steps(14, (u) => collar(u, v)),
        2.35,
        gold,
      )
    use(lock(s), 'hair')
    // Separate copper locks, darker at the roots and at the underside of each strand.
    for (let i = 0; i < 12; i++) {
      const k = i / 11
      const path = row([
        [2 + i * 0.45, 976 + 14 * k, 80 - 36 * k],
        [30 + 10 * k, 979 + 14 * k, 76 - 47 * k],
        [44 + 13 * k, 955 + 9 * k, 60 - 52 * k],
        [48 + 12 * k, 920, 44 - 51 * k],
        [52 + 24 * k, 862, 38 - 90 * k],
        [43 + 42 * k, 823, 81 - 160 * k],
        [50 + 53 * k, 766 + 32 * sin(k * 7), 104 - 233 * k],
      ])
      sweep(
        path,
        (t) => (5 + 6 * sin(PI * t)) * (1 - t ** 9) + 0.15,
        (u, v) => [i % 3 ? 0x9f3823 : 0xcf5826, 0.75 + 0.27 * sin(u * 31) + 0.17 * cos(v * 19 + i)],
        0.8,
        10,
        23,
      )
    }
    for (let i = 0; i < 10; i++) {
      const path = row([
        [3 + 3 * i, 989, -10],
        [2 + 6 * i, 950, -57],
        [4 + 8 * i, 865, -82],
        [-7 + 8 * i, 814, -106],
        [-13 + 9 * i, 738, -129],
        [-12 + 9 * i, 662 + i * 11 + 23 * sin(12 * i), -143],
      ])
      sweep(
        path,
        (t) => 15 * feather(t),
        (u, v) => [i % 3 ? 0x92221a : 0xc34622, 0.78 + 0.25 * cos(u * 25)],
        0.58,
        8,
        17,
      )
    }
    for (let i = 0; i < 5; i++) {
      const k = i / 5
      const path = row([
        [8 + 7 * k, 967, 79],
        [31 + 6 * k, 976, 66],
        [39 + 5 * k, 951, 67],
        [39 + k * 7, 922, 59],
        [42 + 6 * k, 879, 54],
        [47 + 10 * k, 835, 79],
        [45 + 13 * k, 794, 92],
        [55 + k * 9, 750 + 23 * k, 103],
      ])
      sweep(
        path,
        (t) => 6 * (0.74 + 0.26 * sin(t * 13)) * (1 - t ** 7) + 0.05,
        (u, v) => [i % 2 ? 0xc9471c : 0x8b281e, 0.77 + 0.28 * cos(u * 18)],
        0.72,
        7,
        30,
      )
    }
    for (let i = 0; i < 4; i++) {
      sweep(
        row([
          [0, 974, 81],
          [15, 992 + i * 2, 69 - 9 * i],
          [27, 998, 34 - i * 12],
          [29, 990, -22],
          [33, 937, -55],
        ]),
        (t) => 7 * feather(t),
        i % 2 ? 0xa63619 : 0x902613,
        0.7,
        7,
        18,
      )
    }
    use('head')
    for (let i = 0; i < 3; i++) {
      const p = row([
        [0, 947, 89],
        [17, 958 + i * 3, 84],
        [39, 963 + i * 5, 78 - i * 4],
        [67 + i * 4, 970 + i * 12, 32],
        [86 + i * 4, 1001 + i * 14, -2],
      ])
      sweep(p, (t) => 0.5 + 4.4 * feather(t), i === 2 ? pale : gold, 0.8, 7)
    }
    wire(
      row([
        [0, 976, 84],
        [28, 967, 79],
        [57, 949, 53],
        [60, 934, 23],
      ]),
      1.7,
      gold,
    )
    wire(
      row([
        [54, 914, 18],
        [62, 902, 26],
        [63, 881, 40],
      ]),
      1.1,
      pale,
    )
    jewel(87 + s * 63, 881, 40, 4.2, jade)
    use('spine')
    for (let i = 0; i < 4; i++) {
      const y = 715 - i * 26
      const p = row([
        [0, y - 18, 112],
        [21, y, 108 - i],
        [55, y + 13, 94],
        [82, y + 36, 63],
      ])
      sweep(p, (t) => 5.9 * feather(t), i % 2 ? pale : gold, 0.53)
    }
    wire(
      row([
        [0, 595, 111],
        [47, 626, 97],
        [74, 670, 73],
        [82, 724, 60],
      ]),
      2.6,
      gold,
    )
    wire(
      row([
        [0, 780, 98],
        [27, 791, 96],
        [53, 824, 71],
        [81, 826, 53],
      ]),
      3.5,
      gold,
    )
    jewel(87 + s * 75, 811, 64, 10, jade)
    use(torso)
    grid(14, 4, (u, v) => [87 + s * 95 * u, 597 - 28 * v + 10 * u, 108 - 44 * u * u - 2 * v], 0x3e201b)
    wire(
      row([
        [0, 570, 108],
        [51, 575, 99],
        [89, 580, 73],
        [94, 578, 60],
      ]),
      4,
      bronze,
    )
    const panel = (u, v) => [
      87 + s * (39 + u * 83 + v * 5),
      579 - v * (127 + 25 * u) - u * 17,
      93 + 17 * sin(PI * u) - 20 * u - 7 * v,
    ]
    grid(10, 9, panel, (u, v) => [0x20515a, 0.68 + 0.28 * cos(u * 18) + v * 0.52])
    for (const v of [0.08, 0.87, 0.98])
      wire(
        steps(10, (t) => panel(t, v)),
        2.6,
        gold,
      )
    wire(
      steps(12, (t) => panel(0.03, t)),
      2,
      gold,
    )
    use('kneehind' + s)
    const boot = (u, v) => [
      87 + s * (84 + sin(u * tau) * 39),
      277 - v * 50 + 11 * sin(u * tau),
      -14 + cos(u * tau) * 46,
    ]
    grid(22, 4, boot, 0x243b3d, true)
    for (const v of [0, 0.83, 1])
      wire(
        steps(22, (t) => boot(t, v)),
        2.1,
        gold,
      )
  }
  use('head')
  jewel(87, 959, 87, 6.6, jade)
  use('spine')
  chain(a, 87, 818, 72, 80, 40, 18)
  jewel(87, 770, 105, 14, jade)
  use(torso)
  jewel(87, 571, 108, 14, jade, 1)
}
function guard(a) {
  const { use, wire, sweep, grid, oval, bead, jewel, lit } = a
  lit(0xed670c)
  mantle(a, 0, false)
  shoulders(a, 0, true)
  use('head')
  // Arched visor with a recessed slit, a central ridge and stepped brass cheeks.
  const helm = (u, v) => {
    const a = (u - 0.5) * 3.95
    return [
      sin(a) * (63 - 11 * v),
      925 - v * (91 - 20 * abs(sin(a))) + 9 * abs(sin(a)),
      20 + cos(a) * (85 - 11 * v) + 8 * (1 - abs(sin(a))) ** 12,
    ]
  }
  grid(48, 12, helm, (u, v) => [v > 0.16 && v < 0.35 ? 0x080d14 : 0x384459, 0.74 + 0.21 * cos(u * 34)])
  for (const v of [0.005, 0.15, 0.36, 0.95])
    wire(
      steps(34, (u) => helm(u, v)),
      v === 0.005 ? 4.7 : 2.5,
      v === 0.36 ? bronze : gold,
    )
  for (const s of sides) {
    const row = (p) => p.map(([x, y, z]) => [x * s, y, z])
    for (let i = 0; i < 5; i++) {
      const u = 0.5 + s * (0.043 + 0.045 * i)
      wire(
        steps(6, (t) => helm(u, 0.47 + t * 0.34)),
        2.15,
        obsidian,
      )
      bead(helm(u, 0.865), 1.75, pale)
    }
    use('head', 'gem')
    sweep(
      row([
        [6, 901, 111],
        [23, 903, 101],
        [42, 908, 85],
        [52, 912, 67],
      ]),
      (t) => 3.1 * feather(t),
      0xffb145,
    )
    use('head')
    for (let i = 0; i < 5; i++) {
      const path = row([
        [53, 895, 29],
        [59 + i * 3, 919 - i * 6, 7],
        [66 + 5 * i, 972 - 15 * i, -15 - i * 5],
        [73 + 6 * i, 1030 - 18 * i, -55 - i * 7],
      ])
      sweep(path, (t) => 10 * feather(t), i % 2 ? bronze : gold, 0.61)
      sweep(
        path.map(([x, y, z]) => [x + 4 * s, y, z + 1]),
        (t) => 3.1 * feather(t),
        pale,
        0.8,
        5,
      )
    }
    oval([s * 57, 905, 22], [10, 23, 19], gold)
    use('spine')
    for (let j = 0; j < 3; j++) {
      const path = row([
        [0, 685 - j * 11, 116],
        [31, 707 - j * 11, 111],
        [64, 726 - j * 11, 97],
        [98, 770 - j * 13, 67],
      ])
      sweep(path, (t) => 6 * feather(t), j === 1 ? bronze : gold, 0.56)
    }
  }
  use('head')
  wire(
    [
      [0, 838, 96],
      [0, 900, 106],
      [0, 942, 100],
      [0, 987, 66],
      [0, 1003, 23],
      [0, 976, -34],
    ],
    5,
    gold,
  )
  jewel(0, 936, 103, 9, 0xff963a)
  use('spine')
  const cuirass = (u, v) => {
    const a = (u - 0.5) * 2.65
    return [
      sin(a) * (104 + 15 * sin(v * PI)),
      796 - 142 * v + 13 * abs(sin(a)),
      23 + cos(a) * (56 + 39 * v + 12 * sin(v * PI)),
    ]
  }
  grid(36, 18, cuirass, (u, v) => [0x33405b, 0.8 + 0.17 * sin(43 * u) + 0.18 * v])
  for (const v of [0.025, 0.12])
    wire(
      steps(32, (t) => cuirass(t, v)),
      v === 0.025 ? 5 : 2,
      gold,
    )
  chain(a, 0, 792, 85, 85, 41, 20)
  jewel(0, 739, 112, 17, 0xf79128)
  // Gilded gauntlet cuffs and split surcoat.
  use('grip')
  for (const s of sides) {
    for (const x of [68, 91]) {
      const band = (u, v) => [
        s * (x + 14 * v + 6 * sin(PI * u * 2)),
        632 + 32 * sin(tau * u),
        136 - 0.49 * (x - 70) + 38 * cos(tau * u),
      ]
      grid(24, 3, band, iron, true)
      for (const v of [0, 1])
        wire(
          steps(24, (t) => band(t, v)),
          2.5,
          gold,
        )
    }
  }
  // The pommel and gloves move together, including during a charge.
  sweep(
    [
      [0, 655, 156],
      [0, 602, 175],
      [0, 555, 201],
      [0, 536, 204],
    ],
    12,
    bronze,
  )
  oval([0, 665, 157], [18, 23, 18], gold)
  jewel(0, 554, 211, 12, 0xff870f, 1)
  use('hips')
  for (const s of sides) {
    const panel = (u, v) => [
      s * (13 + u * (74 + 34 * v) + v * 14),
      572 - v * (374 - 75 * u),
      111 - 41 * u * u + 6 * sin(u * 14 + v * 2) + 7 * v,
    ]
    use('hips', 'fabric')
    grid(24, 18, panel, (u, v) => [0x192f54, 0.76 + 0.34 * sin(u * 14 + v * 2)])
    use('hips')
    for (const u of [0.04, 0.13, 0.96])
      wire(
        steps(12, (t) => panel(u, t)),
        2.5,
        gold,
      )
    for (const v of [0.89, 0.98])
      wire(
        steps(18, (t) => panel(t, v)),
        2.5,
        gold,
      )
    for (let i = 0; i < 3; i++) {
      const rim = (u, v) => [
        s * (68 + 74 * u + 15 * v),
        577 - i * 36 - 47 * v + 23 * u,
        102 - 50 * u * u + 10 * v,
      ]
      grid(12, 5, rim, 0x354158)
      wire(
        steps(12, (u) => rim(u, 1)),
        3,
        gold,
      )
      bead(rim(0.76, 0.71), 4, pale)
    }
  }
}
function seer(a) {
  const { use, wire, sweep, grid, oval, bead, jewel, lit } = a
  lit(0x9a6cff)
  use('head')
  for (const s of sides) {
    use((x, y) => ['spine', 'head', Math.min(1, Math.max(0, (y - 750) / 70))])
    const row = (p) => p.map(([x, y, z]) => [2 + s * x, y, z])
    // A layered silver crescent follows the hood all the way to its shoulder seam.
    for (let i = 0; i < 3; i++) {
      const trim = row([
        [0, 909 + 7 * i, 121 - 2 * i],
        [22, 904 + 8 * i, 119 - i * 3],
        [40, 889 + 9 * i, 108 - i * 4],
        [57 + i * 6, 853, 87 - 8 * i],
        [73 + i * 9, 813, 71 - i * 12],
        [110, 783 + i * 6, 48 - 6 * i],
      ])
      sweep(trim, i === 0 ? 2.45 : 1.55, i === 1 ? gold : silver)
    }
    sweep(
      row([
        [0, 924, 118],
        [26, 934, 106],
        [51, 956, 72],
        [68, 990, 48],
      ]),
      (t) => 7.7 * feather(t),
      gold,
      0.66,
    )
    for (let i = 0; i < 4; i++) {
      const x = 8 + i * 7
      const y = 924 + i * 2.7
      const z = 116 - i * 3.1
      sweep(
        row([
          [x, y, z],
          [x + 4, y + 3, z - 6],
          [x + 8, y - 7, z - 11],
        ]),
        1.6,
        gold,
      )
      bead([2 + s * x, y, z], 3.7, pale)
    }
    use('spine')
    const stole = (u, v) => [s * (u * 131 + 3), 745 + 49 * sin(u * 2.15) - v * 45, 101 - 75 * u * u + 18 * v]
    use('spine', 'fabric')
    grid(24, 8, stole, (u, v) => [0x291e46, 0.83 + 0.27 * cos(u * 34)])
    use('spine')
    for (const v of [0, 0.24, 0.89, 1])
      wire(
        steps(20, (u) => stole(u, v)),
        v === 0.24 ? 3 : 2,
        v === 0.24 ? gold : silver,
      )
    for (let j = 0; j < 7; j++) {
      const p = stole(0.49 + j * 0.074, 0.4),
        q = [p[0], p[1] - 38 + j * 2, p[2] + 16]
      wire([p, q], 1.2, pale)
      bead(q, 3.8, gold)
    }
    use(torso, 'fabric')
    grid(16, 6, (u, v) => [s * 86 * u, 670 - 86 * v - 14 * cos(u * PI), 121 - 55 * u * u - 2 * v], 0x473262)
    use(torso)
    for (let i = 0; i < 4; i++) {
      const p = row([
        [0, 578 + 13 * i, 126],
        [32, 594 + 14 * i, 120],
        [61, 604 + 17 * i, 102],
        [82, 616 + i * 20, 77],
      ])
      sweep(p, (t) => 3 * feather(t), i % 2 ? gold : silver)
    }
    const dress = (u, v) => {
      const x = 13 + u * (92 + 121 * v) + 15 * v
      const z = 131 + v * 31 + 8 * cos(21 * u + v) - (x * x) / (218 + 385 * v)
      return [s * x, 552 - v * (493 - 42 * u + 14 * cos(4 * PI * u)), z]
    }
    const skirt = (x, y) => ['hem', 'hips', Math.max(0, Math.min(1, (y - 50) / 430))]
    use(skirt, 'fabric')
    grid(46, 27, dress, (u, v) => [u < 0.32 ? 0x533276 : 0x292153, 0.98 + 0.4 * cos(21 * u + v)])
    use(skirt)
    for (const u of [0.025, 0.073, 0.316, 0.94])
      wire(
        steps(24, (t) => dress(u, t)),
        u === 0.025 ? 3 : 1.45,
        gold,
      )
    for (const v of [0.82, 0.93, 0.97])
      wire(
        steps(46, (t) => dress(t, v)),
        v === 0.93 ? 2.5 : 1.7,
        gold,
      )
    for (let i = 0; i < 6; i++)
      wire(
        steps(12, (t) => dress(0.075 + i * 0.15 + t * 0.141, 0.88 - 0.043 * cos(2 * t * PI))),
        1.45,
        pale,
      )
    for (let i = 0; i < 4; i++) {
      const u = 0.18,
        v = 0.16 + i * 0.18
      wire(
        steps(16, (t) => dress(u + 0.083 * sin(tau * t), v + 0.061 * cos(tau * t))),
        1.4,
        gold,
      )
      bead(dress(u, v), 4, silver)
    }
  }
  use('head')
  jewel(2, 917, 121, 7, lilac)
  use('spine')
  chain(a, 0, 756, 68, 92, 55, 22)
  jewel(0, 704, 121, 12, lilac)
  use(torso)
  jewel(0, 566, 124, 13, lilac)
  // The floating crystal is attached to the same blended wrist as its setting.
  const wand = ['arm-1', 'elbow-1', 0.72]
  use(wand, 'gem')
  oval([-250, 928, 182], [30, 68, 31], lilac, 0.14, 6, 3)
  use(wand)
  for (const s of sides) {
    const path = [
      [-246, 825, 178],
      [-246 + 47 * s, 902, 170],
      [-249 + s * 52, 952, 167],
      [-251 + s * 30, 996, 165],
    ]
    sweep(path, (t) => 7.7 * feather(t), gold)
  }
  for (let i = 0; i < 3; i++) {
    const y = 826 - 19 * i
    wire(
      steps(20, (t) => [-244 + i * 2 + 16 * cos(tau * t), y, 178 + 17 * sin(tau * t)]),
      3,
      gold,
    )
  }
}
