import type { Tint } from '@render/flat/acting'
import { chance, DUST, JADE, near, SOOT, TAU, type Canvas } from '@render/flat/canvas'
import { LAYER, WHITE, type Spot } from '@render/flat/painter'
import { ABILITIES } from '@sim/factions'
import { isSheltering } from '@sim/powers'
import { coverFor, DOME_HEALTH, WALL } from '@sim/shelter'
import type { EntityId, PlayerId, Projectile, SimEvent, Unit } from '@sim/types'

type Impact = Extract<SimEvent, { kind: 'impact' }>

interface Dent {
  dome: EntityId
  turn: number
  climb: number
  at: number
  force: number
}

interface Point {
  x: number
  y: number
  z: number
}

const IRON: Tint = [0.80, 0.88, 0.86]
const SHELL = { wide: ABILITIES.dome.radius, high: 2.6 }
const LINES = { round: 18, along: 8, drift: 0.035, turn: 0.045 }
const FRINGE = 46
const RISE = Math.cos(Math.asin(0.8192))
const DENT = { lasts: 0.85, spreads: 1.9, wide: 0.42, most: 24 }
const OPENS = 0.55
const SWIRL = 22
const RIM = { speed: 2.6, trail: 0.85 }
const ORBIT = { count: 3, wide: 0.46, speed: 1.5 }
const GOLDEN = 0.618

const slant = (dx: number, dy: number, dz: number): number => Math.atan2(dy * RISE - dz * 0.8192, dx)
const smooth = (k: number): number => k * k * (3 - 2 * k)

export const onShell = (turn: number, climb: number, size = 1): Point => ({ x: Math.cos(climb) * Math.cos(turn) * SHELL.wide * size, y: Math.sin(climb) * SHELL.high * size, z: Math.cos(climb) * Math.sin(turn) * SHELL.wide * size })

/** How far along a straight shot the shell of a dome is met, from 0 at the muzzle to 1 at the target. */
export const crossing = (dome: Point, from: Point, to: Point): number | null => {
  const [ax, az, bx, bz] = [(from.x - dome.x) / SHELL.wide, (from.z - dome.z) / SHELL.wide, (to.x - dome.x) / SHELL.wide, (to.z - dome.z) / SHELL.wide]
  const [ay, by] = [(from.y - dome.y) / SHELL.high, (to.y - dome.y) / SHELL.high]
  const [dx, dy, dz] = [bx - ax, by - ay, bz - az]
  const [a, b, c] = [dx * dx + dy * dy + dz * dz, ax * dx + ay * dy + az * dz, ax * ax + ay * ay + az * az - 1]
  const under = b * b - a * c
  if (c <= 0 || a === 0 || under < 0) return null
  const k = (-b - Math.sqrt(under)) / a
  return k >= 0 && k <= 1 ? k : null
}

/** Everything the Keth do with iron and dust: the field itself is invisible, so only what hangs in it is drawn. */
export class Magnetism {
  private dents: Dent[] = []
  private readonly stopped = new Map<number, number>()

  constructor(private readonly on: Canvas) {}

  dome(u: Unit, [x, y, z]: Spot, dt: number): void {
    const { clock, world, painter } = this.on
    const open = smooth(Math.max(0, Math.min(1, (world.time - u.status.stanceFrom) / OPENS)))
    if (open > 0 && open < 1) painter.effect({ name: 'ring', frame: 0, order: LAYER.mark + z,
      x, y, z, spin: 0, scale: SHELL.wide * open, tint: JADE, additive: 0.7,
      fade: Math.sin(open * Math.PI) * 0.8, lift: 0.1, projected: true })
    const worn = 1 - Math.max(0, u.status.shell) / DOME_HEALTH
    const steady = isSheltering(world, u) ? 1 : 0.6
    const beat = clock * 0.55
    const mix = smooth(beat % 1)
    const frames = painter.frames('veil')
    for (const [i, weight] of [[0, 1 - mix], [1, mix]] as const) painter.effect({ name: 'veil', frame: (Math.floor(beat) + i) % frames, order: z + 2.4, x, y, z, spin: 0, scale: SHELL.wide * open, tint: JADE, additive: 0.45, fade: weight * steady * (0.95 - 0.35 * worn), lift: 0.4 })
    painter.effect({ name: 'wave', frame: 0, order: LAYER.mark + z, x, y, z, spin: 0, scale: SHELL.wide * open, tint: DUST, additive: 0, fade: 0.3 * steady, lift: 0.05 })
    this.dents = this.dents.filter((d) => clock - d.at < DENT.lasts)
    const dents = this.dents.filter((d) => d.dome === u.id)
    this.lines(x, y, z, open, worn, dents)
    this.fringe(x, z, open, u.id)
    if (chance(5, dt)) this.on.bursts.add({ name: 'dust', x: x + Math.cos(clock * 9) * SHELL.wide, y: y + 0.05, z: z + Math.sin(clock * 9) * SHELL.wide, span: 0.9, scale: 0.55, tint: DUST, fade: 0.35, drift: [0, 0.4, 0], priority: 'detail' })
  }

