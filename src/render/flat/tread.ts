import { isFlesh, type Role } from '@render/flat/acting'
import type { Blood } from '@render/flat/blood'
import { DUST, SOIL, type Canvas } from '@render/flat/canvas'
import { COS, SIN } from '@render/flat/field'
import footfalls from '@render/flat/footfalls.json'
import { LAYER, WHITE } from '@render/flat/painter'
import type { Unit, UnitId } from '@sim/types'

type Sole = 'boot' | 'claw' | 'slim' | 'point' | 'tyre' | 'tread' | 'smear'
type Fall = readonly [at: number, ahead: number, aside: number, size: number]

interface Walk {
  kind: Sole
  falls: readonly Fall[]
}

interface Print {
  x: number
  y: number
  z: number
  spin: number
  scale: number
  stretch: number
  frame: number
  born: number
  depth: number
}

interface Wheels {
  sole: 'tyre' | 'tread'
  aside: readonly number[]
  wide: number
}

interface Rut {
  x: number
  y: number
  z: number
}

export interface Tracks {
  phase: number
  rolled: number
  beat: number
  ruts?: Rut[]
}

export interface Ground {
  x: number
  y: number
  z: number
  heading: number
}

const FRAMES: Record<Sole, number> = { boot: 0, claw: 1, slim: 2, point: 3, tyre: 4, tread: 5, smear: 6 }
const WALKS = footfalls as unknown as Partial<Record<UnitId, Walk>>
const WHEELS: Partial<Record<UnitId, Wheels>> = {
  dustrunner: { sole: 'tyre', aside: [0], wide: 1.25 }, longlight: { sole: 'tyre', aside: [-0.46, 0.46], wide: 1.35 },
  lighthouse: { sole: 'tread', aside: [-0.85, 0.85], wide: 1.5 }, bulwark: { sole: 'tread', aside: [-0.62, 0.62], wide: 1.2 },
}
const MOST = { prints: 230, least: 50, perUnit: 0.75 }
const LASTS = 7
const CROWDED = 3.2
const FADES = 3
const PRINTS_PER_CYCLE = 2.4
const PRINT_LONG = 0.5
const PUFF_EVERY = 0.62
const CLIMB = COS / SIN
const RUT = { every: 0.4, jump: 1.6, bar: 0.64, overlap: 0.05, lasts: 26, fades: 12, most: 420 }
const PUFFS_PER_CYCLE = 2
const HURT = 0.32
const HEAVY = 0.9

const passed = (from: number, to: number, at: number): boolean => (from <= to ? at > from && at <= to : at > from || at <= to)

export const fallsOf = (id: UnitId): readonly Fall[] => WALKS[id]?.falls ?? []

export class Tread {
  private prints: Print[] = []
  private ruts: Print[] = []

  constructor(private readonly on: Canvas, private readonly blood: Blood) {}

  walk(u: Unit, role: Role, t: Tracks, phase: number, at: Ground, backwards: boolean): void {
    const walk = WALKS[u.def.id]
    const before = t.phase
    t.phase = phase
    if (!walk || before < 0) return
    const [from, to] = backwards ? [phase, before] : [before, phase]
    walk.falls.forEach((fall, i) => {
      if (!passed(from, to, fall[0] || 1) && !passed(from, to, fall[0])) return
      this.fall(u, role, walk, fall, at, i % Math.ceil(walk.falls.length / PUFFS_PER_CYCLE) === 0)
    })
  }

  roll(u: Unit, role: Role, t: Tracks, travelled: number, at: Ground): void {
    const wheels = WHEELS[u.def.id]
    if (!wheels) return
    const [c, s] = [Math.cos(at.heading), Math.sin(at.heading)]
    const under = wheels.aside.map((aside): Rut => ({ x: at.x + s * aside * role.scale, y: at.y, z: at.z - c * aside * role.scale }))
    t.ruts = under.map((now, i) => this.rut(t.ruts?.[i] ?? now, now, wheels))
    t.rolled += travelled
    if (t.rolled < PUFF_EVERY) return
    t.rolled = 0
    t.beat = 1 - t.beat
    const side = wheels.aside[t.beat % wheels.aside.length] ?? 0
    this.puff(at.x - c * u.def.radius * 0.8 + s * side, at.y, at.z - s * u.def.radius * 0.8 - c * side, 0.45 + u.def.radius * 0.75, u.def.radius * 0.3)
  }

  /** Feet that were pushed further than a step can cover: they scrape. */
  scrape(u: Unit, from: Ground, far: number): void {
    if (far < 0.05) return
    this.press(from.x, from.y, from.z, from.heading, 'smear', 0.5 + u.def.radius * 0.5, 1 + far * 2, 0.8)
    this.puff(from.x, from.y, from.z, 0.3 + u.def.radius * 0.6 + far, 0.1)
  }

