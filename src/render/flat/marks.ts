import type { Fate } from '@render/clash/types'
import type { Corpse } from '@render/flat/fallen'
import { isFlesh, type Role, type Tint } from '@render/flat/acting'
import { AMBER, BILE, BONE, chance, DUST, FACTION_LIGHT, HAZE, JADE, near, SOIL, SOOT, STATIC, TAU, VOID, type Canvas } from '@render/flat/canvas'
import { isQuiet } from '@render/flat/fates'
import { LAYER, WHITE, type Spot } from '@render/flat/painter'
import type { Magnetism } from '@render/flat/magnetism'
import type { Shots } from '@render/flat/shots'
import type { Omen, SimEvent, Unit, Zone } from '@sim/types'

type Lands = Extract<SimEvent, { kind: 'lands' }>

const DANGER: Tint = [1, 0.42, 0.26]
const SMOKE_GREEN: Tint = [0.42, 0.44, 0.24]
const FOG_PUFFS = 9
const FLAP: Tint = [0.7, 0.4, 0.32]
const TRAIL_PUFFS = 2
const FADE_SECONDS = 0.6
const STUCK_QUILLS = [[-0.16, 0.5, 0.5], [0.12, 0.62, 2.2], [0.02, 0.38, 1.3]] as const

const easeIn = (age: number, span: number): number => Math.max(0, Math.min(1, age / span))

export class Marks {
  constructor(private readonly on: Canvas, private readonly shots: Shots, private readonly magnetism: Magnetism) {}

  draw(dt: number): void {
    for (const z of this.on.world.zones) this.drawZone(z, dt)
    for (const o of this.on.world.omens) this.drawOmen(o, dt)
  }

  wear(u: Unit, role: Role, at: Spot, dt: number): void {
    const { world, painter, bursts } = this.on
    const s = u.status
    const [x, y, z] = at
    const tall = Math.min(2.6, u.def.height * 0.75 + 0.35)
    if (u.action === 'attack' && u.target && u.windup > 0) {
      const prey = world.combatant(u.target)
      if (prey?.kind === 'unit' && prey.status.namedBy === u.owner && prey.status.namedUntil > world.time) {
        painter.effect({ name: 'gleam', frame: 0, order: z + (u.def.air ? LAYER.air : 0) + 0.3,
          x: x + Math.cos(u.facing) * u.def.radius, y: y + tall * 0.62, z: z + Math.sin(u.facing) * u.def.radius,
          spin: 0, scale: 0.48, tint: JADE, additive: 1, fade: 0.82, lift: 0.6 })
      }
    }
    if (s.offUntil > world.time && !s.lifted && chance(9, dt)) bursts.add({ name: 'crackle', x: x + near(0.4), y: y + tall * 0.5, z, span: 0.28, scale: 0.7 + u.def.radius * 0.6, tint: STATIC, additive: 1, ahead: 1 })
    if (s.deafUntil > world.time && chance(2.5, dt)) bursts.add({ name: 'crackle', x, y: y + tall * 0.8, z, span: 0.22, scale: 0.5, tint: VOID, additive: 1, ahead: 1, priority: 'detail' })
    if (s.corrosionUntil > world.time && chance(2.5 * s.corrosion, dt)) bursts.add({ name: 'glob', x: x + near(u.def.radius), y: y + tall * 0.6, z, span: 0.45, scale: 0.3, tint: BILE, drift: [0, 0.2, 0], gravity: 5, ahead: 1, priority: 'detail' })
    if (s.quilledUntil > world.time) for (const [dx, high, spin] of STUCK_QUILLS) painter.effect({ name: 'quill', frame: 0, order: z + 0.2, x: x + dx, y: y + high * tall, z, spin: spin + Math.PI, scale: 0.55, tint: WHITE, additive: 0, fade: 1, lift: 0.6 })
    if (s.namedUntil > world.time) this.magnetism.hunt(x, y + tall + 0.4, z)
    if (u.rootUntil > world.time && !s.grippedBy && !s.grounded && s.stance === 'none' && u.def.speed > 0) this.magnetism.shackle(u, x, y, z)
    if (s.stance === 'dome') this.magnetism.dome(u, at, dt)
    if (u.boostUntil > world.time && chance(14, dt)) {
      const side = near(2) < 0 ? -1 : 1
      const c = Math.cos(u.facing), s = Math.sin(u.facing)
      bursts.add({ name: 'dust', x: x - c * 0.6 - s * side * 0.55, y, z: z - s * 0.6 + c * side * 0.55,
        span: 0.54, scale: 0.96, tint: DUST, fade: 0.59, drift: [-c - s * side, 0.22, -s + c * side], priority: 'detail' })
    }
    if (role.tends && u.action === 'attack') this.mend(u, role, at, dt)
  }