  /** Where a shot meets a shield it cannot pass, or null when nothing is in the way. */
  stop(p: Pick<Projectile, 'id' | 'owner'>, from: Spot, to: Spot, time: number): boolean {
    const [a, b] = [{ x: from[0], y: from[1], z: from[2] }, { x: to[0], y: to[1], z: to[2] }]
    const dome = this.between(p.owner, a, b)
    if (!dome || time < dome.k) return false
    if (!this.stopped.has(p.id)) this.dent(dome.unit, a, b, dome.k, 1)
    this.stopped.set(p.id, this.on.clock)
    return true
  }

  /** True when a hit was swallowed by a shield, so the target must not show a wound. */
  swallows(e: Impact): boolean {
    const target = this.on.world.combatant(e.targetId)
    if (!target || !e.projectile) return false
    const { groundAt, world } = this.on
    const cover = world.shelters.length && coverFor(world, target, {
      kind: e.projectile, sourceId: e.sourceId, sx: e.fromX, sy: e.fromY, owner: -1,
    })
    if (cover && cover.status.stance === 'open') {
      const c = Math.cos(cover.facing), s = Math.sin(cover.facing)
      const dx = e.fromX - e.x, dz = e.fromY - e.y
      const k = (WALL.ahead + (cover.x - e.x) * c + (cover.y - e.y) * s) / (dx * c + dz * s)
      const x = e.x + dx * k, z = e.y + dz * k
      const y = groundAt(x, z) + 0.88
      if (this.on.inView(x, y, z)) {
        this.on.bursts.add({ name: 'spark', x, y, z, span: 0.18, scale: 0.86, spin: slant(c, 0.2, s), additive: 1, ahead: 2 })
        this.on.bursts.add({ name: 'ripple', x, y, z, span: 0.28, scale: 0.44, grow: 1.8, tint: IRON, additive: 0.7, ahead: 2 })
      }
      return true
    }
    const [a, b] = [{ x: e.fromX, y: groundAt(e.fromX, e.fromY) + 0.8, z: e.fromY }, { x: e.x, y: groundAt(e.x, e.y) + 0.5, z: e.y }]
    for (const [id, at] of this.stopped) if (this.on.clock - at > 1) this.stopped.delete(id)
    const dome = world.shelters.find((u) => this.guards(u) && u.owner === target.owner && this.inside(u, b.x, b.z) && !this.inside(u, a.x, a.z))
    if (!dome) return false
    const k = this.meets(dome, a, b)
    if (!this.dents.some((d) => d.dome === dome.id && this.on.clock - d.at < 0.12)) this.dent(dome, a, b, k ?? 0.6, 0.7)
    return true
  }

  shatter(x: number, z: number): void {
    const { bursts, groundAt } = this.on
    const y = groundAt(x, z)
    for (let i = 0; i < 70; i++) {
      const p = onShell(i * GOLDEN * TAU, Math.asin(((i * 7) % 70) / 70))
      bursts.add({ name: 'filing', x: x + p.x, y: y + p.y, z: z + p.z, span: 0.9 + Math.random() * 0.5, scale: 0.8 + Math.random() * 0.7, spin: Math.random() * TAU, tint: IRON, additive: 0.15, drift: [p.x * 0.35 + near(0.6), near(0.8), p.z * 0.3 + near(0.5)], gravity: 6, whirl: near(14), delay: (1 - p.y / SHELL.high) * 0.12, ahead: p.z * 0.2, priority: i % 2 ? 'detail' : 'clear' })
    }
    this.sweep(x, z, SHELL.wide * 0.9, 1.45)
  }

