import type { GameMap } from '@sim/map'
import * as THREE from 'three'

export const PITCH = 0.96
export const SIN = Math.sin(PITCH)
export const COS = Math.cos(PITCH)
export const BORDER = 10
export const HEIGHT_RANGE = 12
export const FIELD_EDGE = 2048
export const BLEED = 4

// Distances in the projected image, measured from the top left.
export const extent = (map: Pick<GameMap, 'size'>) => ({
  width: map.size + 2 * BORDER,
  height: map.size * SIN + 2 * BORDER,
})

export const fieldTexture = (texture: THREE.Texture): THREE.Texture => {
  texture.flipY = false
  texture.generateMipmaps = false
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

// Anchor each painted landmark to the map, independent of pan and zoom.
export const LANDMARKS = {
  longshadow: { name: 'orrery', x: 44, z: 86.5, elevation: 2.28, width: 30.5 },
  glasscanyon: { name: 'tide', x: 46, z: 46, elevation: 0, width: 31 },
  trivium: { name: 'cinder', x: 68, z: 72, elevation: 0, width: 36 },
  spillway: { name: 'turbine', x: 60, z: 60, elevation: 3.8, width: 23 },
  lowwater: { name: 'drydock', x: 54, z: 54, elevation: 0, width: 33 },
}

export interface FieldArt {
  tiles: readonly THREE.Texture[]
  landmark: THREE.Texture
}
