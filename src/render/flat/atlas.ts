import * as THREE from 'three'
import type { Level, SheetInfo, SheetSource } from '@render/flat/types'

export interface Sheet {
  info: SheetInfo
  firstPage: number
}

export interface Atlas {
  colour: THREE.Texture
  marks: THREE.Texture
  pageSize: number
  sheets: ReadonlyMap<string, Sheet>
  bytes: number
}

export const MATCH_SHEETS = ['company', 'scenery', 'places', 'effects', 'sites']

// Allocate each layer array once. Release the worker's page as soon as it is copied.
const append = (dest: Level[], levels: Level[], index: number, count: number): void => {
  for (const [k, level] of levels.entries()) {
    const length = level.data.length
    const target = (dest[k] ??= { ...level, data: new Uint8Array(length * count) })
    target.data.set(level.data, index * length)
  }
}

const arrayTexture = (levels: Level[], depth: number, format: THREE.CompressedPixelFormat | null): THREE.Texture => {
  const { data, width, height } = levels[0] as Level
  const t =
    format === null
      ? new THREE.DataArrayTexture(data as Uint8Array<ArrayBuffer>, width, height, depth)
      : new THREE.CompressedArrayTexture(levels as never, width, height, depth, format)
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = format === null
  t.needsUpdate = true
  return t
}

export const canSqueeze = (renderer: THREE.WebGLRenderer): boolean => renderer.extensions.has('WEBGL_compressed_texture_s3tc')

export const loadAtlas = async (
  source: SheetSource,
  names: readonly string[],
  squeezed: boolean,
  progress?: (done: number, total: number) => void,
): Promise<Atlas> => {
  const infos = await Promise.all(names.map((n) => source.info(n)))
  const sheets = new Map<string, Sheet>()
  const pages: { name: string; page: number }[] = []
  infos.forEach((info, i) => {
    const name = names[i]!
    const firstPage = pages.length
    const entries = 'sheets' in info ? info.sheets : { [name]: info }
    for (const [id, sheet] of Object.entries(entries)) sheets.set(id, { info: sheet, firstPage })
    for (let page = 0; page < info.pages; page++) pages.push({ name, page })
  })
  // Devices without S3TC expand both channels to RGBA. Limit their working set.
  const mip = !squeezed && pages.length > 12 ? 1 : 0
  const colour: Level[] = []
  const marks: Level[] = []
  let next = 0
  let done = 0
  const load = async (): Promise<void> => {
    while (next < pages.length) {
      const index = next++
      const { name, page } = pages[index]!
      const data = await source.page(name, page, squeezed, mip)
      append(colour, data.colour, index, pages.length)
      append(marks, data.marks, index, pages.length)
      progress?.(++done, pages.length)
    }
  }
  await Promise.all(Array.from({ length: 4 }, load))
  return {
    colour: arrayTexture(colour, pages.length, squeezed ? THREE.RGBA_S3TC_DXT5_Format : null),
    marks: arrayTexture(marks, pages.length, squeezed ? THREE.RGB_S3TC_DXT1_Format : null),
    pageSize: (colour[0] as Level).width << mip,
    sheets,
    bytes: [...colour, ...marks].reduce((sum, l) => sum + l.data.length, 0),
  }
}
