import * as THREE from 'three'
import { installModels } from '@render/models/library'
import type { ModelInfo } from '@render/models/types'

export interface Strip {
  data: Uint8Array
  size: number
  layers: number
}

export interface ArtSource {
  manifest: () => Promise<readonly ModelInfo[]>
  blob: () => Promise<ArrayBuffer>
  strip: (name: string) => Promise<Strip>
}

export interface GroundArt {
  colour: THREE.DataArrayTexture
  relief: THREE.DataArrayTexture
}

export type GroundTheme = 'dune' | 'ash' | 'rust'
export const GROUND_THEMES: readonly GroundTheme[] = ['dune', 'ash', 'rust']

export const art: { materials: { value: THREE.DataArrayTexture | null }; grounds: Map<GroundTheme, GroundArt> } = {
  materials: { value: null },
  grounds: new Map(),
}

const arrayTexture = ({ data, size, layers }: Strip, colour: boolean): THREE.DataArrayTexture => {
  const t = new THREE.DataArrayTexture(data as Uint8Array<ArrayBuffer>, size, size, layers)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = THREE.LinearFilter
  t.minFilter = THREE.LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 4
  if (colour) t.colorSpace = THREE.SRGBColorSpace
  t.needsUpdate = true
  return t
}

export const loadArt = async (source: ArtSource): Promise<void> => {
  const [manifest, blob, materials, ...strips] = await Promise.all([
    source.manifest(),
    source.blob(),
    source.strip('materials'),
    ...GROUND_THEMES.flatMap((g) => [source.strip(g), source.strip(`${g}_relief`)]),
  ])
  installModels(manifest, blob)
  art.materials.value = arrayTexture(materials, false)
  GROUND_THEMES.forEach((g, i) => art.grounds.set(g, { colour: arrayTexture(strips[i * 2] as Strip, true), relief: arrayTexture(strips[i * 2 + 1] as Strip, false) }))
}
