// Packs the objects of every battlefield. Lit windows, lamps and glowing plants go in the glow mask.
import { readFileSync } from 'node:fs'
import { PNG } from 'pngjs'
import { SPILL, type Spill } from '@render/flat/places'
import { Book } from './book'

interface Cut {
  kind: 'giants' | 'small' | 'flat' | 'deposits'
  pivot: number
  wide?: number
}

const dir = 'art/packed/places'
const cuts = JSON.parse(readFileSync(`${dir}/index.json`, 'utf8')) as Record<string, Cut>
const limit = (n: number): number => Math.max(0, Math.min(255, Math.round(n)))
const lamplight = (r: number, g: number, b: number): number => (g > r * 0.56 && r - b > 78 ? limit((r - 168) * 3.2) : 0)
const phosphor = (r: number, g: number, b: number): number => limit((Math.max(g, b) - r * 1.12 - 42) * 1.9 * Math.min(1, Math.max(g, b) / 165))
const blush = (r: number, g: number, b: number): number => limit((Math.min(r, b * 1.35) - g - 58) * 2)

const ember = (r: number, g: number, b: number): number => limit((Math.min(r, g) - b - 25) * 1.4)
const SHINES: Readonly<Record<string, Spill>> = { lace: 'cool', fern: 'cool', spire: 'cool', cap: 'violet' }

const book = new Book('places')
const shadow = book.put(100, 66, -0.46, 0.31, (x, y, _c, m, i) => {
  const d = Math.hypot((x - 50) / 50, (y - 33) / 33)
  m[i] = 255 * Math.max(0, 1 - d * d) ** 2
})
const open = (file: string): PNG => PNG.sync.read(readFileSync(`${dir}/${file}.png`))
const byHeight = Object.entries(cuts)
  .filter(([, cut]) => !cut.wide)
  .map(([name, cut]) => ({ name, cut, png: open(name) }))
  .sort((a, b) => b.png.height - a.png.height)
for (const { name, cut, png } of byHeight) {
  const { width, height, data } = png
  const lit = SPILL[name]?.[0] ?? SHINES[name]
  const glow = cut.kind === 'deposits' ? ember : lit === 'warm' ? lamplight : lit === 'violet' ? blush : lit === 'cool' ? phosphor : null
  const figures = book.put(width, height, -0.5, -cut.pivot, (x, y, c, m, i) => {
    const at = (y * width + x) * 4
    const [r, g, b] = [data[at]!, data[at + 1]!, data[at + 2]!]
    c[i] = r
    c[i + 1] = g
    c[i + 2] = b
    m[i] = data[at + 3]!
    m[i + 2] = glow ? Math.max(glow(r, g, b), lit === 'cool' ? lamplight(r, g, b) : 0) : 0
  })
  book.sheets[name] = { figures, shades: shadow, ways: 1, scale: width, shadeScale: 100, pages: 0, clips: { idle: { start: 0, frames: 1 } } }
}
for (const [name, { wide }] of Object.entries(cuts)) {
  if (!wide) continue
  const figures = [0, 1, 2, 3].flatMap((quarter) => {
    const { width, height, data } = open(`${name}_${quarter}`)
    return book.put(width, height, -width / 2 / wide, -height / 2 / wide, (x, y, c, m, i) => {
      const at = (y * width + x) * 4
      for (let k = 0; k < 3; k++) c[i + k] = data[at + k]!
      m[i] = data[at + 3]!
    })
  })
  book.sheets[name] = { figures, shades: Array.from({ length: 4 }, () => shadow).flat(), ways: 4, scale: wide, shadeScale: 100, pages: 0, clips: { idle: { start: 0, frames: 1 } } }
}
book.finish()
