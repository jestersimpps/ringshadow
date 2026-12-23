import { execFileSync } from 'node:child_process'
import { COS, SIN } from '@render/flat/field'
import { UNITS } from '@sim/factions'
import type { UnitId } from '@sim/types'
import sockets from './trim-mounts.json'

export interface Cell {
  w: number
  h: number
  left: number
  low: number
  pixels: Uint8Array
}

const mounts: Record<string, Record<string, number[][]>> = sockets
const tau = Math.PI * 2
const sat = (n: number) => Math.min(1, Math.max(0, n))
const byte = (n: number) => Math.max(0, Math.min(255, Math.round(n)))

// Go straight from the artist's packed sheets to match resolution. Passing
// through the compressed preview pages first lost small edges twice.
export function readPlate(name: string, page: number, mask: boolean, divisor: number): Buffer {
  const file = 'art/packed/' + name + '_' + page + (mask ? '_mask' : '') + '.webp'
  return execFileSync(
    'magick',
    [
      '-limit',
      'thread',
      '1',
      file,
      ...(divisor === 2 ? ['-filter', mask ? 'Box' : 'Lanczos', '-resize', '50%'] : []),
      '-depth',
      '8',
      'rgb:-',
    ],
    { maxBuffer: 16 << 20 },
  )
}

export function paintCell(name: string, col: Buffer, mask: Buffer, cell: Cell, u: number, v: number, shade: boolean, sideSize: number) {
  const { w, h, pixels } = cell
  const side = name === 'lighthouse_top' ? 'lamplighter' : UNITS[name as UnitId].faction
  const swarm = side === 'gloam',
    porcelain = side === 'keth'
  for (let y = 0, k = 0; y < h; y++)
    for (let x = 0; x < w; x++, k += 6) {
      const i = ((v + y) * sideSize + u + x) * 3
      pixels[k + 3] = mask[i]
      if (shade) continue
      const r = col[i],
        g = col[i + 1],
        b = col[i + 2]
      const l = (r + 2 * g + b) * 0.25
      // Separate folds and plate edges while rolling off the warm key light.
      // Use a single luminance correction to keep thin coloured seams intact.
      const delta = g - 0.25 * (col[i - 2] + col[i + 4] + col[i + 1 - 3 * sideSize] + col[i + 1 + 3 * sideSize])
      const detail = Math.max(-17, Math.min(18, delta * 0.39))
      const bright = sat((l - 115) / 115)
      const cool = sat((150 - l) / 115)
      const lamp = mask[i + 2] / 255
      const ink = detail - bright * bright * (porcelain ? 25 : 17) + cool * 5
      const chroma = porcelain ? 1.09 : swarm ? 1.18 : 1.13
      pixels[k] = byte(l + (r - l) * chroma + ink - bright * (swarm ? 18 : 12) - cool * 5)
      pixels[k + 1] = byte(l + (g - l) * chroma + ink + lamp * 7 - (swarm ? 6 : 1))
      pixels[k + 2] = byte(l + (b - l) * chroma + ink + cool * (swarm ? 15 : 6) + bright * (porcelain ? 15 : 6))
      pixels[k + 4] = byte(mask[i + 1] * 0.89)
      pixels[k + 5] = byte(mask[i + 2] * (porcelain ? 0.78 : 0.93))
    }
}

function extend(cell: Cell, scale: number, left: number, top: number, right: number, bottom: number) {
  const x0 = Math.max(0, Math.ceil(-left)),
    y0 = Math.max(0, Math.ceil(-top))
  const x1 = Math.max(0, Math.ceil(right - cell.w)),
    y1 = Math.max(0, Math.ceil(bottom - cell.h))
  if (!x0 && !y0 && !x1 && !y1) return
  const w = cell.w + x0 + x1,
    h = cell.h + y0 + y1
  const pixels = new Uint8Array(w * h * 6)
  for (let y = 0; y < cell.h; y++) pixels.set(cell.pixels.subarray(y * cell.w * 6, (y + 1) * cell.w * 6), ((y + y0) * w + x0) * 6)
  Object.assign(cell, { pixels, w, h, left: cell.left - x0 / scale, low: cell.low - y1 / scale })
}

