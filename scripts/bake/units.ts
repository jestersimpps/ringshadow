// Keep the full set of travelling poses at the match's usual half resolution.
// Store shared views (including the eight death angles) only once. Packing
// tallest first lets the extra facings fit without extra texture layers.
import { ROLES } from '@render/flat/acting'
import { auger, mantle, paintCell, readPlate, trimShadow } from './finish'
import { DRILL_POSES } from '@render/flat/work'
import type { SheetInfo } from '@render/flat/types'
import { readFileSync } from 'node:fs'
import { Book } from './book'

interface Tile {
  shade: boolean
  w: number
  h: number
  left: number
  low: number
  pixels: Uint8Array
  rows: number[]
  offsets: number[]
}

export const companyNames = [...Object.keys(ROLES), 'lighthouse_top']

// The proving ground streams individual full-size sheets. Matches share
// one compact book. Both must sample the same tool and shoulder sockets.
export function bakeUnits(single?: string) {
  const divisor = single ? 1 : 2
  const book = new Book(single ?? 'company', 1)
  const tiles: Tile[] = []
  for (const name of single ? [single] : companyNames) {
    const info: SheetInfo = JSON.parse(readFileSync('art/packed/' + name + '.json', 'utf8'))
    const sheet = {
      ...info,
      runShadeWays: single ? undefined : info.ways / 2,
      scale: info.scale / divisor,
      shadeScale: info.shadeScale / divisor,
      figures: [] as number[],
      shades: [] as number[],
    }
    book.sheets[name] = sheet
    const work = name === 'sapper' ? Object.values(info.clips).reduce((n, c) => Math.max(n, c.start + c.frames), 0) : 0
    if (work) sheet.clips = { ...info.clips, work: { start: work, frames: DRILL_POSES.length } }
    for (let page = 0; page < info.pages; page++) {
      const col = readPlate(name, page, false, divisor)
      const marks = readPlate(name, page, true, divisor)
      for (const key of ['figures', 'shades'] as const) {
        const src = info[key]
        const shared = new Map<number, Tile>()
        for (const [clip, span] of Object.entries(info.clips)) {
          const every = single || clip === 'death' || (clip === 'run' && key === 'figures')
          for (let i = span.start * info.ways; i < (span.start + span.frames) * info.ways; i++) {
            // Other clips and ground shadows keep their original twelve angles.
            const cell = every || !(i & 1) ? i : (i + 1) % info.ways === 0 ? i + 1 - info.ways : i + 1
            const at = cell * 7
            if (src[at] !== page) continue
            const u = src[at + 1] / divisor,
              v = src[at + 2] / divisor
            const address = v * (2048 / divisor) + u
            let tile = shared.get(address)
            if (!tile) {
              const w = Math.ceil(src[at + 3] / divisor),
                h = Math.ceil(src[at + 4] / divisor)
              const pixels = new Uint8Array(w * h * 6)
              tile = { shade: key === 'shades', w, h, left: src[at + 5], low: src[at + 6], pixels, rows: sheet[key], offsets: [] }
              paintCell(name, col, marks, tile, u, v, key === 'shades', 2048 / divisor)
              const angle = ((cell % info.ways) * Math.PI * 2) / info.ways
              const pose = Math.floor(cell / info.ways) - span.start
              if (key === 'figures') mantle(name, tile, sheet.scale, angle, clip, pose)
              else if (!single) trimShadow(tile, sheet.shadeScale)
              if (key === 'figures' && name === 'sapper' && (clip === 'run' || clip === 'idle'))
                auger(tile, sheet.scale, angle, pose, clip === 'run' ? pose / span.frames : 0, clip)
              shared.set(address, tile)
              tiles.push(tile)
            }
            tile.offsets.push(i * 7)
            if (work && clip === 'attack') {
              const pose = Math.floor(i / info.ways) - span.start
              for (const [step, frame] of DRILL_POSES.entries()) {
                if (pose !== frame) continue
                const offset = (work + step) * info.ways + (i % info.ways)
                if (key === 'shades') tile.offsets.push(offset * 7)
                else if (!(i & 1)) {
                  const previousWay = ((i % info.ways) + info.ways - 1) % info.ways
                  const drill = {
                    ...tile,
                    pixels: tile.pixels.slice(),
                    offsets: [offset * 7, ((work + step) * info.ways + previousWay) * 7],
                  }
                  auger(drill, sheet.scale, ((i % info.ways) * Math.PI * 2) / info.ways, frame, (step * 3) / DRILL_POSES.length)
                  tiles.push(drill)
                }
              }
            }
          }
        }
      }
    }
    console.log(name)
  }

  tiles.sort((a, b) => b.h - a.h || b.w - a.w)
  for (const { shade, w, h, left, low, pixels, rows, offsets } of tiles) {
    const rect = book.put(
      w,
      h,
      left,
      low,
      (x, y, colour, mask, k) => {
        const at = (y * w + x) * 6
        for (let j = 0; j < 3; j++) {
          colour[k + j] = pixels[at + j]
          mask[k + j] = pixels[at + j + 3]
        }
      },
      shade ? 2 : undefined,
    ) // Soft shadows need less edge padding.
    for (const offset of offsets)
      rect.forEach((value, i) => {
        rows[offset + i] = value
      })
  }
  book.finish(single)
}
