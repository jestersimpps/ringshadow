import * as THREE from 'three'
import type { BuildingId, UnitId } from '@sim/types'
import type { ModelInfo } from '@render/models/types'

export type NeutralId = 'ore0' | 'ore1' | 'ore2' | 'ore3' | 'bloom'
export type ModelId = UnitId | BuildingId | NeutralId

export interface Model {
  info: ModelInfo
  geometry: THREE.BufferGeometry
}

let models = new Map<string, Model>()

const readModel = (info: ModelInfo, blob: ArrayBuffer): Model => {
  const { vertices: n, offset } = info
  const bytes = (start: number): Uint8Array => new Uint8Array(blob, offset + n * start, n * 4)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(blob, offset, n * 3), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(blob, offset + n * 12, n * 4), 4, true))
  geometry.setAttribute('aColor', new THREE.BufferAttribute(bytes(16), 4, true))
  geometry.setAttribute('aMask', new THREE.BufferAttribute(bytes(20), 4))
  geometry.setAttribute('aBone', new THREE.BufferAttribute(bytes(24), 4))
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(blob, offset + n * 28, info.indices), 1))
  return { info, geometry }
}

export const installModels = (manifest: readonly ModelInfo[], blob: ArrayBuffer): void => {
  models = new Map(manifest.map((info) => [info.id, readModel(info, blob)]))
}

export const modelFor = (id: ModelId): Model => {
  const model = models.get(id)
  if (!model) throw new Error(`No model for ${id}`)
  return model
}

export const hasModel = (id: string): boolean => models.has(id)