  /** A front of dust pushed over the ground. */
  sweep(x: number, z: number, size: number, grow: number, span = 0.55, fade = 0.75): void {
    this.on.bursts.add({ name: 'wave', x, y: this.on.groundAt(x, z), z, span, scale: size, grow, tint: DUST, fade })
  }

  gather(x: number, z: number, wide: number): void {
    const { bursts, groundAt } = this.on
    for (let i = 0; i < SWIRL; i++) {
      const [angle, span] = [i * GOLDEN * TAU, 0.3 + Math.random() * 0.2]
      const [ox, oz] = [Math.cos(angle) * wide * 1.2, Math.sin(angle) * wide]
      bursts.add({ name: 'filing', x: x + ox, y: groundAt(x, z) + 0.15 + Math.random() * 0.5, z: z + oz, span, scale: 0.7 + Math.random() * 0.6, spin: slant(-ox, 0, -oz), tint: IRON, additive: 0.1, drift: [(-ox * 0.7) / span, -0.2, (-oz * 0.7) / span], delay: Math.random() * 0.15, priority: 'detail' })
    }
  }

  /** Iron thorns that hold a creature by the feet. */
  shackle(u: Unit, x: number, y: number, z: number): void {
    const { painter, clock } = this.on
    painter.effect({ name: 'spikes', frame: Math.floor(clock * 6 + u.id) % painter.frames('spikes'), order: z + 0.12, x, y: y + 0.08, z, spin: 0, scale: 0.5 + u.def.radius * 1.15, tint: IRON, additive: 0, fade: 1, lift: 0.3 })
  }

  /** The named prey: three slivers of iron that never stop pointing at it. */
  hunt(x: number, y: number, z: number): void {
    const { painter, clock } = this.on
    for (let i = 0; i < ORBIT.count; i++) {
      const angle = clock * ORBIT.speed + (i / ORBIT.count) * TAU
      const [ox, oz] = [Math.cos(angle) * ORBIT.wide, Math.sin(angle) * ORBIT.wide]
      painter.effect({ name: 'needle', frame: 0, order: LAYER.shot + z + oz, x: x + ox, y: y + 0.06 * Math.sin(clock * 3 + i), z: z + oz, spin: slant(-ox * 0.8, -0.9, -oz * 0.8), scale: 0.8, tint: IRON, additive: 0.3, fade: 0.75 + 0.25 * Math.sin(angle), lift: 1 })
    }
  }

  /** Dust stands up where a field is about to close. */
  rouse(x: number, z: number, radius: number, grown: number): void {
    const { painter, groundAt, clock } = this.on
    const count = Math.round(14 + radius * 14)
    for (let i = 0; i < count; i++) {
      const turn = (i / count) * TAU + clock * 0.4
      const far = radius * (1 - 0.12 * grown * Math.abs(Math.sin(i * 2.7)))
      const [px, pz] = [x + Math.cos(turn) * far, z + Math.sin(turn) * far]
      painter.effect({ name: 'filing', frame: i % 4, order: pz, x: px, y: groundAt(px, pz) + 0.05 + 0.16 * grown, z: pz, spin: Math.PI / 2 + Math.sin(clock * 14 + i) * 0.25 * grown + Math.cos(turn) * 0.5, scale: 0.7 + 0.9 * grown, tint: JADE, additive: 0.2 + 0.5 * grown, fade: 0.4 + 0.6 * grown, lift: 0.2 })
    }
  }

