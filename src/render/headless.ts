import * as THREE from 'three'

export const neutralTexture = (r: number, g: number, b: number): THREE.DataTexture => {
  const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1, THREE.RGBAFormat)
  t.needsUpdate = true
  return t
}
