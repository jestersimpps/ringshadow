import { Rng } from '@sim/rng'
import { hills } from './blood'
import type { Book } from './book'

// Separate near and far tooth rows let a swallowed unit disappear behind
// the lip. These transparent sprites fit the unused strips on page 2.
type RGB = [number, number, number]
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const noise = (x: number, y: number) => {
  const n = Math.sin(x * 31.86 + y * 123.7) * 11352
  return n - Math.floor(n)
}
export function addUndertow(book: Book) {
  function layer(id: string, w: number, h: number, paint: (x: number, y: number) => [RGB, number]) {
    const figures = book.put(w, h, -0.5, -h / (2 * w), (x, y, c, m, k) => {
      const [rgb, a] = paint(((x + 0.5) / w) * 2 - 1, 1 - ((y + 0.5) / h) * 2)
      for (let i = 0; i < 3; i++) c[k + i] = Math.round(255 * clamp(rgb[i] / 255))
      m[k] = Math.round(255 * clamp(a))
    })
    book.sheets[id] = { figures, shades: [], scale: w, shadeScale: w, ways: 1, pages: 0, clips: { idle: { start: 0, frames: 1 } } }
  }
  const rock = hills(new Rng(8497))
  for (const front of [false, true])
    layer(front ? 'sinkhole_lip' : 'sinkhole', 188, 94, (x, y) => {
      const a = Math.atan2(y, x),
        r = Math.hypot(x, y)
      const gap = 1.16 - 0.225 * rock(x * 5, y * 5) - 0.105 * rock(x * 19, y * 19)
      const d = r * gap
      const grit = noise(x, y)
      const split = Math.abs(Math.sin(21 * a + rock(x * 8, y * 8) * 3 + 1.5 * r + grit * 0.35))
      const ridge = clamp(1 - Math.abs(d - 0.77) * 8) * (0.44 + 0.6 * grit) * (0.6 - 0.42 * y) * clamp(split * 3)
      const v = 12 + ridge * 164 + grit * 10
      const occlusion = front ? clamp((-y + 0.24 * rock(9 * x, 3 * y) - 0.07 + x * x * 0.14 + grit * 0.07) * 8) : 1
      return [[v, v * 0.78 + 3, v * 0.69 + 7], clamp((0.935 - d + grit * 0.045) * 16) * occlusion]
    })
  // Brass helmet, black visor, blue glass and a torn chin strap.
  layer('lost_helm', 64, 56, (x, y) => {
    const p = y + 0.14 * x
    const d = Math.hypot(x / 0.74, (p - 0.08) / 0.81)
    const grit = noise(x, y)
    const shine = clamp(1 - Math.hypot(x + 0.25, p - 0.54) * 1.46)
    const v = 50 + 86 * clamp(1 - d) + 115 * shine + 35 * grit
    if (p < -0.26 && x > -0.48 && Math.abs(x - 0.48 - 0.23 * Math.sin(p * 5)) < 0.055) return [[65, 43, 32], 1]
    if (Math.abs(p - 0.04) < 0.09 && x > -0.92 && x < 0.86) return [[v + 64, v + 16, v], 1]
    if (d > 1 || p < -0.59) return [[0, 0, 0], 0]
    if (p < 0 && p > -0.33 && x < 0.21) return [[14, 35 + 50 * grit, 42 + 68 * grit], 1]
    return [[v * 1.14, v * 0.85, v * 0.6], 1]
  })
  layer('gullet_inside', 244, 94, (x, y) => {
    const r = Math.hypot(x, y)
    const a = Math.atan2(y, x)
    const grit = noise(x, y)
    const folds = 0.5 + 0.5 * Math.sin(39 * a + 6 * r + 1.7 * Math.sin(15 * a) + grit * 0.7)
    const deep = clamp((r - 0.21) * 1.5)
    const shine = clamp((folds - 0.86) * 7) * clamp((r - 0.51) * 5) * grit
    return [[24 + deep * (45 + 72 * folds) + shine * 66, 4 + 10 * deep + shine * 48, 12 + 18 * deep + shine * 48], clamp((0.974 - r) * 25)]
  })
  for (const near of [false, true])
    layer(near ? 'fang_near' : 'fang_far', 240, 64, (x, y) => {
      const v = near ? y : -y
      const base = Math.sqrt(Math.max(0, 1 - x * x))
      const row = (x + 1) * 8.5 + (near ? 0.45 : 0)
      const cell = Math.floor(row)
      const grit = noise(x, y)
      const t = (v + 0.06 + 0.48 * base) / (0.43 + 0.83 * noise(cell, 1) * base + 0.16 * base)
      const fang = row - cell - 0.5 + Math.sign(x) * t * t * 0.19
      const width = 0.38 * (1 - 0.89 * t)
      const enamel = clamp((width - Math.abs(fang)) * 13) * clamp((1 - t) * 14)
      if (t > 0 && enamel > 0 && Math.abs(x) < 0.949) {
        const f = clamp(0.65 + t * 0.47 - fang * 0.84 + grit * 0.12)
        return [[255 * f, 228 * f - 55 * (1 - t) ** 3, 191 * f - 54 * (1 - t) ** 3], enamel]
      }
      const p = (v + 0.06 + 0.48 * base) / 0.36
      const d = Math.hypot(x, p * 0.85)
      const light = clamp(1 - d) * (0.48 + grit * 0.33 + 0.28 * Math.sin(row * 6))
      const wet = clamp(1 - 10 * Math.abs(p - 0.23)) * grit
      return [[78 + light * 149 + wet * 82, 10 + light * 52 + wet * 62, 22 + light * 39 + wet * 60], clamp((1 - d) * 18)]
    })
}