// Project the rig socket and its axis through the same orthographic camera
// as the body. The relief on the helical cutting edge travels toward the tip.
export function auger(cell: Cell, scale: number, way: number, pose: number, turn: number, clip = 'attack') {
  const [x, y, z, dx, dy, dz] = mounts.sapper[clip][pose]
  const c = Math.cos(way),
    s = Math.sin(way)
  const ox = (x * c + y * s) * scale,
    oy = ((x * s - y * c) * SIN - z * COS) * scale
  const vx = dx * c + dy * s,
    vy = (dx * s - dy * c) * SIN - dz * COS
  const projected = Math.hypot(vx, vy)
  const length = scale * ((clip === 'attack' ? 0.54 : 0.43) * projected + 0.035)
  const rad = scale * 0.147
  const ax = vx / projected,
    ay = vy / projected
  const baseX = ox - cell.left * scale,
    baseY = oy + cell.low * scale + cell.h
  extend(
    cell,
    scale,
    Math.min(baseX - rad, baseX + ax * length - 2),
    Math.min(baseY - rad, baseY + ay * length - 2),
    Math.max(baseX + rad, baseX + ax * length + 2),
    Math.max(baseY + rad, baseY + ay * length + 2),
  )
  const pixels = cell.pixels
  for (let row = 0; row < cell.h; row++)
    for (let col = 0; col < cell.w; col++) {
      const u = col + 0.5 + cell.left * scale - ox,
        v = row + 0.5 - cell.h - cell.low * scale - oy
      const t = (u * ax + v * ay) / length
      if (t < 0 || t > 1) continue
      const across = v * ax - u * ay
      const radius = rad * (1 - 0.94 * t)
      if (Math.abs(across) > radius + 1) continue
      const i = (row * cell.w + col) * 6
      // The miner's torso hides the far arm in rear views.
      if (dx * s - dy * c < -0.15 && pixels[i + 3] > 90 && t < 0.7) continue
      const a = across / radius
      const phase = tau * (t * 2.35 - turn) + Math.asin(Math.max(-1, Math.min(1, a)))
      const crest = Math.cos(phase)
      const edge = sat((crest + 0.14) * 3.5)
      const coverage = sat(radius * (0.8 + 0.2 * edge) + 0.5 - Math.abs(across))
      const glint = Math.max(0, 1 - Math.abs(a + 0.29)) * Math.max(0, crest)
      const collar = t < 0.135
      const light = 0.56 + 0.48 * (1 - Math.abs(a))
      const value = (collar ? 168 : 53 + edge * 139) * light + glint * 98
      const copper = collar ? 1 : edge * 0.79
      pixels[i] = byte(pixels[i] * (1 - coverage) + coverage * value)
      pixels[i + 1] = byte(pixels[i + 1] * (1 - coverage) + coverage * value * (1.04 - 0.32 * copper))
      pixels[i + 2] = byte(pixels[i + 2] * (1 - coverage) + coverage * value * (1.21 - 0.84 * copper))
      pixels[i + 3] = Math.max(pixels[i + 3], byte(255 * coverage))
      pixels[i + 4] = pixels[i + 5] = 0
    }
}