  landed(e: Lands): void {
    const { on, shots } = this
    const { bursts } = on
    const ground = on.groundAt(e.x, e.y)
    const flat = { x: e.x, y: ground, z: e.y }
    switch (e.ability) {
      case 'skippingSlug': return this.skip(e)
      case 'undertow': {
        for (const side of [-1, 1]) bursts.add({ name: 'dirt', x: e.x + side * 1.28, y: ground + 0.2, z: e.y, span: 0.54, scale: 1.05, tint: SOIL, drift: [side * 1.8, 0.6, 0], ahead: -0.5 })
        this.magnetism.sweep(e.x, e.y, e.radius * 0.6, 2)
        return bursts.add({ name: 'scorch', ...flat, span: 14, scale: 1.5, fade: 0.55 })
      }
      case 'blackout':
        this.magnetism.sweep(e.x, e.y, 0.5, e.radius / 0.5, 0.45, 0.8)
        for (let i = 0; i < 14; i++) bursts.add({ name: 'crackle', x: e.x + near(e.radius * 1.7), y: ground + 0.3 + Math.random() * 0.7, z: e.y + near(e.radius * 1.4), span: 0.4, scale: 1.3, tint: STATIC, additive: 1, delay: Math.random() * 0.35, ahead: 1 })
        return
      case 'snare': return this.magnetism.gather(e.x, e.y, e.radius)
      case 'flare':
        shots.explode(e.x, ground, e.y, 0.6)
        return this.magnetism.sweep(e.x, e.y, 0.6, e.radius / 0.6, 0.4, 0.5)
      case 'namePrey': return this.magnetism.gather(e.x, e.y, 1.6)
      case 'openDoor': return this.magnetism.sweep(e.x, e.y, 0.5, 4, 0.6)
      case 'carryOff': return bursts.add({ name: 'dust', x: e.x, y: ground + 0.1, z: e.y, span: 0.7, scale: 1.8, tint: DUST, fade: 0.8 })
    }
  }

  private circle(name: 'ring' | 'ticks', x: number, z: number, radius: number, tint: Tint, fade: number, spin = 0): void {
    const beat = name === 'ticks' ? Math.sin(spin * 4) * 0.02 : 0
    this.on.painter.effect({ name, frame: 0, order: LAYER.mark + z, x, y: this.on.groundAt(x, z), z, spin: 0, scale: radius * (1 + beat), tint, additive: 0.8, fade, lift: 0.1 })
  }

