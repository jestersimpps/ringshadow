import * as THREE from 'three'
import type { Player } from '@sim/types'

export class FogOfWar {
  private readonly data: Uint8Array
  private readonly live: Float32Array
  readonly texture: THREE.DataTexture
  private primed = false

  constructor(private readonly size: number) {
    this.data = new Uint8Array(size * size * 2)
    this.live = new Float32Array(size * size * 2)
    this.texture = new THREE.DataTexture(this.data, size, size, THREE.RGFormat)
    this.texture.magFilter = THREE.LinearFilter
    this.texture.minFilter = THREE.LinearFilter
    this.texture.unpackAlignment = 1
  }

  update(players: readonly Player[], dt: number): void {
    const k = this.primed ? 1 - Math.exp(-dt * 7) : 1
    this.primed = true
    const { size, live, data } = this
    for (let i = 0; i < size * size; i++) {
      let visible = 0
      let explored = 0
      for (const p of players) {
        visible |= p.visible[i] as number
        explored |= p.explored[i] as number
      }
      const v = (live[i * 2] as number) + (visible - (live[i * 2] as number)) * k
      const e = (live[i * 2 + 1] as number) + (explored - (live[i * 2 + 1] as number)) * k
      live[i * 2] = v
      live[i * 2 + 1] = e
      data[i * 2] = v * 255
      data[i * 2 + 1] = e * 255
    }
    this.texture.needsUpdate = true
  }

  revealAll(): void {
    this.data.fill(255)
    this.texture.needsUpdate = true
  }
}
