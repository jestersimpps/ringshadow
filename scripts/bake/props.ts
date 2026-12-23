import { addUndertow } from './undertow'
import { addRemains } from './remains'
import { addBlood } from './blood'
// Orthographic sprite baker for the scenery and deposit artwork. Buildings come from sites.ts.
// All geometry and shadow projection stay here, outside the browser bundle.
import { readFileSync } from 'node:fs'
import type { BufferGeometry } from 'three'
import { installModels } from '@render/models/library'
import { frondGeometry } from '@render/terrain'
import { COS, SIN } from '@render/flat/field'
import { addBeams } from './biomes'
import { Book } from './book'

const blob = readFileSync('art/offline/models.bin')
installModels(JSON.parse(readFileSync('art/offline/models.json', 'utf8')), Uint8Array.from(blob).buffer)
const book = new Book('scenery')
const limit = (n: number) => Math.max(0, Math.min(255, Math.round(n)))

function capture(g: BufferGeometry, angle: number, scale: number, shadow: boolean, name: string) {
  const pos = g.getAttribute('position'),
    normal = g.getAttribute('normal'),
    color = g.getAttribute('aColor'),
    mask = g.getAttribute('aMask')
  const s = Math.sin(angle),
    c = Math.cos(angle)
  const vertices = Array.from({ length: pos.count }, (_, i) => {
    const x = pos.getX(i) * c - pos.getZ(i) * s,
      z = pos.getX(i) * s + pos.getZ(i) * c,
      y = pos.getY(i)
    const nx = normal.getX(i) * c - normal.getZ(i) * s,
      nz = normal.getX(i) * s + normal.getZ(i) * c,
      ny = normal.getY(i)
    const light = Math.max(0, -nx * 0.63 + ny * 0.67 + nz * 0.39)
    const rim = Math.max(0, nx * 0.61 + ny * 0.39 - nz * 0.69)
    const ao = color?.getW(i) ?? 0.76
    const glow = (mask?.getY(i) ?? 0) / 255
    const team = mask?.getX(i) ?? 0
    const metal = (mask?.getW(i) ?? 0) / 255
    const spec = Math.pow(Math.max(0, -nx * 0.37 + ny * 0.77 + nz * 0.52), 24) * metal
    const leaves = name.startsWith('grass')
    const rgb = [color?.getX(i) ?? (leaves ? 0.52 : 0.55), color?.getY(i) ?? (leaves ? 0.55 : 0.49), color?.getZ(i) ?? (leaves ? 0.29 : 0.46)]
    const lit = rgb.map((v, k) =>
      limit(255 * (v * (0.5 + k * 0.04 + (0.85 - k * 0.14) * light + (0.19 + k * 0.14) * rim + glow * 1.7) * (0.48 + 0.52 * ao) + spec * 0.32)),
    )
    return {
      x: (shadow ? x + 1.17 * y : x) * scale,
      y: (shadow ? z - 0.76 * y : z * SIN - y * COS) * scale,
      depth: y * SIN + z * COS,
      lit,
      team,
      glow,
    }
  })
  const xs = vertices.map((v) => v.x),
    ys = vertices.map((v) => v.y)
  const x0 = Math.floor(Math.min(...xs)) - 2,
    y0 = Math.floor(Math.min(...ys)) - 2
  const w = Math.ceil(Math.max(...xs)) - x0 + 2,
    h = Math.ceil(Math.max(...ys)) - y0 + 2
  const depth = new Float32Array(w * h).fill(-Infinity)
  const data = new Uint8Array(w * h * 6)
  const indices = g.index?.array ?? vertices.map((_, i) => i)
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, d] = [vertices[indices[i]!]!, vertices[indices[i + 1]!]!, vertices[indices[i + 2]!]!] as const
    const det = (b.y - d.y) * (a.x - d.x) + (d.x - b.x) * (a.y - d.y)
    if (Math.abs(det) < 0.00001) continue
    for (let y = Math.floor(Math.min(a.y, b.y, d.y)); y <= Math.ceil(Math.max(a.y, b.y, d.y)); y++)
      for (let x = Math.floor(Math.min(a.x, b.x, d.x)); x <= Math.ceil(Math.max(a.x, b.x, d.x)); x++) {
        const u = ((b.y - d.y) * (x - d.x) + (d.x - b.x) * (y - d.y)) / det
        const v = ((d.y - a.y) * (x - d.x) + (a.x - d.x) * (y - d.y)) / det
        const t = 1 - u - v
        if (u < 0 || v < 0 || t < 0) continue
        const p = (y - y0) * w + x - x0
        const z = u * a.depth + v * b.depth + t * d.depth
        if (depth[p]! >= z) continue
        depth[p] = z
        const k = p * 6
        data[k + 3] = shadow ? 220 : 255
        if (shadow) continue
        const grain = 1 + Math.sin(x * 77 + y * 51 + z * 41) * 0.036
        for (let l = 0; l < 3; l++) data[k + l] = limit((a.lit[l]! * u + b.lit[l]! * v + d.lit[l]! * t) * grain)
        data[k + 4] = a.team
        data[k + 5] = limit(a.glow * 255)
      }
  }
  return book.put(w, h, x0 / scale, ((shadow ? 1 : -1) * (y0 + h)) / scale, (x, y, col, m, i) => {
    const k = (y * w + x) * 6
    for (let j = 0; j < 3; j++) {
      col[i + j] = data[k + j]!
      m[i + j] = data[k + j + 3]!
    }
  })
}
function add(name: string, g: BufferGeometry, ways: number, px: number) {
  const figures: number[] = [],
    shades: number[] = []
  for (let i = 0; i < ways; i++) {
    const angle = (i * Math.PI * 2) / ways + (ways === 1 ? 0.43 : 0)
    figures.push(...capture(g, angle, px, false, name))
    shades.push(...capture(g, angle, 21, true, name))
  }
  book.sheets[name] = { figures, shades, ways, scale: px, shadeScale: 21, pages: 0, clips: { idle: { start: 0, frames: 1 } } }
}
add('grass', frondGeometry(), 4, 88)
addBlood(book)
addBeams(book)
await addRemains(book)
addUndertow(book)
book.finish()