  draw(): void {
    const { clock } = this.on
    const lasts = LASTS + (CROWDED - LASTS) * Math.min(1, this.prints.length / this.most())
    if (clock - (this.prints[0]?.born ?? clock) >= LASTS) this.prints = this.prints.filter((p) => clock - p.born < LASTS)
    if (clock - (this.ruts[0]?.born ?? clock) >= RUT.lasts) this.ruts = this.ruts.filter((p) => clock - p.born < RUT.lasts)
    this.lay(this.ruts, RUT.lasts, RUT.fades)
    this.lay(this.prints, lasts, FADES)
  }

  private lay(prints: readonly Print[], lasts: number, fades: number): void {
    const { clock, painter } = this.on
    for (const p of prints) {
      const fade = Math.min(1, (lasts - (clock - p.born)) / fades) * p.depth
      if (fade <= 0.02 || !this.on.inView(p.x, p.y, p.z)) continue
      painter.effect({ name: 'print', frame: p.frame, order: LAYER.scorch + p.z, x: p.x, y: p.y, z: p.z, spin: p.spin, scale: p.scale, stretch: p.stretch, tint: WHITE, additive: 0, fade, lift: 0.02, projected: true })
    }
  }

  /** One piece of rut from where this track last pressed the ground to where it is now, so turns stay joined up. */
  private rut(from: Rut, now: Rut, wheels: Wheels): Rut {
    const [dx, dz] = [now.x - from.x, now.z - from.z - (now.y - from.y) * CLIMB]
    const far = Math.hypot(dx, dz)
    if (far < RUT.every) return from
    if (far > RUT.jump) return now
    if (this.ruts.length >= RUT.most) this.ruts.shift()
    this.ruts.push({
      x: (from.x + now.x) / 2, y: (from.y + now.y) / 2, z: (from.z + now.z) / 2, spin: -Math.atan2(dz, dx),
      scale: wheels.wide, stretch: (far + RUT.overlap) / (RUT.bar * wheels.wide), frame: FRAMES[wheels.sole], born: this.on.clock, depth: 1,
    })
    return now
  }

  private fall(u: Unit, role: Role, walk: Walk, [, ahead, aside, size]: Fall, at: Ground, puffs: boolean): void {
    const [c, s] = [Math.cos(at.heading), Math.sin(at.heading)]
    const [x, z] = [at.x + (c * ahead + s * aside) * role.scale, at.z + (s * ahead - c * aside) * role.scale]
    if (Math.random() * walk.falls.length < PRINTS_PER_CYCLE) this.press(x, at.y, z, at.heading, walk.kind, (size / PRINT_LONG) * role.scale, 1, Math.min(1, 0.6 + u.def.radius * 0.4) * (0.65 + Math.random() * 0.35))
    if (!puffs) return
    if (aside < 0 && this.isBleeding(u, role)) return this.blood.trail(role.blood, x, at.y, z, at.heading, u.def.radius)
    this.puff(x, at.y, z, 0.3 + u.def.radius * 0.6, -0.2)
    if (u.def.radius < HEAVY) return
    for (let i = 0; i < 2; i++) this.on.bursts.add({ name: 'stone', x, y: at.y + 0.04, z, span: 0.45, scale: 0.35 + Math.random() * 0.3, tint: SOIL, drift: [(Math.random() - 0.5) * 2.2, 1.1 + Math.random(), (Math.random() - 0.5) * 1.6], gravity: 7, whirl: 8, ahead: -0.1, priority: 'detail' })
  }

  private isBleeding(u: Unit, role: Role): boolean {
    return u.hp < HURT * u.maxHp && isFlesh(role) && !u.hidden && !u.status.faint && !u.rides && !u.status.lifted && u.burnUntil <= this.on.world.time
  }

  private most(): number {
    return Math.max(MOST.least, MOST.prints - this.on.world.units.length * MOST.perUnit)
  }

  private press(x: number, y: number, z: number, heading: number, sole: Sole, scale: number, stretch: number, depth: number): void {
    const most = this.most()
    if (this.prints.length >= most) this.prints.splice(0, this.prints.length - most + 1)
    this.prints.push({ x, y, z, spin: -heading, scale, stretch, frame: FRAMES[sole], born: this.on.clock, depth })
  }

  private puff(x: number, y: number, z: number, scale: number, ahead: number): void {
    this.on.bursts.add({ name: 'dust', x, y: y + 0.05, z, span: 0.55, scale, tint: DUST, fade: 0.5, ahead, priority: 'detail' })
  }
}
