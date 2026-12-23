import { unsqueeze } from '@render/flat/squeeze'
import type { Level, PageData } from '@render/flat/types'

export const PAGE_SIZE = 2048
const LEVELS = 3
const COLOUR_FIELDS = [2, 6, 4, 4]
const MARK_FIELDS = [4, 4]

const strideOf = (fields: readonly number[]): number => fields.reduce((a, b) => a + b, 0)

const sizeOf = (side: number, fields: readonly number[]): number => (side / 4) ** 2 * strideOf(fields)

const shuffle = (from: Uint8Array, to: Uint8Array, at: number, fields: readonly number[], length: number, opening: boolean): void => {
  const stride = strideOf(fields)
  const blocks = length / stride
  let plane = at
  let offset = 0
  for (const width of fields) {
    for (let k = 0; k < width; k++) {
      for (let b = 0, inside = offset + k; b < blocks; b++, inside += stride) {
        if (opening) to[inside] = from[plane + b] as number
        else to[plane + b] = from[inside] as number
      }
      plane += blocks
    }
    offset += width
  }
}

const layout = [
  ...Array.from({ length: LEVELS }, (_, i) => ({ side: PAGE_SIZE >> i, fields: COLOUR_FIELDS })),
  ...Array.from({ length: LEVELS }, (_, i) => ({ side: PAGE_SIZE >> (i + 1), fields: MARK_FIELDS })),
]

export const packCrate = ({ colour, marks }: PageData): Uint8Array => {
  const out = new Uint8Array(layout.reduce((sum, l) => sum + sizeOf(l.side, l.fields), 0))
  let at = 0
  ;[...colour, ...marks].forEach((level, i) => {
    const { fields } = layout[i] as (typeof layout)[number]
    shuffle(level.data, out, at, fields, level.data.length, false)
    at += level.data.length
  })
  return out
}

export const openCrate = (bytes: Uint8Array, squeezed: boolean, mip = 0): PageData => {
  let at = 0
  const levels = layout.map(({ side, fields }): Level => {
    const data = new Uint8Array(sizeOf(side, fields))
    shuffle(bytes, data, at, fields, data.length, true)
    at += data.length
    return { data, width: side, height: side }
  })
  const [colour, marks] = [levels.slice(0, LEVELS), levels.slice(LEVELS)]
  return squeezed ? { colour, marks } : { colour: [unsqueeze(colour[mip] as Level, true)], marks: [unsqueeze(marks[mip] as Level, false)] }
}
