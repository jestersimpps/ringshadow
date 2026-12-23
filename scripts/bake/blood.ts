import { Rng } from '@sim/rng'
import type { Book } from './book'

type Noise = (x: number, y: number) => number

// Smooth random hills between 0 and 1. A repeating wave round the rim would make every pool look like a flower.
export const hills = (rng: Rng): Noise => {
  const side = 32
  const grid = Array.from({ length: side * side }, () => rng.next())
  const at = (x: number, y: number): number => grid[(((y % side) + side) % side) * side + (((x % side) + side) % side)] as number
  const soft = (t: number): number => t * t * (3 - 2 * t)
  return (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)]
    const [p, q] = [soft(x - i), soft(y - j)]
    return (at(i, j) * (1 - p) + at(i + 1, j) * p) * (1 - q) + (at(i, j + 1) * (1 - p) + at(i + 1, j + 1) * p) * q
  }
}

// Premade greyscale masks let one set of impact shapes use all three pigments.
// The pool is already foreshortened. The spray follows its projected velocity.
export const addBlood = (book: Book): void => {
  const rng = new Rng(87321)
  for (const name of ['drop', 'fragment', 'puddle'] as const) {
    const pool = name === 'puddle',
      fragment = name === 'fragment'
    const w = pool ? 144 : 64,
      h = pool ? 94 : 48
    const figures: number[] = []
    for (let i = 0; i < 5; i++) {
      const side = rng.range(-0.14, 0.14)
      const noise = hills(rng)
      const flecks = Array.from({ length: 22 }, () => {
        const [way, far] = [rng.range(0, Math.PI * 2), rng.range(0.52, 0.93)]
        return { x: Math.cos(way) * far, y: Math.sin(way) * far, c: Math.cos(way), s: Math.sin(way), r: rng.range(0.008, 0.045) * (1.35 - far), long: rng.range(1.1, 3.2) }
      })
      const frame = book.put(w, h, -0.5, -h / (2 * w), (x, y, c, m, k) => {
        const u = ((x + 0.5) / w) * 2 - 1,
          v = ((y + 0.5) / h) * 2 - 1
        const coarse = noise(u * 1.9 + 9, v * 1.9 + 9) - 0.5
        const fine = noise(u * 5.5 + 3, v * 5.5 + 17) - 0.5
        const grain = noise(u * 13 + 21, v * 13 + 5) - 0.5
        let d = Math.hypot(u - 0.15, v * (1.55 - 0.61 * u)) - 0.68
        if (fragment) d = Math.hypot(u, v * 1.45 + side) - 0.60 - coarse * 0.62 - fine * 0.24
        if (pool) {
          d = Math.hypot(u, v + side) - 0.47 - coarse * 0.66 - fine * 0.2 - grain * 0.05
          for (const f of flecks) {
            const [along, across] = [(u - f.x) * f.c + (v - f.y) * f.s, (v - f.y) * f.c - (u - f.x) * f.s]
            d = Math.min(d, Math.hypot(along / f.long, across) - f.r)
          }
        }
        const specular = Math.exp(-((u + 0.2 + coarse * 0.3) ** 2 * 26 + (v + 0.24 + fine * 0.3) ** 2 * 130)) * (pool ? 0.55 : 1)
        const thick = Math.min(1, Math.max(0, -d * 4.5))
        const light = pool ? 0.30 + thick * 0.24 + coarse * 0.16 + Math.max(0, fine) * 0.16 : fragment ? 0.5 + fine * 0.75 + grain * 0.3 - v * 0.42 : 0.68 + 0.2 * u - 0.6 * v
        const level = 255 * Math.max(0.1, Math.min(1, light + specular * 0.72))
        c[k] = c[k + 1] = c[k + 2] = level
        m[k] = 255 * Math.max(0, Math.min(1, 0.5 - d * w * 0.45))
        m[k + 1] = 255 * (1 - specular * 0.5)
      })
      figures.push(...frame)
    }
    book.sheets[name] = { figures, shades: [], scale: w, shadeScale: w, ways: 1, pages: 0, clips: { idle: { start: 0, frames: 5 } } }
  }
}
