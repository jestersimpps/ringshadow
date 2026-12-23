import { isFlesh, ROLES, type Tint } from '@render/flat/acting'
import { unsqueeze } from '@render/flat/squeeze'
import type { Level } from '@render/flat/types'
import { diskSheets } from '../sheets'
import type { Book } from './book'

// Fill the empty part of the last scenery shelf beside the two tall light masks.
// Draw broken bodies once offline. Each costs a single ordinary sprite in battle.
// Front-line infantry use the top strip at close-up resolution.
const FRONT = ['linesman', 'skitter', 'glaive']
const LARGE = 122,
  SMALL = 74,
  GAP = 3,
  WAYS = 4,
  COLUMNS = 20,
  ROWS = 5
const SIZE = SMALL * COLUMNS,
  HEIGHT = LARGE + SMALL * ROWS
const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)))
const noise = (x: number, y: number) => {
  const a = Math.sin(x * 73.71 + y * 42.13) * 9313
  return a - Math.floor(a)
}
interface Source {
  colour: Level
  marks: Level
}
export async function addRemains(book: Book) {
  const source = diskSheets()
  const pixels = new Uint8Array(SIZE * HEIGHT * 6)
  const rects: number[][] = []
  let small = 0
  for (const [name, role] of Object.entries(ROLES)) {
    if (!isFlesh(role)) continue
    const front = FRONT.indexOf(name)
    const edge = (front >= 0 ? LARGE : SMALL) - 2 * GAP
    const info = await source.info(name)
    if ('sheets' in info) throw Error(name)
    const clip = info.clips.death!
    const figures: number[] = []
    rects.push(figures)
    const frames = Array.from({ length: WAYS }, (_, i) => ((clip.start + clip.frames - 1) * info.ways + (i * info.ways) / WAYS) * 7)
    const src = info.figures
    const scale = (edge - 14) / Math.max(...frames.flatMap((i) => [src[i + 3]!, src[i + 4]!]))
    let last = -1,
      input: Source | undefined
    for (const [way, i] of frames.entries()) {
      const [page, u, v, w, h, left, low] = src.slice(i, i + 7)
      if (!input || last !== page) {
        const packed = await source.page(name, page, true)
        input = { colour: unsqueeze(packed.colour[0], true), marks: unsqueeze(packed.marks[0], false) }
        last = page
      }
      const x0 = (front >= 0 ? (front * WAYS + way) * LARGE : (small % COLUMNS) * SMALL) + GAP
      const y0 = (front >= 0 ? 0 : LARGE + Math.floor(small / COLUMNS) * SMALL) + GAP
      const width = Math.ceil(w * scale) + 14,
        height = Math.ceil(h * scale) + 14
      const px = scale * info.scale
      figures.push(0, x0, y0, width, height, left - 7 / px, low - 7 / px)
      fracture(input, pixels, x0, y0, u, v, width, height, scale, role.blood, rects.length * WAYS + way, w, h)
      if (front < 0) small++
    }
    book.sheets['remains_' + name] = {
      figures,
      shades: [],
      ways: WAYS,
      scale: scale * info.scale,
      shadeScale: 1,
      pages: 0,
      clips: { death: { start: 0, frames: 1 } },
    }
  }
  if (small > COLUMNS * ROWS || FRONT.length * WAYS * LARGE > SIZE) throw Error('Remains shelf is full')
  const [page, u, v] = book.put(SIZE, HEIGHT, 0, 0, (x, y, c, m, k) => {
    const p = (y * SIZE + x) * 6
    for (let j = 0; j < 3; j++) {
      c[k + j] = pixels[p + j]
      m[k + j] = pixels[p + j + 3]
    }
  })
  for (const r of rects)
    for (let k = 0; k < r.length; k += 7) {
      r[k] = page
      r[k + 1] += u
      r[k + 2] += v
    }
}

function fracture(
  { colour, marks }: Source,
  pixels: Uint8Array,
  x0: number,
  y0: number,
  u: number,
  v: number,
  w: number,
  h: number,
  scale: number,
  blood: Tint,
  seed: number,
  srcW: number,
  srcH: number,
) {
  const skew = noise(seed, 6) - 0.5
  const a = (h > w ? Math.PI / 2 : 0) + skew * 1.1
  const c = Math.cos(a),
    s = Math.sin(a)
  const width = 1.5 + noise(seed, 23) * 2.3
  const shift = skew * 9
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const dx = x - w / 2,
        dy = y - h / 2
      const along = dx * c + dy * s - shift,
        across = dy * c - dx * s
      const grit = noise(x + seed, y)
      const tear = along + 1.6 * Math.sin(across * 0.53 + seed) + 0.95 * Math.sin(across * 1.4) + grit * 1.7 - 0.85
      const edge = Math.abs(tear) - width
      if (edge < 0) continue
      const side = Math.sign(tear)
      const gap = side * width
      const sx = (x - 7 - gap * c + side * dy * 0.08) / scale
      const sy = (y - 7 - gap * s - side * dx * 0.08) / scale
      if (sx < 0 || sy < 0 || sx >= srcW || sy >= srcH) continue
      const ix = Math.floor(u + sx),
        iy = Math.floor(v + sy)
      const at = (iy * colour.width + ix) * 4
      const mask = ((iy >> 1) * marks.width + (ix >> 1)) * 4
      const out = ((y0 + y) * SIZE + x0 + x) * 6
      const alpha = colour.data[at + 3]
      if (alpha < 8) continue
      const cut = Math.max(0, 1 - edge / (3 + grit * 5))
      const wet = (0.48 + grit * 0.85 + (edge < 1.3 ? 0.5 : 0)) * 255
      const bone = edge < 1.5 && grit > 0.81
      for (let j = 0; j < 3; j++) {
        const exposed = bone ? [223, 188, 144][j] : blood[j] * wet
        pixels[out + j] = clamp(colour.data[at + j] * (1 - cut) + exposed * cut)
      }
      pixels[out + 3] = alpha
      pixels[out + 4] = clamp(marks.data[mask] * (1 - cut))
    }
}
