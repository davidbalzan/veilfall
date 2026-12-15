import { col, row, tile } from './terrain.js'
import { step, terrainFor, waterline } from './landscape.js'
const palettes = [
  ['#42573d', '#9a8b67', '#185472', '#367e8d'],
  ['#91a6b0', '#c3bdaf', '#265075', '#5793b4'],
  ['#694942', '#ab8268', '#e34320', '#ff973e'],
]
const charts = new WeakMap()
function chart(map, act) {
  if (charts.has(map)) return charts.get(map)
  const f = terrainFor(map)
  const canvas = document.createElement('canvas'),
    res = 10
  const w = (canvas.width = map.width * res),
    h = (canvas.height = map.height * res)
  const ctx = canvas.getContext('2d')
  const [land, path, water, shore] = palettes[act]
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = ((i + 0.5 - w / 2) * step) / res,
        z = ((j + 0.5 - h / 2) * step) / res
      const p = f.cell(x, z),
        y = f.ground(x, z),
        obstacle = ['rock', 'ruin'].includes(map.terrain[p])
      ctx.fillStyle = f.decks.has(p)
        ? '#d5ac71'
        : obstacle && f.sample(f.occlusion, x, z) < 0.69
          ? '#191f21'
          : y < waterline
            ? y < -0.51
              ? water
              : shore
            : f.sample(f.trail, x, z) > 0.52
              ? path
              : land
      ctx.fillRect(i, j, 1, 1)
      if (y > 0) {
        ctx.fillStyle = 'rgba(255,244,198,' + Math.min(0.33, y * 0.29) + ')'
        ctx.fillRect(i, j, 1, 1)
      }
    }
  const image = canvas.toDataURL()
  charts.set(map, image)
  return image
}
export function atlas(map, act, units, spent = [], lit = []) {
  const dot = (p, color, r) =>
    '<circle cx="' +
    (col(p) + 0.5) +
    '" cy="' +
    (row(p) + 0.5) +
    '" r="' +
    r +
    '" fill="' +
    color +
    '" stroke="#110e12" stroke-width=".14"/>'
  return `<svg viewBox="0 0 ${map.width} ${map.height}" aria-hidden="true">
   <image href="${chart(map, act)}" width="${map.width}" height="${map.height}" />
   ${map.springs
     .filter((p) => !spent.includes(p))
     .map((p) => dot(p, '#71ffb4', 0.39))
     .join('')}
   ${map.runes.map((p) => dot(p, lit.includes(p) ? '#81efca' : '#ffce61', 0.71)).join('')}
   ${units
     .filter((u) => u.hp)
     .map((u) => dot(u.pos, u.ally ? '#8ff5ff' : '#ff664d', u.boss ? 0.74 : 0.51))
     .join('')}
   </svg>`
}
export function localPoint(e, map) {
  const r = e.currentTarget.getBoundingClientRect()
  const clamp = (n, max) => Math.min(max - 1, Math.max(0, Math.floor(n * max)))
  return tile(
    clamp((e.clientX - r.left) / r.width, map.width),
    clamp((e.clientY - r.top) / r.height, map.height),
  )
}