  private mend(u: Unit, role: Role, at: Spot, dt: number): void {
    const patient = this.on.world.combatant(u.target)
    if (patient?.kind !== 'unit' || !chance(13, dt)) return
    const [x, y, z] = this.on.spotOf(patient)
    const tint = u.def.faction === 'lamplighter' ? STATIC : FACTION_LIGHT[u.def.faction]
    const [fx, fy, fz] = [at[0], at[1] + (role.muzzle?.high ?? 0.8), at[2]]
    const [tx, ty, tz] = [x + near(patient.def.radius), y + 0.4 + Math.random() * 0.5, z]
    this.on.bursts.add({ name: 'mote', x: fx, y: fy, z: fz, span: 0.42, scale: 0.75, tint, additive: 0.8, drift: [(tx - fx) / 0.42, (ty - fy) / 0.42, (tz - fz) / 0.42], ahead: 1.5, priority: 'detail' })
    this.on.bursts.add({ name: 'mote', x: tx, y: ty, z: tz, span: 0.7, scale: 0.6, tint, additive: 0.8, drift: [0, 0.9, 0], delay: 0.4, ahead: 1, priority: 'detail' })
  }

  private drawZone(zone: Zone, dt: number): void {
    const { painter, bursts, clock, world } = this.on
    const { x, y: z, radius } = zone
    const y = this.on.groundAt(x, z)
    if (!this.on.inView(x, y, z)) return
    const fade = Math.min(easeIn(world.time - zone.born, 0.35), easeIn(zone.until - world.time, FADE_SECONDS))
    switch (zone.kind) {
      case 'snare':
        this.magnetism.snare(x, z, radius, world.time - zone.born, fade, zone.owner)
        return
      case 'flare':
        if (world.time - zone.born < 0.55) {
          for (const u of world.units) {
            if (u.dead || u.owner === zone.owner || u.hidden || u.status.lifted || u.status.stance === 'under') continue
            if (Math.hypot(u.x - x, u.y - z) >= radius || !this.on.inView(u.x, y, u.y)) continue
            const [sx, sy, sz] = this.on.spotOf(u)
            painter.effect({ name: 'ring', frame: 0, order: LAYER.mark + sz,
              x: sx, y: sy, z: sz, spin: 0, scale: u.def.radius + 0.2, tint: AMBER, additive: 0.82,
              fade: 0.76 * (1 - (world.time - zone.born) / 0.55), lift: 0.1, projected: true })
          }
        }
        this.circle('ticks', x, z, radius, AMBER, fade * 0.09)
        painter.effect({ name: 'gleam', frame: 0, order: LAYER.mark + z, x, y, z, spin: 0, scale: radius * 0.95, tint: WHITE, additive: 1, fade: fade * (0.26 + 0.03 * Math.sin(clock * 17)), lift: 0.1 })
        painter.effect({ name: 'flame', frame: Math.floor(clock * 15) % painter.frames('flame'), order: z + 0.2, x, y, z, spin: 0, scale: 1.1, tint: WHITE, additive: 0.8, fade, lift: 0.5 })
        if (chance(7, dt)) bursts.add({ name: 'smoke', x, y: y + 0.5, z, span: 2.2, scale: 0.9, grow: 1.8, tint: DANGER, fade: 0.5, drift: [0.4, 1, 0], priority: 'detail' })
        return
      case 'shroud':
        this.drawFog(zone, FOG_PUFFS, SMOKE_GREEN, fade * 0.62, radius * 0.42)
        for (const u of world.units) {
          if (u.dead || u.owner === zone.owner || u.windup <= 0 || u.hidden || u.status.lifted) continue
          if (Math.hypot(u.x - x, u.y - z) >= radius || !this.on.inView(u.x, y, u.y)) continue
          const [sx, sy, sz] = this.on.spotOf(u)
          painter.effect({ name: 'fog', frame: 0, order: sz + (u.def.air ? LAYER.air : 0) + 0.2,
            x: sx, y: sy + u.def.height * 0.61, z: sz, spin: clock * 1.8 + u.id,
            scale: 0.52 + u.def.radius, tint: SMOKE_GREEN, additive: 0.09, fade: 0.42 * fade, lift: 0.6 })
        }
        return
      case 'dust': return this.drawFog(zone, TRAIL_PUFFS, DUST, fade * 0.5, radius * 0.75)
      case 'slag':
        painter.effect({ name: 'pool', frame: Math.floor(clock * 5) % painter.frames('pool'), order: LAYER.mark + z, x, y, z, spin: 0, scale: radius * 1.1, tint: WHITE, additive: 0, fade, lift: 0.1 })
        if (chance(7, dt)) bursts.add({ name: 'flame', x: x + near(radius * 1.3), y, z: z + near(radius), span: 0.7, scale: 0.7, additive: 0.7, priority: 'detail' })
    }
  }

