import * as T from 'three'

const V = T.Vector3
const cell = 320
const points = [
  [160, 20],
  [10, 20 + 150 * Math.sqrt(3)],
  [310, 20 + 150 * Math.sqrt(3)],
]
const up = new V(0, 1, 0)

// The face basis also describes the lettering. The tip of each triangle is
// the top of the numeral. Opposing faces are paired to sum to 21.
export function dieShape() {
  const geometry = new T.IcosahedronGeometry(1, 0)
  const { position, uv } = geometry.attributes
  const faces = []
  let next = 1
  for (let i = 0; i < 20; i++) {
    const [a, b, c] = points.map((_, j) => new V().fromBufferAttribute(position, i * 3 + j))
    const normal = a.clone().add(b).add(c).normalize()
    const across = c.clone().sub(b).normalize()
    const tip = normal.clone().cross(across)
    const opposite = faces.find((f) => normal.dot(f.normal) < -0.9999)
    const value = opposite ? 21 - opposite.value : next++
    const basis = new T.Matrix4().makeBasis(across, tip, normal)
    faces.push({ value, normal, tip, toLocal: new T.Quaternion().setFromRotationMatrix(basis).invert() })
    points.forEach(([x, y], j) =>
      uv.setXY(i * 3 + j, ((i % 5) + x / cell) / 5, 1 - (Math.floor(i / 5) + y / cell) / 4),
    )
  }
  return { geometry, faces }
}
export function landing(face, yaw) {
  // Lay the opposite face flat on the ground, with the number facing the viewer.
  return new T.Quaternion()
    .setFromAxisAngle(up, yaw)
    .multiply(new T.Quaternion().setFromAxisAngle(new V(1, 0, 0), -Math.PI / 2))
    .multiply(face.toLocal)
}
export function enamel(faces, ally) {
  const source = document.createElement('canvas')
  source.width = cell * 5
  source.height = cell * 4
  const ctx = source.getContext('2d')
  faces.forEach(({ value }, i) => {
    ctx.save()
    ctx.translate((i % 5) * cell, Math.floor(i / 5) * cell)
    const gold = ctx.createLinearGradient(0, 0, 220, 310)
    for (const [t, color] of [
      [0, '#fff1bb'],
      [0.26, '#ae632a'],
      [0.45, '#ffec9f'],
      [0.71, '#b97439'],
      [1, '#fff3be'],
    ])
      gold.addColorStop(t, color)
    ctx.fillStyle = gold
    ctx.fillRect(0, 0, cell, cell)
    const gem = ctx.createRadialGradient(-28, -45, 10, 0, -12, 149)
    gem.addColorStop(0, ally ? '#19a79c' : '#d55231')
    gem.addColorStop(0.52, ally ? '#083844' : '#601b24')
    gem.addColorStop(1, '#040c1b')
    ctx.translate(160, 20 + 100 * Math.sqrt(3))
    for (const [scale, width, color] of [
      [0.923, 7, '#361c12'],
      [0.85, 3, gold],
    ]) {
      ctx.beginPath()
      for (const [x, y] of points) ctx.lineTo((x - 160) * scale, (y - 20 - 100 * Math.sqrt(3)) * scale)
      ctx.closePath()
      ctx.fillStyle = gem
      ctx.fill()
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke()
    }
    ctx.fillStyle = gold
    for (let k = 0; k < 3; k++) {
      ctx.beginPath()
      for (const [x, y] of [
        [0, -140],
        [10, -105],
        [0, -78],
        [-10, -105],
      ])
        ctx.lineTo(x, y)
      ctx.fill()
      ctx.rotate((2 * Math.PI) / 3)
    }
    ctx.font = 'bold ' + (value > 9 ? 101 : 114) + 'px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.lineWidth = 7
    ctx.strokeStyle = '#030713'
    ctx.strokeText(value, 0, 39)
    ctx.fillStyle = '#fff0bb'
    ctx.fillText(value, 0, 39)
    if (value === 6 || value === 9) ctx.fillRect(-21, 47, 42, 5)
    ctx.restore()
  })
  const texture = new T.CanvasTexture(source)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return new T.MeshStandardMaterial({
    map: texture,
    roughness: 0.42,
    metalness: 0.16,
    emissiveMap: texture,
    emissive: 0xffffff,
    emissiveIntensity: 0.42,
  })
}
