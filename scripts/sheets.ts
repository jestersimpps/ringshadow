import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { openCrate } from '@render/flat/crate'
import type { SheetInfo, SheetSource } from '@render/flat/types'
import { execFileSync } from 'node:child_process'
import * as THREE from 'three'
import { PNG } from 'pngjs'
import { fieldTexture, FIELD_EDGE, LANDMARKS, type FieldArt } from '@render/flat/field'
import { canSqueeze, loadAtlas, MATCH_SHEETS } from '@render/flat/atlas'
import type { MapId } from '@sim/map'

export const diskSheets = (base = 'public/art/sprites'): SheetSource => ({
  info: async (name) => JSON.parse(readFileSync(`${base}/${name}.json`, 'utf8')) as SheetInfo,
  page: async (name, page, squeezed, mip) => openCrate(gunzipSync(readFileSync(`${base}/${name}_${page}.page`)), squeezed, mip),
})

export const diskField = (id: MapId): FieldArt => {
  const { data, width, height } = PNG.sync.read(readFileSync('public/art/fields/' + LANDMARKS[id].name + '.png'))
  const landmark = fieldTexture(new THREE.DataTexture(data, width, height))
  const tiles = [0, 1, 2, 3].map((i) => {
    const pixels = execFileSync('magick', [`public/art/fields/${id}-${i}.webp`, '-depth', '8', 'rgba:-'], { maxBuffer: 20 << 20 })
    return fieldTexture(new THREE.DataTexture(pixels, FIELD_EDGE, FIELD_EDGE))
  })
  return { landmark, tiles }
}

export const diskMatch = async (renderer: THREE.WebGLRenderer, id: MapId) => ({
  atlas: await loadAtlas(diskSheets(), MATCH_SHEETS, canSqueeze(renderer)),
  field: diskField(id),
})