  private drawFog(zone: Zone, puffs: number, tint: Tint, fade: number, size: number): void {
    const { painter, clock } = this.on
    for (let i = 0; i < puffs; i++) {
      const angle = i * 2.4 + clock * 0.12 * (i % 2 ? 1 : -1)
      const far = zone.radius * 0.72 * Math.sqrt((i + 0.4) / puffs)
      const [x, z] = [zone.x + Math.cos(angle) * far, zone.y + Math.sin(angle) * far]
      painter.effect({ name: 'fog', frame: (i + zone.id) % painter.frames('fog'), order: z + 0.8, x, y: this.on.groundAt(x, z) + 0.45, z, spin: 0, scale: size * (0.9 + 0.12 * Math.sin(clock * 0.9 + i * 2)), tint, additive: 0, fade, lift: 0.6 })
    }
  }

  private drawOmen(o: Omen, dt: number): void {
    const { world, on } = { world: this.on.world, on: this.on }
    if (!on.inView(o.x, on.groundAt(o.x, o.y), o.y)) return
    const grown = easeIn(world.time - o.born, o.lands - o.born)
    const tint = FACTION_LIGHT[world.player(o.owner).faction]
    if (o.ability === 'skippingSlug') return this.drawAim(o, grown, dt)
    if (o.ability === 'openDoor') return this.drawOpening(o, grown)
    const deadly = o.ability === 'undertow'
    this.circle('ticks', o.x, o.y, o.radius, deadly ? DANGER : tint, 0.6 + 0.4 * grown, on.clock)
    if (world.player(o.owner).faction === 'keth') this.magnetism.rouse(o.x, o.y, o.radius, grown)
    else this.circle('ring', o.x, o.y, Math.max(0.1, o.radius * grown), deadly ? DANGER : tint, 0.5)
    if (!deadly) return
    const y = on.groundAt(o.x, o.y)
    on.painter.effect({ name: 'mound', frame: Math.floor(on.clock * 7) % 4, order: LAYER.corpse + o.y, x: o.x, y: y - 0.1, z: o.y, spin: 0, scale: 0.7 + grown * 1.2, tint: SOIL, additive: 0, fade: Math.min(1, grown * 3), lift: 0.4 })
    if (chance(6 + 16 * grown, dt)) on.bursts.add({ name: 'dust', x: o.x + near(o.radius * 1.6), y, z: o.y + near(o.radius * 1.2), span: 0.6, scale: 0.9, tint: DUST, fade: 0.8 })
  }

  private drawAim(o: Omen, grown: number, dt: number): void {
    const { painter, bursts, groundAt, clock } = this.on
    const [a, b]: [Spot, Spot] = [[o.fromX, groundAt(o.fromX, o.fromY) + 0.05, o.fromY], [o.x, groundAt(o.x, o.y) + 0.05, o.y]]
    painter.line(a, b, { name: 'ray', thick: 0.5 + grown * 1.5, tint: DANGER, additive: 0.9, fade: 0.25 + 0.55 * grown * (grown > 0.8 ? 0.7 + 0.3 * Math.sin(clock * 50) : 1), order: LAYER.mark })
    const angle = Math.atan2(o.y - o.fromY, o.x - o.fromX)
    const at: Spot = [o.fromX + Math.cos(angle) * 1.6, a[1] + 1.1, o.fromY + Math.sin(angle) * 1.6]
    painter.effect({ name: 'gleam', frame: 0, order: LAYER.shot, x: at[0], y: at[1], z: at[2], spin: 0, scale: 0.2 + grown * 0.75, tint: WHITE, additive: 1, fade: 0.9, lift: 0.8 })
    if (chance(20 * grown, dt)) bursts.add({ name: 'crackle', x: at[0] - Math.cos(angle), y: at[1], z: at[2] - Math.sin(angle), span: 0.2, scale: 0.9, tint: STATIC, additive: 1, ahead: 1.5, priority: 'detail' })
  }

