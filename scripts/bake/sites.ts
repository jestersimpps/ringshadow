// All redesigned buildings share one book, so a match loads them together.
import { existsSync } from 'node:fs'
import { unsqueeze } from '@render/flat/squeeze'
import { BUILDINGS } from '@sim/factions'
import { diskSheets } from '../sheets'
import { Book } from './book'

const PACKED = 'public/art/sprites'
const STRIDE = 7
const source = diskSheets(PACKED)
const book = new Book('sites')
const names = Object.keys(BUILDINGS)
  .flatMap((id) => [id, `${id}_top`])
  .filter((name) => existsSync(`${PACKED}/${name}.json`))

for (const name of names) {
  const info = await source.info(name)
  if ('sheets' in info) throw new Error('Expected a single sheet')
  const sheet = { ...info, figures: [] as number[], shades: [] as number[] }
  book.sheets[name] = sheet
  for (let page = 0; page < info.pages; page++) {
    const packed = await source.page(name, page, true)
    const colour = unsqueeze(packed.colour[0]!, true)
    const marks = unsqueeze(packed.marks[0]!, false)
    for (const rows of ['figures', 'shades'] as const) {
      const placed = info[rows]
      for (let i = 0; i < placed.length; i += STRIDE) {
        if (placed[i] !== page) continue
        const [, u, v, w, h, left, low] = placed.slice(i, i + STRIDE) as [number, number, number, number, number, number, number]
        const rect = book.put(w, h, left, low, (x, y, c, m, k) => {
          const at = ((v + y) * colour.width + u + x) * 4
          const mask = (((v + y) >> 1) * marks.width + ((u + x) >> 1)) * 4
          for (let channel = 0; channel < 3; channel++) c[k + channel] = colour.data[at + channel]!
          m[k] = colour.data[at + 3]!
          m[k + 1] = marks.data[mask]!
          m[k + 2] = marks.data[mask + 1]!
        })
        rect.forEach((value, k) => (sheet[rows][i + k] = value))
      }
    }
  }
}
book.finish()
