import { DRILL_POSES } from './work'
import * as THREE from 'three'
import mounts from '@render/flat/lamp-mounts.json'
import type { Card, CardBatch } from '@render/flat/cards'
import type { SheetInfo } from '@render/flat/types'
import { viewSlot, type Effect, type Figure } from '@render/flat/painter'
import type { MapId } from '@sim/map'
import { LANDMARKS, SIN } from '@render/flat/field'
import { GIANTS, SPILL } from '@render/flat/places'
import type { Building, UnitId } from '@sim/types'

const SOCKETS: Partial<Record<UnitId, Record<string, number[]>>> = mounts
const TAU = Math.PI * 2
const RES = 2
const BEAMS: Partial<Record<UnitId, number>> = {
  sapper: 2.8, torchbearer: 3.2, longlight: 4.7, kestrel: 4.5, lighthouse: 5.2,
  wirehound: 3.1, dustrunner: 3.8, skyhook: 3.1, slagbarge: 4.6,
}

// Shared by the ground and the sprite batch. R is firelight, G is blue-green
// spill, B is violet and A holds contact shadows. Take the brightest source
// per channel to keep converging squads from bleaching out the terrain.
const WARM = 0, COOL = 1, VIOLET = 2, SHADE = 3
const CHANNEL = { warm: WARM, cool: COOL, violet: VIOLET } as const
const CASTS = new Set(['lace','spire','cap','palm','jungle','crag','arch','tenement','factory','clocktower'])
export const castsShadow = (id: string) => CASTS.has(id) || GIANTS.has(id)

// The brightest detail in each facade, measured in sprite widths from its foot.
export const windows: Record<string, { x: number, up: number }> = {
  factory: { x: .08, up: .1 }, clocktower: { x: 0, up: .4 }, tenement: { x: 0, up: .08 },
}
export const litWindow = (id: string, x: number, z: number) => id !== 'tenement' || (x + 2 * z) % 4 < 1

// Normalized positions in the three painted landmarks, from top left.
const FEATURES: Record<MapId, [number, number, number, number, number][]> = {
  longshadow: [[.235,.17, WARM, 3, 194], [.1,.88, WARM, 3, 190], [.27,.96, VIOLET, 2.5, 95], [.83,.86, COOL, 3.3, 84], [.86,.25, COOL, 3, 85]],
  glasscanyon: [[.27,.86, COOL, 3.7, 86], [.75,.08, COOL, 3.5, 68], [.22,.3, WARM, 2.8, 92], [.09,.46, WARM, 2.5, 88]],
  spillway: [[.19,.5, WARM, 2, 95], [.81,.5, WARM, 2, 95], [.5,.5, COOL, 3.4, 76]],
  lowwater: [[.045,.19, WARM, 3.2, 180], [.07,.74, WARM, 3.2, 180], [.585,.1, WARM, 2.6, 130], [.9,.24, WARM, 2.6, 130], [.8,.88, COOL, 3.4, 84]],
  trivium: [[.05,.12, WARM, 4.4, 150], [.885,.85, WARM, 2.6, 170]],
}

export class Lanterns {
  readonly texture: THREE.DataTexture
  private readonly side: number
  private readonly pixels: Uint8Array
  private readonly base: Uint8Array
  private active = false
  private flashes = 0
  private readonly halo: Card = {
    order: 0, x: 0, y: 0, z: 0, spin: 0, left: 0, low: 0, wide: 1, tall: 1,
    page: -1, u: 0, v: 0, du: 1, dv: 1, tint: [0.23, 0.095, 0.02], flash: 0, glow: 0, fade: 1,
    additive: 1, tone: 1, lift: 0, bendX: 0, bendZ: 0, figure: false,
  }

  constructor(readonly size: number) {
    this.side = size * RES
    this.pixels = new Uint8Array(4 * this.side ** 2)
    this.base = new Uint8Array(this.pixels.length)
    this.texture = new THREE.DataTexture(this.pixels, this.side, this.side, THREE.RGBAFormat)
    this.texture.minFilter = this.texture.magFilter = THREE.LinearFilter
    this.texture.needsUpdate = true
  }

  begin() {
    this.flashes = 0
    if (!this.active) return
    this.pixels.set(this.base)
    this.texture.needsUpdate = true
    this.active = false
  }

  private pool(x: number, z: number, dx: number, dz: number, length: number, width: number, strength: number, channel = WARM) {
    if (!this.active) {
      this.active = true
      this.texture.needsUpdate = true
    }
    const n = this.side
    const cx = x * RES - 0.5, cz = z * RES - 0.5
    const rx = length * RES, ry = width * RES
    const left = Math.max(0, Math.ceil(cx - rx)), right = Math.min(n - 1, Math.floor(cx + rx))
    const top = Math.max(0, Math.ceil(cz - rx)), bottom = Math.min(n - 1, Math.floor(cz + rx))
    const xx = dx / rx, xz = dz / rx, zx = -dz / ry, zz = dx / ry
    for (let j = top; j <= bottom; j++) {
      let a = (left - cx) * xx + (j - cz) * xz
      let b = (left - cx) * zx + (j - cz) * zz
      let p = 4 * (j * n + left) + channel
      for (let i = left; i <= right; i++, p += 4, a += xx, b += zx) {
        const k = 1 - a * a - b * b
        if (k > 0 && strength * k * k > this.pixels[p]) this.pixels[p] = strength * k * k
      }
    }
  }