  private skip(e: Lands): void {
    const { bursts, groundAt } = this.on
    const [dx, dz] = [e.x - e.fromX, e.y - e.fromY]
    const far = Math.hypot(dx, dz) || 1
    this.shots.launches.rope('ray', [[e.fromX, groundAt(e.fromX, e.fromY) + 0.5, e.fromY], [e.x, groundAt(e.x, e.y) + 0.4, e.y]], 1.3, AMBER, 0.45)
    for (let d = 1.6, i = 0; d < far; d += 1.5, i++) {
      const [x, z] = [e.fromX + (dx / far) * d, e.fromY + (dz / far) * d]
      const y = groundAt(x, z)
      bursts.add({ name: 'spark', x, y: y + 0.55, z, span: 0.13, scale: 0.7, tint: AMBER, additive: 1, delay: i * 0.024, ahead: 1 })
      bursts.add({ name: 'dirt', x, y: y + 0.5, z, span: 0.54, scale: 0.74, tint: SOIL, delay: i * 0.024 + 0.06, ahead: 1, priority: 'detail' })
      bursts.add({ name: 'scorch', x, y, z, span: 14, scale: 0.45, fade: 0.7 })
      if (i % 2) bursts.add({ name: 'boom', x, y: y + 0.4, z, span: 0.55, scale: 0.55, additive: 0.3, delay: i * 0.02, ahead: 1.2 })
    }
  }

  private drawOpening(o: Omen, grown: number): void {
    const angle = Math.atan2(o.y - o.fromY, o.x - o.fromX)
    for (const [x, z] of [[o.fromX + Math.cos(angle) * 2, o.fromY + Math.sin(angle) * 2], [o.x, o.y]] as const) {
      this.magnetism.rouse(x, z, 0.9, grown)
      this.gate(x, z, 0.35 + grown * 0.65, 0.25 + grown * 0.5)
    }
  }

  gate(x: number, z: number, scale: number, fade: number): void {
    const { painter, clock, groundAt } = this.on
    painter.effect({ name: 'gate', frame: Math.floor(clock * 9) % painter.frames('gate'), order: z + 0.1, x, y: groundAt(x, z) + 1.15 * scale, z, spin: 0, scale, tint: JADE, additive: 0.2, fade: Math.min(1, fade * 1.2), lift: 0.4 })
  }

  under(u: Unit, x: number, z: number, dt: number): void {
    const omen = this.on.world.omens.find((o) => o.sourceId === u.id && o.ability === 'undertow')
    if (omen) {
      const t = easeIn(this.on.world.time - omen.born - 0.24, omen.lands - omen.born - 0.34)
      const travel = t * t * (3 - 2 * t)
      x += (omen.x - x) * travel
      z += (omen.y - z) * travel
      if (!this.on.inView(x, this.on.groundAt(x, z), z)) return
    }
    const y = this.on.groundAt(x, z)
    this.on.painter.effect({ name: 'mound', frame: Math.floor(this.on.clock * 9) % 4, order: LAYER.corpse + z, x, y: y - 0.1, z, spin: 0, scale: u.def.radius * 0.95, tint: SOIL, additive: 0, fade: 1, lift: 0.4 })
    if (chance(26, dt)) this.on.bursts.add({ name: 'dust', x: x + near(1.4), y, z: z + near(0.9), span: 0.9, scale: 1.2, tint: DUST, fade: 0.75 })
  }