// Extend the feathered mantle from the moving shoulder. The Echo has split
// violet streamers, the Caller a short rust fan, the archers long quills.
const plumes: Record<string, [number, number, number, number]> = {
  echo: [6, 0.96, 0.52, 0.35],
  glaive: [4, 0.83, 0.3, 0.56],
  longbow: [3, 0.88, 0.25, 0.49],
  caller: [7, 0.62, 0.47, 0.25],
  warden: [6, 0.67, 0.42, 0.42],
  bearer: [4, 0.65, 0.3, 0.53],
  lodestar: [5, 0.87, 0.29, 0.24],
}
export function mantle(name: string, cell: Cell, scale: number, way: number, clip: string, frame: number) {
  const mount = mounts[name]?.[clip]
  if (!mount || !plumes[name]) return
  const [x, y, z, dx, dy] = mount[frame]
  const [count, length, width, drape] = plumes[name]
  const c = Math.cos(way),
    s = Math.sin(way),
    fx = dx * c + dy * s,
    fy = dx * s - dy * c
  const ox = (x * c + y * s) * scale,
    oy = ((x * s - y * c) * SIN - z * COS) * scale
  for (let p = 0; p < count; p++) {
    const spread = (p / (count - 1)) * 2 - 1
    const beat = (tau * frame) / mount.length + spread * 1.6
    const tail = length * (1 - spread ** 2 * 0.31) * (clip === 'run' ? 1 : 0.89)
    const side = spread * width + 0.06 * Math.sin(beat)
    const vx = (fx * tail - fy * side) * scale
    const vy = ((fy * tail + fx * side) * SIN + (0.14 + drape + 0.09 * Math.cos(beat)) * COS) * scale
    const span = Math.hypot(vx, vy)
    if (span < 3) continue
    const r = scale * (name === 'longbow' ? 0.052 : 0.072)
    const margin = r + 1
    const tu = ox + vx - cell.left * scale,
      tv = oy + vy + cell.low * scale + cell.h
    extend(cell, scale, tu - margin, tv - margin, tu + margin, tv + margin)
    const x0 = ox - cell.left * scale,
      y0 = oy + cell.low * scale + cell.h
    const violet = name === 'echo' || name === 'glaive'
    for (let j = Math.max(0, Math.floor(y0 + Math.min(0, vy) - margin)); j < Math.min(cell.h, y0 + Math.max(0, vy) + margin); j++)
      for (let i = Math.max(0, Math.floor(x0 + Math.min(0, vx) - margin)); i < Math.min(cell.w, x0 + Math.max(0, vx) + margin); i++) {
        const u = i + 0.5 - x0,
          v = j + 0.5 - y0,
          t = (u * vx + v * vy) / (span * span)
        if (t < 0 || t > 1) continue
        const d = (v * vx - u * vy) / span + Math.sin(t * Math.PI) * spread * r * 0.73
        const cover = sat(0.5 + Math.sin(t * Math.PI) ** 0.78 * r - Math.abs(d))
        if (!cover) continue
        const k = (j * cell.w + i) * 6,
          pixels = cell.pixels
        const opacity = cover * (1 - pixels[k + 3] / 255)
        if (!opacity) continue
        const shine = 0.46 + 0.42 * t + (d < 0 ? 0.18 : 0) + 0.38 * sat(0.9 - Math.abs(d)) + 0.07 * Math.sin(t * 35 + Math.abs(d) * 2)
        const shineRGB = violet ? [112, 112, 174] : [193, 76, 30]
        for (let b = 0; b < 3; b++) pixels[k + b] = byte(pixels[k + b] * (1 - opacity) + shineRGB[b] * shine * opacity)
        pixels[k + 3] += byte(opacity * 255)
      }
  }
}

// The source shadow already has a transparent border. Crop it before
// adding the shared atlas gutter, keeping the projected footprint fixed.
export function trimShadow(cell: Cell, scale: number) {
  const { w, h, pixels } = cell
  let left = w,
    top = h,
    right = 0,
    bottom = 0
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (pixels[(y * w + x) * 6 + 3] <= 7) continue
      left = Math.min(left, x)
      top = Math.min(top, y)
      right = Math.max(right, x + 1)
      bottom = Math.max(bottom, y + 1)
    }
  if (right <= left || bottom <= top) return
  cell.w = right - left
  cell.h = bottom - top
  cell.left += left / scale
  cell.low -= (h - bottom) / scale
  for (let y = 0; y < cell.h; y++) pixels.copyWithin(y * cell.w * 6, ((y + top) * w + left) * 6, ((y + top) * w + right) * 6)
}