  // Static scenery is baked once, so trees and city lights cost no per-frame stamps.
  bake(map: MapId, props: readonly {id: string, x: number, z: number, scale: number}[]) {
    this.pixels.fill(0)
    const site = LANDMARKS[map]
    for (const [u, v, channel, radius, power] of FEATURES[map]) {
      const x = site.x + (u - 0.5) * site.width
      const z = site.z + (v - 0.5) * site.width * (9 / 16) / SIN
      this.pool(x, z, 1, 0, radius, radius, power, channel)
    }
    for (const {id, x, z, scale: s} of props) {
      const spill = SPILL[id]
      if (spill) this.pool(x - s * .08, z + s * .34, 1, 0, s * .86 + .5, s * .62 + .4, spill[1], CHANNEL[spill[0]])
      if (!castsShadow(id)) continue
      this.pool(x, z, 1, 0, s * .49, s * .3, 225, SHADE)
      if (id === 'lace') this.pool(x, z, 1, 0, s * .97, s * .78, 145, COOL)
      if (id === 'cap') this.pool(x, z, 1, 0, s * .88, s * .76, 182, VIOLET)
      if (id === 'spire') this.pool(x, z, 1, 0, s * .55, s * .55, 74, COOL)
      if (id === 'palm' || id === 'jungle') {
        // Light breaks through the canopy on the sunward side.
        this.pool(x - s * .38, z + s * .29, .8, -.6, s * .91, s * .41, 98)
        this.pool(x + s * .25, z - s * .15, 1, 0, s * .82, s * .66, 52, COOL)
      }
      const window = windows[id]
      if (window && litWindow(id, x, z)) {
        this.pool(x + s * window.x, z + s * .24, .45, .893, s * .69, s * .41, id === 'factory' ? 221 : 162)
      }
    }
    this.base.set(this.pixels)
    this.active = false
  }

  building(b: Building, clock: number, time: number) {
    const s = b.def.size
    this.pool(b.x, b.y, 1, 0, s * .76, s * .60, 211 * b.progress, SHADE)
    if (b.offUntil > time || b.progress < 1) return
    const channel = b.def.faction === 'lamplighter' ? WARM : b.def.faction === 'keth' ? COOL : VIOLET
    const work = b.queue.length > 0
    const power = (work ? 210 : 157) + (work ? 14 : 6) * Math.sin(clock * (work ? 5 : 2) + b.id)
    this.pool(b.x, b.y + s * .45, 1, 0, s * 1.12, s * .81, power, channel)
    if (b.def.id === 'landing') {
      // The conveyor runs straight out of the painted bay.
      this.pool(b.x, b.y + s * .58, 0, 1, s * .5, s * .27, 232)
    }
  }

  vent(x: number, z: number, pulse: number) {
    this.pool(x, z, 1, 0, 3.3, 3.3, 170 + 18 * pulse, COOL)
  }

  sweep(x: number, z: number, angle: number, reach: number) {
    const dx = Math.cos(angle), dz = Math.sin(angle)
    this.pool(x + dx * reach * .58, z + dz * reach * .58, dx, dz, reach * .54, reach * .22, 250)
  }

  illuminate(e: Effect) {
    if (this.flashes >= 24 || e.fade < .08) return
    const blast = e.name === 'boom'
    const cold = e.name === 'crackle'
    if (!blast && !cold && e.name !== 'flash' && e.name !== 'flame') return
    this.flashes++
    const radius = Math.max(1.2, Math.min(4.5, e.scale * (blast ? 3.1 : 2.2)))
    const energy = blast ? 245 / (1 + e.frame * .38) : e.name === 'flash' ? 174 : 133
    this.pool(e.x, e.z, 1, 0, radius, radius, energy * Math.min(1, e.fade), cold ? COOL : WARM)
  }

  carry(cards: CardBatch, id: UnitId, f: Omit<Figure, 'sheet'>, info: SheetInfo, clock: number, seed: number) {
    const mining = id === 'sapper' && f.clip === 'work'
    const path = SOCKETS[id]?.[mining ? 'attack' : f.clip]
    if (!path?.length || f.fade <= 0) return
    const i = Math.max(0, Math.min(path.length - 3, 3 * (mining ? DRILL_POSES[Math.floor(f.frame)] : Math.floor(f.frame))))
    const facing = f.pivotHeight ? f.heading : viewSlot(info, f.clip, f.heading) * TAU / info.ways
    const cos = Math.cos(facing), sin = Math.sin(facing)
    const forward = path[i] * f.scale, aside = path[i + 1] * f.scale
    const height = path[i + 2] * f.scale
    const x = f.x + cos * forward + sin * aside
    const z = f.z + sin * forward - cos * aside
    const twin = id === 'longlight' || id === 'slagbarge'
    const reach = BEAMS[id] ?? 0
    const power = f.fade * (0.96 + 0.04 * Math.sin(8 * clock + seed * 31))
    const radius = id === 'lighthouse' ? 3.7 : reach ? 1.85 : 2.65
    this.pool(x, z, 1, 0, radius, radius, power * (reach ? 160 : 235))
    if (reach) {
      const dx = Math.cos(f.heading), dz = Math.sin(f.heading)
      this.pool(x - (twin ? sin * aside : 0) + dx * reach * 0.44, z + (twin ? cos * aside : 0) + dz * reach * 0.44,
        dx, dz, reach * 0.65, reach * 0.34, 235 * power)
    }
    const c = this.halo
    const span = (id === 'lighthouse' ? 2.1 : reach ? 1.08 : 1.36) * f.scale
    c.left = c.low = -span / 2
    c.wide = c.tall = span
    c.x = x
    c.z = z
    c.y = f.y + height
    c.order = f.order + (z < f.z - 0.16 && id !== 'lighthouse' ? -0.025 : 0.025)
    c.fade = power
    cards.add(c)
    if (twin) {
      c.x -= 2 * sin * aside
      c.z += 2 * cos * aside
      c.order = f.order + (c.z < f.z - 0.16 ? -0.025 : 0.025)
      cards.add(c)
    }
  }
}
