import type { Tint } from '@render/flat/acting'
import type { Canvas } from '@render/flat/canvas'
import type { EffectName, Spot } from '@render/flat/painter'
import type { EntityId } from '@sim/types'

export interface Stuck {
  thing: EffectName
  tint: Tint
  size: number
  additive: number
  side: number
  out: number
  high: number
  lean: number
  born: number
  span: number
  frames: number
}

const PER_BODY = 5
const MOST = 220
const FADE = 1.2
const RISE = 0.5735
const SQUASH = 0.8192

export class StuckThings {
  private readonly held = new Map<EntityId, Stuck[]>()

  constructor(private readonly on: Canvas) {}

  get count(): number {
    let total = 0
    for (const list of this.held.values()) total += list.length
    return total
  }

  add(id: EntityId, s: Stuck): void {
    const list = this.held.get(id) ?? []
    if (!list.length && this.count >= MOST) this.forgetOldest()
    list.push(s)
    if (list.length > PER_BODY) list.shift()
    this.held.set(id, list)
  }

  wear(id: EntityId, at: Spot, heading: number, order: number): void {
    const list = this.held.get(id)
    if (!list) return
    const left = list.filter((s) => this.on.clock - s.born < s.span)
    this.paint(left, at, heading, order, 1)
    if (left.length) this.held.set(id, left)
    else this.held.delete(id)
  }

  take(id: EntityId): readonly Stuck[] {
    const list = this.held.get(id) ?? []
    this.held.delete(id)
    return list
  }

  paint(list: readonly Stuck[], [x, y, z]: Spot, heading: number, order: number, fade: number): void {
    const { painter, clock } = this.on
    for (const s of list) {
      const age = clock - s.born
      const shaft = s.thing === 'quill' || s.thing === 'needle' || s.thing === 'spear' || s.thing === 'nail'
      const tremor = shaft && age < 0.38 ? 0.21 * Math.sin(age * 56) * (1 - age / 0.38) ** 2 : 0
      const angle = heading + s.side
      const [c, d] = [Math.cos(angle), Math.sin(angle)]
      const aim = Math.atan2(-s.lean * RISE + d * SQUASH, -c)
      const left = Math.min(1, (s.span - (clock - s.born)) / FADE)
      painter.effect({
        name: s.thing, frame: ((Math.floor(clock * 9 + s.side * 5) % s.frames) + s.frames) % s.frames, order: order + (d > -0.25 ? 0.06 : -0.06), x: x + c * s.out, y: y + s.high, z: z + d * s.out * 0.6,
        spin: aim + tremor, scale: s.size * (s.thing === 'nail' ? 1.38 : 1), tint: s.tint, additive: s.additive, fade: Math.max(0, left) * fade, lift: 0.7,
      })
    }
  }

  private forgetOldest(): void {
    const [first] = this.held.keys()
    if (first !== undefined) this.held.delete(first)
  }
}
