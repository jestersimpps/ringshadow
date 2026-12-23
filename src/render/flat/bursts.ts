import type { Tint } from '@render/flat/acting'
import { LAYER, WHITE, type EffectName, type Painter } from '@render/flat/painter'

export type Priority = 'clear' | 'detail'

export interface BurstSpec {
  name: EffectName
  x: number
  y: number
  z: number
  span: number
  scale: number
  spin?: number
  tint?: Tint
  additive?: number
  fade?: number
  priority?: Priority
  delay?: number
  drift?: readonly [number, number, number]
  gravity?: number
  whirl?: number
  ahead?: number
  grow?: number
  stretch?: number
}

interface Burst extends Required<Omit<BurstSpec, 'drift' | 'delay' | 'priority'>> {
  age: number
  vx: number
  vy: number
  vz: number
  floor: number
}

const LIMIT: Record<Priority, number> = { clear: 480, detail: 200 }
const LEAN_DETAIL = 50
const SLOW_FRAME = 1 / 42
const FLOORED: ReadonlySet<EffectName> = new Set(['scorch', 'stain', 'ring', 'net', 'ticks', 'wave'])
const MARKS: ReadonlySet<EffectName> = new Set(['ring', 'net', 'ticks', 'wave'])
const LOOPING: ReadonlySet<EffectName> = new Set(['scrap', 'flame', 'shard', 'crackle', 'mote', 'glob'])

export class Bursts {
  private readonly lists: Record<Priority, Burst[]> = { clear: [], detail: [] }
  private pace = 1 / 60

  get count(): number {
    return this.lists.clear.length + this.lists.detail.length
  }

  get detailLimit(): number {
    return this.pace > SLOW_FRAME ? LEAN_DETAIL : LIMIT.detail
  }

  add(s: BurstSpec): void {
    const list = this.lists[s.priority ?? 'clear']
    const limit = s.priority === 'detail' ? this.detailLimit : LIMIT.clear
    if (list.length >= limit) list.splice(0, list.length - limit + 1)
    const [vx, vy, vz] = s.drift ?? [0, 0, 0]
    list.push({
      name: s.name, x: s.x, y: s.y, z: s.z, span: s.span, scale: s.scale, spin: s.spin ?? 0, tint: s.tint ?? WHITE, additive: s.additive ?? 0, fade: s.fade ?? 1,
      gravity: s.gravity ?? 0, whirl: s.whirl ?? 0, ahead: s.ahead ?? 0.6, grow: s.grow ?? 1, stretch: s.stretch ?? 1, age: -(s.delay ?? 0), vx, vy, vz, floor: s.y,
    })
  }

  draw(painter: Painter, dt: number, inView: (x: number, y: number, z: number) => boolean): void {
    if (dt > 0) this.pace += (Math.min(0.1, dt) - this.pace) * 0.05
    for (const priority of ['clear', 'detail'] as const) {
      const list = this.lists[priority]
      for (const b of list) {
        if (b.age >= 0 && inView(b.x, b.y, b.z)) this.paint(painter, b)
        this.move(b, dt)
      }
      this.lists[priority] = list.filter((b) => b.age < b.span)
    }
  }

  private paint(painter: Painter, b: Burst): void {
    const frames = painter.frames(b.name)
    const k = b.age / b.span
    const flat = FLOORED.has(b.name)
    const loops = LOOPING.has(b.name)
    const frame = loops ? Math.floor(b.age * 14 + Math.abs(b.floor) * 9) % frames : flat ? Math.floor(Math.abs(b.x * 7 + b.z * 13)) % frames : Math.min(frames - 1, Math.floor(k * frames))
    const fade = flat ? b.fade * Math.min(1, (1 - k) * 4) : loops ? b.fade * Math.min(1, (1 - k) * 9) : b.fade
    painter.effect({ name: b.name, frame, order: flat ? (MARKS.has(b.name) ? LAYER.mark : LAYER.scorch) + b.z : b.z + b.ahead, x: b.x, y: b.y, z: b.z, spin: b.spin, scale: b.scale * (1 + (b.grow - 1) * (1 - (1 - k) ** 2)), stretch: b.stretch, tint: b.tint, additive: b.additive, fade, lift: flat ? 0.1 : 0.7 })
  }

  private move(b: Burst, dt: number): void {
    b.age += dt
    if (b.age < 0) return
    b.x += b.vx * dt
    b.y += b.vy * dt
    b.z += b.vz * dt
    b.spin += b.whirl * dt
    b.vy -= b.gravity * dt
    if (!b.gravity || b.y > b.floor - 0.4 || b.vy > 0) return
    b.y = b.floor - 0.4
    b.vy *= -0.3
    b.vx *= 0.5
    b.vz *= 0.5
    b.whirl *= 0.4
  }
}
