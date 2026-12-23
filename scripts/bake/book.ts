import { writeFileSync, renameSync, existsSync, unlinkSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { packCrate, PAGE_SIZE as SIZE } from '@render/flat/crate'
import { preparePage } from '@render/flat/squeeze'
import type { SheetInfo } from '@render/flat/types'

const PAD = 3
const blank = () => ({ width: SIZE, height: SIZE, data: new Uint8Array(SIZE * SIZE * 4) })

// Frames share pages across units. Every item has its own clip and pivot table.
export class Book {
  private colour = blank()
  private mask = blank()
  private page = 0
  private shelves: { x: number; y: number; h: number }[] = []
  readonly sheets: Record<string, SheetInfo> = {}
  constructor(private readonly name: string, private readonly shelfStep = 8) {}

  private save() {
    const data = packCrate(preparePage(this.colour, this.mask, true))
    writeFileSync('public/art/sprites/' + this.name + '_' + this.page + '.page.tmp', gzipSync(data, { level: 5 }))
    this.page++
    this.colour = blank()
    this.mask = blank()
    this.shelves = []
  }

  put(
    w: number,
    h: number,
    left: number,
    low: number,
    paint: (x: number, y: number, rgba: Uint8Array, mask: Uint8Array, i: number) => void,
    pad = PAD,
  ): number[] {
    const sw = w + 2 * pad,
      sh = h + 2 * pad
    if (sw > SIZE || sh > SIZE) throw new Error('Sprite too large')
    let shelf = this.shelves.filter((s) => s.h >= sh && s.x + sw <= SIZE).sort((a, b) => a.h - b.h)[0]
    if (!shelf) {
      let y = this.shelves.reduce((n, s) => n + s.h, 0)
      if (y + sh > SIZE) {
        this.save()
        y = 0
      }
      shelf = { x: 0, y, h: Math.min(SIZE - y, Math.ceil(sh / this.shelfStep) * this.shelfStep) }
      this.shelves.push(shelf)
    }
    const u = shelf.x + pad,
      v = shelf.y + pad
    shelf.x += sw
    for (let y = -pad; y < h + pad; y++)
      for (let x = -pad; x < w + pad; x++) {
        const i = ((v + y) * SIZE + u + x) * 4
        paint(Math.max(0, Math.min(w - 1, x)), Math.max(0, Math.min(h - 1, y)), this.colour.data, this.mask.data, i)
        if (x < 0 || y < 0 || x >= w || y >= h) this.mask.data[i] = 0
      }
    return [this.page, u, v, w, h, left, low]
  }

  finish(single?: string) {
    this.save()
    // Keep the previous atlas usable throughout a lengthy offline bake.
    const path = (i: number) => 'public/art/sprites/' + this.name + '_' + i + '.page'
    for (let i = 0; i < this.page; i++) renameSync(path(i) + '.tmp', path(i))
    for (let i = this.page; existsSync(path(i)); i++) unlinkSync(path(i))
    for (const s of Object.values(this.sheets)) s.pages = this.page
    writeFileSync('public/art/sprites/' + this.name + '.json', JSON.stringify(single ? this.sheets[single] : { pages: this.page, sheets: this.sheets }))
    console.log(this.name, Object.keys(this.sheets).length, 'sheets', this.page, 'pages')
  }
}
