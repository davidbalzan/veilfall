import { sin, cos, abs, PI, tau, steps, gold, pale, bronze, iron, silver, obsidian } from './geometry.mjs'
const cold = 0x5bddff,
  ember = 0xff4c0c,
  amber = 0xffac2a,
  violet = 0xc485ff
const sides = [-1, 1]
const taper = (t) => 0.018 + (1 - t) ** 0.76
const crest = (t) => 0.02 + sin(t * PI) ** 0.63
function eyes(a, cx, cy, dx, w, color) {
  a.lit(color)
  for (const s of sides) {
    const x = cx + s * dx,
      z = a.front(x, cy)
    a.use('head', 'fabric')
    a.oval([x, cy, z], [w * 1.35, w * 0.68, w * 0.59], 0x140e18, s * 0.21)
    a.use('head', 'gem')
    a.oval([x, cy, z + w * 0.33], [w, w * 0.39, w * 0.45], color, s * 0.22)
  }
}
function spire(a, path, width, c, grooved = false) {
  a.sweep(
    path,
    (t) => width * taper(t) * (grooved ? 1 + 0.068 * cos(32 * PI * t) : 1),
    (u, v) => [c, 0.56 + v * 0.85 + 0.18 * cos(tau * 5 * u)],
    0.83,
    10,
    grooved ? 33 : 10,
  )
}
// Blade-shaped plumes break up the silhouette in the top-down camera.
function collar(a, cx, y, z, span, metal, cloth) {
  for (const s of sides) {
    a.use('spine')
    for (let i = 0; i < 5; i++) {
      const k = i / 4
      const path = [
        [cx + s * span * 0.54, y - 36, z],
        [cx + s * span * 0.88, y - 17 - 48 * k, z * 0.81],
        [cx + s * span * (1.16 + 0.14 * k), y + 18 - 76 * k, z * 0.31],
        [cx + s * span * (1.2 + 0.22 * k), y + 80 - 124 * k, z * 0.12 - 32],
      ]
      a.sweep(path, (t) => 18 * crest(t), i % 2 ? metal : cloth, 0.58)
      a.sweep(
        path.map(([x, y, z]) => [x, y + 5, z + 5]),
        (t) => 3 * crest(t),
        metal,
        0.81,
      )
    }
    for (const drop of [0, 19]) {
      const p = steps(14, (t) => {
        const x = cx + s * t * span * 0.72,
          h = y - 87 - drop + 54 * t * t
        return [x, h, a.front(x, h) + 3]
      })
      a.wire(p, drop ? 1.9 : 3, metal)
    }
    a.jewel(cx + s * span * 0.65, y - 40, z, 10, metal, 1)
  }
}
function bone(a) {
  eyes(a, 39, 909, 21, 10, cold)
  collar(a, 39, 839, 56, 123, bronze, iron)
  a.use('head')
  for (const s of sides) {
    spire(
      a,
      [
        [39 + s * 46, 913, 22],
        [39 + s * 67, 961, 1],
        [39 + s * 66, 1007, -41],
        [39 + s * 49, 1040, -58],
      ],
      17,
      0x89724e,
      true,
    )
    a.wire(
      [
        [39 + s * 47, 924, 24],
        [39 + s * 28, 918, 53],
        [39, 911, 66],
      ],
      3.8,
      bronze,
    )
    for (let j = 0; j < 4; j++)
      a.wire(
        [
          [39 + s * (6 + j * 7), 899, 66 - 4 * j],
          [39 + s * (6 + j * 6), 869, 63 - 4 * j],
        ],
        1.8,
        bronze,
      )
  }
  a.use('spine')
  a.jewel(39, 724, 92, 16, cold)
  for (const s of sides)
    for (let i = 0; i < 4; i++) {
      const h = 690 - 24 * i
      const p = steps(12, (t) => {
        const x = 39 + s * (8 + t * 77),
          y = h + t * 34
        return [x, y, a.front(x, y) + 2]
      })
      a.sweep(p, (t) => 4 * crest(t), 0xb3a38a, 0.6, 6, 12)
    }
}
function shade(a) {
  eyes(a, 0, 927, 18, 6, violet)
  collar(a, 0, 835, 62, 107, 0x9489b5, 0x30253f)
  a.use('head')
  for (const s of sides) {
    for (let i = 0; i < 4; i++) {
      const p = [
        [0, 944 + i * 3, 76],
        [s * 29, 949 + i * 4, 63],
        [s * 49, 964 + i * 4, 36 - i * 11],
        [s * (71 + i * 7), 1008 - i * 8, -29 - i * 8],
      ]
      a.sweep(p, (t) => 5 * crest(t), i % 2 ? iron : silver, 0.74)
    }
    a.use('head', 'fabric')
    for (let i = 0; i < 9; i++) {
      const x = 42 + i * 2
      a.sweep(
        [
          [s * (5 + 3 * i), 985, 30],
          [s * x, 942, 29 - i * 6],
          [s * (x + 6), 880, 17 - i * 7],
          [s * (x + 10), 797, 73 - i * 22],
          [s * (x + 4), 732 + sin(i) * 33, 90 - i * 25],
        ],
        (t) => 9 * crest(t),
        i % 2 ? 0xa9aac6 : 0xe9e3ea,
        0.6,
      )
    }
    a.use('head')
  }
  a.jewel(0, 948, 76, 6, violet)
  a.use('spine')
  a.jewel(0, 735, 90, 13, violet)
}
function wolf(a) {
  eyes(a, 1, 784, 49, 13, amber)
  a.use('head', 'fabric')
  for (const s of sides) {
    for (let row = 0; row < 5; row++)
      for (let i = 0; i < 18; i++) {
        const u = i / 17,
          r = sin(i * 23 + row * 8),
          x = 75 + 61 * u + row * 12 + r * 11,
          y = 901 - 174 * u - 21 * row + 22 * r,
          z = a.front(s * x, y)
        if (!Number.isFinite(z)) continue
        const path = [
          [s * x, y, z - 15],
          [s * (x + 23), y - 13, z + 6],
          [s * (x + 35 + 8 * r), y - 39, z - 4],
          [s * (x + 49 + 27 * r), y - 59 + 32 * r, z - 47],
        ]
        a.sweep(
          path,
          (t) => 16 * crest(t),
          (u, v) => [i % 3 ? 0x393435 : 0x535151, 0.49 + 0.52 * v + 0.25 * cos(u * 18)],
          0.62,
          6,
          6,
        )
      }
    spire(
      a,
      [
        [s * 30, 639, 683],
        [s * 33, 622, 689],
        [s * 27, 589, 659],
      ],
      8,
      0xebd2a4,
    )
  }
  a.use('head')
  for (let i = 0; i < 3; i++)
    a.sweep(
      [
        [-138, 792 - i * 32, 492],
        [-109, 690 - i * 29, 512],
        [0, 591 - i * 29, 547],
        [109, 690 - i * 29, 512],
        [138, 792 - i * 32, 492],
      ],
      9,
      i === 1 ? bronze : iron,
    )
  a.jewel(0, 548, 556, 21, amber)
}
function lich(a) {
  eyes(a, 2, 854, 17, 8, cold)
  collar(a, 0, 803, 62, 125, 0x8e8676, iron)
  a.use('head')
  for (let j = -4; j <= 4; j++) {
    const x = j * 14,
      z = 64 - abs(j) * 11
    spire(
      a,
      [
        [x, 908, z],
        [x * 1.16, 957, z + 5],
        [x * 1.49, 1068 - abs(j) * 14 + 18 * cos(j * PI), z - 12],
      ],
      10,
      j % 2 ? bronze : iron,
    )
  }
  a.jewel(0, 933, 70, 10, cold)
  a.use('spine')
  for (const s of sides) {
    for (let j = 0; j < 4; j++) {
      const x = 62 + j * 8
      a.sweep(
        [
          [s * x, 714, 80],
          [s * (x + 10), 526, 85],
          [s * x, 284, 97],
          [s * x * 1.45, 96 + j * 15, 152],
        ],
        3,
        j % 2 ? 0x846e49 : 0x343239,
      )
    }
  }
  a.jewel(0, 674, 82, 19, cold)
}
function demon(a) {
  eyes(a, 0, 808, 21, 9, ember)
  collar(a, 0, 739, 100, 121, 0x974530, 0x44202b)
  for (const s of sides) {
    a.use('head')
    spire(
      a,
      [
        [s * 25, 834, 71],
        [s * 69, 887, 46],
        [s * 87, 939, -11],
        [s * 61, 1016, -63],
      ],
      25,
      0x9b5935,
      true,
    )
    a.use('spine', 'gem')
    for (let i = 0; i < 6; i++) {
      const path = steps(12, (t) => {
        const x = s * (4 + 75 * t),
          y = 653 - i * 25 + 42 * t
        return [x, y, a.front(x, y) + 3]
      })
      a.sweep(path, (t) => 4.8 * crest(t), ember, 0.5, 6, 12)
    }
  }
  a.use('spine')
  a.jewel(0, 634, 116, 19, ember)
}
function dragon(a) {
  eyes(a, 0, 568, 28, 8, ember)
  a.use('head')
  for (const s of sides) {
    for (let i = 0; i < 5; i++) {
      const y = 610 - 19 * i
      spire(
        a,
        [
          [s * 47, y, 476],
          [s * (81 + 6 * i), y + 9, 456],
          [s * (109 + 9 * i), y + 64 - 15 * i, 411],
        ],
        21,
        i % 2 ? 0x725440 : iron,
        true,
      )
    }
    for (let i = 0; i < 3; i++) {
      const x = 12 + i * 7
      spire(
        a,
        [
          [s * x, 517, 586 - i * 12],
          [s * x, 491, 583 - i * 12],
          [s * x * 0.8, 482 - 7 * i, 566 - i * 12],
        ],
        4.8,
        0xd4b68f,
      )
    }
  }
  a.jewel(0, 610, 560, 12, ember)
  for (let i = 0; i < 9; i++) {
    const y = 464 - i * 17
    a.use(i < 5 ? 'head' : 'spine')
    for (const s of sides) {
      const row = steps(12, (t) => {
        const h = y + t * t * 29,
          x = s * (2 + t * 62)
        return [x, h, a.front(x, h) + 4]
      })
      a.sweep(row, (t) => 9 * crest(t), i % 2 ? 0x825239 : iron, 0.64, 7, 12)
    }
  }
}
function golem(a) {
  eyes(a, 0, 908, 32, 12, cold)
  a.use('spine')
  a.jewel(0, 680, 169, 32, cold)
  for (let i = 0; i < 2; i++) {
    const r = 60 + i * 15
    a.wire(
      steps(36, (t) => {
        const x = r * sin(t * tau),
          y = 680 + r * cos(t * tau)
        return [x, y, a.front(x, y) + 6]
      }),
      4,
      i ? bronze : gold,
    )
  }
  for (const s of sides) {
    a.use('spine')
    for (let i = 0; i < 6; i++) {
      const x = s * (193 + 24 * i)
      spire(
        a,
        [
          [x, 869, 10],
          [x * 1.04, 970 - 12 * i, 13],
          [x * 1.1, 1062 - 18 * i + 21 * sin(i * 7), -51],
        ],
        29,
        i % 2 ? 0x527477 : 0x515663,
      )
    }
    a.use('spine', 'gem')
    for (let i = 0; i < 3; i++)
      spire(
        a,
        [
          [s * (194 + 41 * i), 888, 25],
          [s * (206 + 43 * i), 985 - 23 * i, 33],
        ],
        10,
        cold,
      )
  }
}
function troll(a) {
  eyes(a, 30, 790, 45, 11, amber)
  a.use('head', 'fabric')
  for (const s of sides) {
    spire(
      a,
      [
        [30 + s * 64, 722, 101],
        [30 + s * 77, 744, 140],
        [30 + s * 83, 806, 165],
      ],
      18,
      0xf2daac,
    )
    for (let i = 0; i < 11; i++) {
      const x = 34 + i * 4
      a.sweep(
        [
          [30 + s * x, 716, 95],
          [30 + s * (x + 7), 693, 93],
          [30 + s * (x + 12), 627 + 22 * cos(i * 7), 42],
        ],
        (t) => 8 * crest(t),
        i % 2 ? 0xd4c8b7 : 0x968c78,
        0.74,
      )
    }
  }
  a.use('spine')
  for (const s of sides) {
    const x = 30 + s * 202
    for (let i = 0; i < 3; i++) {
      const skirt = (u, v) => {
        const theta = 0.25 + v * 1.35
        return [
          x + s * (17 * i + 99 * sin(theta) * sin(tau * u)),
          782 - i * 30 + 77 * cos(theta),
          -165 + 119 * sin(theta) * cos(tau * u),
        ]
      }
      a.grid(24, 7, skirt, (u, v) => [0x4c3730, 0.83 + 0.14 * cos(u * 32)], true)
      a.wire(
        steps(24, (u) => skirt(u, 1)),
        4,
        bronze,
      )
      for (let j = 0; j < 8; j++) a.bead(skirt(j / 8, 0.86), 5, gold)
    }
    for (let i = 0; i < 7; i++) {
      spire(
        a,
        [
          [x + s * (i - 3) * 22, 818, -131],
          [x + s * (i - 3) * 34, 964 - i * 11, -152],
        ],
        17,
        0xb09469,
        true,
      )
    }
    a.wire(
      [
        [x, 798, -48],
        [30 + s * 164, 739, -47],
        [30 + s * 97, 623, -32],
        [30, 560, -26],
      ],
      8,
      bronze,
    )
    for (let i = 0; i < 5; i++) {
      const dx = 16 + i * 21,
        y = 570 + 17 * i
      spire(
        a,
        [
          [30 + s * dx, y, -32],
          [30 + s * dx, y - 47, -23],
          [30 + s * dx, y - 72 + i * 7 + 6 * sin(14 * i), -12],
        ],
        12,
        0xe2c181,
      )
    }
  }
}
export const adversaries = { bone, shade, lich, wolf, troll, dragon, golem, demon }