  snare(x: number, z: number, radius: number, age: number, fade: number, owner: PlayerId): void {
    const { painter, groundAt, clock, world } = this.on
    const y = groundAt(x, z)
    let strands = 0
    for (const u of world.units) {
      if (u.dead || u.owner === owner || u.def.air || u.hidden || u.status.lifted || u.status.stance === 'under') continue
      if (Math.hypot(u.x - x, u.y - z) >= radius || !this.on.inView(u.x, y, u.y)) continue
      const foot = groundAt(u.x, u.y)
      this.shackle(u, u.x, foot, u.y)
      if (++strands <= 8) painter.line([u.x, foot + 0.15, u.y], [x, y + 0.08, z], {
        name: 'ray', thick: 0.45, tint: JADE, additive: 0.45, fade: fade * (0.46 + 0.21 * Math.sin(clock * 8 + u.id)), order: LAYER.mark + z,
      })
    }
    painter.effect({ name: 'net', frame: 0, order: LAYER.mark + z, x, y, z, spin: 0.3, scale: radius * (1.2 - 0.2 * Math.min(1, age / 0.3)), tint: WHITE, additive: 0, fade, lift: 0.05, projected: true })
    for (let i = 0; i < 44; i++) {
      const [angle, far] = [i * GOLDEN * TAU, Math.sqrt((i + 0.5) / 44) * radius]
      const [px, pz] = [x + Math.cos(angle) * far, z + Math.sin(angle) * far]
      const alive = Math.max(0, Math.sin(clock * 5 + i * 2.3))
      painter.effect({ name: 'filing', frame: i % 4, order: pz, x: px, y: y + 0.10, z: pz, spin: Math.PI / 2 + Math.sin(clock * 9 + i) * 0.16, scale: 1.3 + 0.6 * alive, tint: JADE, additive: 0.25 + 0.6 * alive, fade, lift: 0.2 })
    }
  }

  private lines(x: number, y: number, z: number, open: number, worn: number, dents: readonly Dent[]): void {
    const { painter, clock } = this.on
    for (let i = 0; i < LINES.round; i++) {
      const turn = (i / LINES.round) * TAU + clock * LINES.turn + 0.09 * Math.sin(i * 5.1)
      for (let j = 0; j < LINES.along; j++) {
        const seed = (i * 7 + j * 13) * GOLDEN
        if (worn > 0.3 && seed % 1 < worn * 0.55) continue
        const along = ((j + (seed % 1) * 0.8) / LINES.along + clock * LINES.drift * (i % 2 ? 1 : -1)) % 1
        const climb = (along < 0 ? along + 1 : along) * 1.45
        const p = onShell(turn, climb, open)
        const next = onShell(turn, climb + 0.08, open)
        const lit = Math.max(this.lit(dents, turn, climb), p.z > 0 ? this.glint(turn, climb) * open : 0)
        const depth = p.z > 0 ? 1 : 0.55
        const ends = Math.min(1, climb * 5, (1.45 - climb) * 4)
        painter.effect({ name: 'filing', frame: (i + j) % 4, order: z + p.z, x: x + p.x, y: y + p.y, z: z + p.z, spin: slant(next.x - p.x, next.y - p.y, next.z - p.z), scale: 1.35 + (seed % 0.7) + lit * 0.7, tint: lit > 0.05 ? JADE : IRON, additive: Math.min(1, 0.35 + lit), fade: Math.min(1, (0.50 + 0.28 * Math.sin(clock * 1.7 + seed * 9) + lit) * depth) * ends * open, lift: 0.6 })
      }
    }
  }

  private fringe(x: number, z: number, open: number, seed: number): void {
    const { painter, groundAt, clock } = this.on
    for (let i = 0; i < FRINGE; i++) {
      const turn = (i / FRINGE) * TAU + 0.13 * Math.sin(i * 3.7 + seed)
      const far = SHELL.wide * open * (0.985 + 0.03 * Math.sin(i * 7.3))
      const [px, pz] = [x + Math.cos(turn) * far, z + Math.sin(turn) * far]
      painter.effect({ name: 'filing', frame: i % 4, order: pz, x: px, y: groundAt(px, pz) + 0.09, z: pz, spin: Math.PI / 2 - Math.cos(turn) * -0.45 + Math.sin(clock * 6 + i * 1.9) * 0.07, scale: 1.0 + 0.6 * Math.abs(Math.sin(i * 2.9)), tint: IRON, additive: 0.15 + (Math.sin(turn) > 0 ? this.glint(turn, 0) : 0), fade: (Math.sin(turn) > 0 ? 0.9 : 0.5) * open, lift: 0.15 })
    }
  }