  shatter(x: number, z: number, count: number, spread: number, tint: Tint = JADE): void {
    const y = this.on.groundAt(x, z)
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU
      const push = spread * (0.6 + Math.random() * 0.8)
      this.on.bursts.add({ name: 'shard', x: x + Math.cos(angle) * spread * 0.5, y: y + 0.5 + Math.random() * spread * 0.5, z: z + Math.sin(angle) * spread * 0.4, span: 0.9, scale: 0.5 + Math.random() * 0.7, tint, additive: 0.08, drift: [Math.cos(angle) * push, 1.6 + Math.random() * 1.6, Math.sin(angle) * push], gravity: 6, whirl: 6, ahead: 1.5 })
    }
  }

  event(e: SimEvent): void {
    const { bursts, groundAt } = this.on
    switch (e.kind) {
      case 'lands': return this.landed(e)
      case 'ping': return bursts.add({ name: 'ring', x: e.x, y: groundAt(e.x, e.y), z: e.y, span: 0.9, scale: 0.4, grow: e.radius / 0.4, tint: STATIC, additive: 1, fade: 0.7 })
      case 'ambush':
        this.magnetism.sweep(e.x, e.y, 0.4, 3.4, 0.4)
        return this.shatter(e.x, e.y, 7, 1)
      case 'burst': {
        const y = groundAt(e.x, e.y)
        if (e.fire) return this.shots.explode(e.x, y, e.y, e.radius * 0.8)
        this.shots.splash([e.x, y + 0.4, e.y], 1.9)
        for (let i = 0; i < 18; i++) {
          const angle = (i / 18) * TAU + near(0.3)
          const push = e.radius * (1.1 + Math.random() * 1.1)
          bursts.add({ name: i % 4 ? 'glob' : 'rag', x: e.x, y: y + 0.5, z: e.y, span: 0.9, scale: i % 4 ? 0.3 + Math.random() * 0.45 : 1.1, spin: angle, tint: i % 4 ? BILE : FLAP, drift: [Math.cos(angle) * push, 2 + Math.random() * 2.4, Math.sin(angle) * push * 0.85], gravity: 9, whirl: near(12), ahead: 1.1 })
        }
        return
      }
      case 'vanished':
        if (e.defId === 'larva') return bursts.add({ name: 'gore', x: e.x, y: groundAt(e.x, e.y) + 0.1, z: e.y, span: 0.35, scale: 0.35, tint: BILE, priority: 'detail' })
        return this.shatter(e.x, e.y, e.defId === 'door' ? 18 : 9, 1.2)
      case 'domeBroken': return this.magnetism.shatter(e.x, e.y)
      case 'passed':
        for (const [x, z] of [[e.fromX, e.fromY], [e.x, e.y]] as const) {
          const y = groundAt(x, z)
          if (!this.on.inView(x, y, z)) continue
          this.magnetism.gather(x, z, 0.8)
          bursts.add({ name: 'seam', x, y: y + 0.88, z, span: 0.26, scale: 1.2, spin: Math.PI / 2, additive: 0.8, tint: JADE, ahead: 1.5 })
        }
        return
      case 'litter': return bursts.add({ name: 'splat', x: e.x, y: groundAt(e.x, e.y) + 0.2, z: e.y, span: 0.5, scale: 0.9, tint: BONE, ahead: 0.5 })
      default:
    }
  }

  // Keep the failure on one side of the hull. A falling engine trails
  // soot along its flight path, a grounded chassis scrapes out sparks.
  failing(c: Corpse, radius: number, dt: number): void {
    if (dt <= 0 || !chance(c.airborne ? 18 : 12, dt)) return
    const side = (c.seed < 0.5 ? -1 : 1) * radius * 0.62
    const x = c.x - Math.sin(c.facing) * side
    const z = c.z + Math.cos(c.facing) * side
    if (c.airborne) {
      this.on.bursts.add({ name: 'smoke', x, y: c.y + 0.3, z, span: 0.62, scale: radius * 0.7, grow: 1.8,
        tint: SOOT, fade: 0.65, drift: [0.2, 0.35, 0], priority: 'detail' })
    } else {
      this.on.bursts.add({ name: 'spark', x, y: c.y + 0.24, z, span: 0.17, scale: 0.45 + radius * 0.36,
        tint: AMBER, additive: 1, drift: [near(2) - c.vx, 1.6, near(2) - c.vz], gravity: 12, ahead: 1, priority: 'detail' })
    }
  }

  wreckOf(role: Role, x: number, y: number, z: number, radius: number, fate: Fate | null = null): void {
    const { bursts } = this.on
    if (isFlesh(role)) return // Blood handles the hit and the later ground contact.
    if (role.body === 'glass') {
      bursts.add({ name: 'crackle', x, y: y + 0.8, z, span: 0.22, scale: 0.8 + radius, tint: JADE, additive: 0.9, ahead: 2 })
      this.magnetism.sweep(x, z, radius, 2.6)
      return this.shatter(x, z, Math.round(8 + radius * 12), 1 + radius)
    }
    if (isQuiet(fate)) return this.collapseOf(x, y, z, radius)
    this.shots.explode(x, y + 0.3, z, radius * 1.3)
    const pieces = Math.round(4 + radius * 8)
    for (let i = 0; i < pieces; i++) {
      const angle = (i / pieces) * TAU
      const push = 1.2 + Math.random() * 2.2 * (0.6 + radius * 0.5)
      bursts.add({ name: 'scrap', x, y: y + 0.6, z, span: 2.6, scale: 0.9 + Math.random() * radius, drift: [Math.cos(angle) * push, 2.6 + Math.random() * 3, Math.sin(angle) * push], gravity: 9, whirl: 8, ahead: 1.4 })
    }
    for (let i = 0; i < Math.round(radius * 4); i++) bursts.add({ name: 'flame', x: x + near(radius * 1.5), y: this.on.groundAt(x, z) + 0.2 + Math.random() * 0.3, z: z + near(radius), span: 4 + Math.random() * 4, scale: 0.7 + Math.random() * radius, additive: 0.55, delay: 0.4, ahead: 0.6 })
    bursts.add({ name: 'smoke', x, y: y + 0.8, z, span: 2, scale: 1 + radius, tint: HAZE, fade: 0.7, delay: 0.4, drift: [0.4, 0.8, 0] })
  }

  private collapseOf(x: number, y: number, z: number, radius: number): void {
    const { bursts, groundAt } = this.on
    for (let i = 0; i < 3; i++) bursts.add({ name: 'cone', x: x + near(radius), y: y + 0.5, z: z + near(radius * 0.6), span: 0.36, scale: 0.6 + radius * 0.35, spin: Math.random() * TAU, additive: 1, delay: i * 0.12, ahead: 1.2 })
    for (let i = 0; i < Math.round(2 + radius * 4); i++) bursts.add({ name: 'scrap', x: x + near(radius), y: y + 0.4, z: z + near(radius * 0.6), span: 2.2, scale: 0.7 + Math.random() * radius, drift: [near(2.6), 1.4 + Math.random() * 1.6, near(2)], gravity: 9, whirl: near(14), ahead: 1.1 })
    bursts.add({ name: 'dust', x, y: groundAt(x, z) + 0.05, z, span: 0.9, scale: 1.2 + radius, tint: DUST, fade: 0.75 })
    for (let i = 0; i < 2; i++) bursts.add({ name: 'smoke', x: x + near(radius), y: y + 0.6, z, span: 1.9, scale: 0.7 + radius * 0.6, grow: 1.5, tint: HAZE, fade: 0.6, delay: 0.25 + i * 0.3, drift: [0.35, 0.85, 0] })
  }
}