  /** A pale gleam that wanders along the near, lower edge and breaks up between the grains. */
  private glint(turn: number, climb: number): number {
    const low = Math.max(0, 1 - climb / 0.75)
    const wander = 0.75 * Math.max(0, Math.sin(turn * 2.3 - this.on.clock * 1.1) * 0.7 + Math.sin(turn * 5.1 + this.on.clock * 0.7) * 0.3) ** 2
    const behind = (((this.on.clock * RIM.speed - turn) % TAU) + TAU) % TAU
    return low * Math.max(wander, behind < RIM.trail ? 1.15 * (1 - behind / RIM.trail) ** 2 : 0)
  }

  private lit(dents: readonly Dent[], turn: number, climb: number): number {
    let most = 0
    for (const d of dents) {
      const age = this.on.clock - d.at
      const apart = Math.acos(Math.min(1, Math.sin(climb) * Math.sin(d.climb) + Math.cos(climb) * Math.cos(d.climb) * Math.cos(turn - d.turn)))
      const front = 1 - Math.abs(apart - age * DENT.spreads) / DENT.wide
      most = Math.max(most, front * (1 - age / DENT.lasts) * d.force)
    }
    return most
  }

  private dent(u: Unit, from: Point, to: Point, k: number, force: number): void {
    const { bursts, clock, groundAt } = this.on
    const base = groundAt(u.x, u.y)
    const [x, y, z] = [from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k, from.z + (to.z - from.z) * k]
    const [turn, climb] = [Math.atan2(z - u.y, x - u.x), Math.asin(Math.max(0.05, Math.min(0.98, (y - base) / SHELL.high)))]
    if (this.dents.length < DENT.most) this.dents.push({ dome: u.id, turn, climb, at: clock, force })
    const side = Math.max(0.35, Math.abs(Math.sin(turn)))
    bursts.add({ name: 'mote', x, y, z, span: 0.09, scale: 3.2 * force, tint: WHITE, additive: 1, ahead: 0.6 })
    bursts.add({ name: 'ripple', x, y, z, span: 0.42, scale: 0.75 + 0.35 * force, stretch: side, tint: JADE, additive: 0.7, fade: 0.9, ahead: 0.4 })
    for (let i = 0; i < 5; i++) bursts.add({ name: 'filing', x, y, z, span: 0.5, scale: 0.6 + Math.random() * 0.5, spin: Math.random() * TAU, tint: IRON, additive: 0.3, drift: [Math.cos(turn) * (1 + Math.random() * 1.6) + near(1.4), 0.6 + Math.random() * 1.4, Math.sin(turn) * (1 + Math.random() * 1.4) + near(1)], gravity: 7, whirl: near(18), ahead: 0.5, priority: 'detail' })
    bursts.add({ name: 'smoke', x, y, z, span: 0.5, scale: 0.35, grow: 1.6, tint: SOOT, fade: 0.35, drift: [Math.cos(turn) * 0.8, 0.4, Math.sin(turn) * 0.8], priority: 'detail' })
  }

  private guards(u: Unit): boolean {
    return !u.dead && u.status.stance === 'dome' && isSheltering(this.on.world, u)
  }

  private inside(u: Unit, x: number, z: number): boolean {
    return Math.hypot(x - u.x, z - u.y) < SHELL.wide
  }

  private meets(u: Unit, from: Point, to: Point): number | null {
    return crossing({ x: u.x, y: this.on.groundAt(u.x, u.y), z: u.y }, from, to)
  }

  private between(owner: PlayerId, from: Point, to: Point): { unit: Unit; k: number } | null {
    for (const unit of this.on.world.shelters) {
      if (!this.guards(unit) || unit.owner === owner || this.inside(unit, from.x, from.z) || !this.inside(unit, to.x, to.z)) continue
      const k = this.meets(unit, from, to)
      if (k !== null) return { unit, k }
    }
    return null
  }
}
