import { armOf, isFighter, signatureOf, strikeOn } from '@render/clash/meet'
import { BODIES } from '@render/clash/bodies'
import type { Beat, BeatKind, Fate, Fighter, Frame, Gift, Strike, Tone, Way } from '@render/clash/types'
import { isFlesh, ROLES, type Role, type Tint } from '@render/flat/acting'
import { AMBER, BILE, BONE, DUST, HAZE, JADE, near, SOIL, SOOT, STATIC, STEEL, TAU, VOID, type Canvas } from '@render/flat/canvas'
import type { Push } from '@render/flat/motion'
import { LAYER, WHITE, type EffectName, type Spot } from '@render/flat/painter'
import { StuckThings } from '@render/flat/stuck'
import type { Combatant, EntityId, SimEvent, Unit } from '@sim/types'

type Impact = Extract<SimEvent, { kind: 'impact' }>

interface Hit {
  unit: Unit | null
  role: Role | null
  at: Spot
  floor: number
  dx: number
  dz: number
  wide: number
  fromX: number
  fromZ: number
}

const RUST: Tint = [0.72, 0.42, 0.24]
const FLESH: Tint = [0.62, 0.16, 0.13]
const TONES: Record<Tone, Tint> = { jade: JADE, bile: BILE, amber: AMBER, static: STATIC, void: VOID, bone: BONE, steel: STEEL, blood: FLESH, rust: RUST, soot: SOOT, sand: DUST, plain: WHITE }
const GLOWING: ReadonlySet<Tone> = new Set(['jade', 'static', 'void', 'amber'])
const LONG: Partial<Record<EffectName, number>> = { quill: 0.26, needle: 0.42, spear: 0.36, lance: 0.4, petal: 0.24, nail: 0.12 }
const BLUNT: ReadonlySet<EffectName> = new Set(['hole', 'crackle', 'seam', 'worm', 'stone'])
const STAYS = { long: 7, short: 3.2 }
const ANSWER_REST = 0.38
const BEAT_REST = 0.09
const SPARK_REACH = 0.85

export class Clashes {
  readonly stuck: StuckThings
  private readonly answered = new Map<EntityId, number>()
  private readonly struck = new Map<EntityId, number>()

  constructor(private readonly on: Canvas, private readonly push: (id: EntityId, push: Push, pause: boolean) => void, private readonly explode: (x: number, y: number, z: number, size: number) => void) {
    this.stuck = new StuckThings(on)
  }

  strikeOf(e: Impact, unit: Unit | null): Strike | null {
    const by = armOf(e.by, e.projectile)
    return by && strikeOn(by, this.frameOf(unit))
  }

  leapOf(u: Unit, target: Combatant): number {
    return isFighter(u.def.id) ? (strikeOn(u.def.id, this.frameOf(target.kind === 'unit' ? target : null))?.leap ?? 0) : 0
  }

  private frameOf(unit: Unit | null): Frame {
    if (!unit || !isFighter(unit.def.id)) return 'machine'
    const { frame } = BODIES[unit.def.id]
    return frame === 'flyer' && unit.status.grounded ? 'small' : frame
  }

  play(e: Impact, unit: Unit | null, at: Spot): void {
    const strike = this.strikeOf(e, unit)
    const by = armOf(e.by, e.projectile)
    if (!strike || !by) return
    const far = Math.hypot(e.x - e.fromX, e.y - e.fromY) || 1
    const hit: Hit = {
      unit, role: (unit && ROLES[unit.def.id]) ?? null, at, floor: this.on.groundAt(e.x, e.y), dx: (e.x - e.fromX) / far, dz: (e.y - e.fromY) / far, wide: unit?.def.radius ?? 0.9, fromX: e.fromX, fromZ: e.fromY,
    }
    // All three Echo cuts can land in the same tick. Offset only their
    // painted trails. The hit, blood and damage stay on the contact tick.
    if (by === 'echo') {
      const echo = this.on.world.combatant(e.sourceId)
      if (echo?.kind === 'unit' && echo.status.faint) {
        const side = echo.id % 2 ? 1 : -1
        this.on.bursts.add({ name: 'slash', x: at[0] - hit.dz * side * 0.22, y: at[1] + side * 0.13,
          z: at[2] + hit.dx * side * 0.22, span: 0.17, scale: 0.88, spin: side * 0.84,
          delay: side === 1 ? 0.055 : 0.11, tint: JADE, additive: 0.52, ahead: 1.3 })
        return
      }
    }
    if (!this.rested(this.struck, unit, BEAT_REST)) return
    if (unit) this.contact(e, hit, unit)
    for (const beat of strike.beats) this.perform(beat, hit)
    const target = unit?.def.id
    const extra = target && isFighter(target) ? signatureOf(by, target) : null
    if (extra && Math.random() < 0.6) for (const beat of extra.beats) this.perform(beat, hit)
    if (target && isFighter(target) && this.rested(this.answered, unit, ANSWER_REST)) for (const gift of BODIES[target].gives) this.give(gift, hit)
  }

  pushOf(strike: Strike, dx: number, dz: number, force: number, seed: number): Push {
    const side = seed % 2 ? 1 : -1
    const ways: Record<Way, readonly [number, number]> = { back: [dx, dz], aside: [dx * 0.45 - dz * side * 0.9, dz * 0.45 + dx * side * 0.9], toward: [-dx * 0.7, -dz * 0.7], down: [dx * 0.3, dz * 0.3], up: [dx * 0.6, dz * 0.6] }
    const [x, z] = ways[strike.way]
    return { dx: x, dz: z, force: force * strike.force }
  }

  fateOf(by: Fighter | null, victim: Fighter): Fate | null {
    if (!by) return null
    return signatureOf(by, victim)?.end ?? strikeOn(by, BODIES[victim].frame)?.end ?? null
  }

  private rested(when: Map<EntityId, number>, unit: Unit | null, rest: number): boolean {
    if (!unit) return true
    const { clock } = this.on
    if (clock - (when.get(unit.id) ?? -9) < rest) return false
    when.set(unit.id, clock)
    if (when.size > 600) for (const [id, at] of when) if (clock - at > 2) when.delete(id)
    return true
  }

  private contact(e: Impact, h: Hit, u: Unit): void {
    const [x, y, z] = h.at
    const air = u.def.air && !u.status.grounded
    const ahead = air ? LAYER.air + 0.33 : 1.3
    const aim = this.slant(h.dx, 0, h.dz)
    const { bursts } = this.on
    if (air) {
      // Ground-sorted sparks disappear behind a wing. Put the point of
      // contact just over the leading edge and shed fragments downwind.
      bursts.add({ name: 'seam', x, y, z, ahead, span: 0.21, spin: aim + 0.6,
        scale: 0.55 + h.wide * 0.5, tint: e.projectile === 'spit' ? BILE : STEEL, additive: 0.52 })
    }
    if (e.projectile === 'nail') {
      for (let i = -1; i <= 1; i++) bursts.add({ name: 'spark', x: x - h.dz * i * 0.21, y: y + i * 0.09,
        z: z + h.dx * i * 0.21, ahead, span: 0.115, delay: (i + 1) * 0.04, scale: 0.42, spin: aim, tint: AMBER, additive: 0.83, priority: 'detail' })
    } else if (e.projectile === 'beam' || e.projectile === 'bolt' || e.projectile === 'blade') {
      const hot = e.projectile === 'beam'
      bursts.add({ name: 'seam', x, y, z, ahead, span: hot ? 0.42 : 0.29, scale: 0.56 + h.wide * 0.35,
        spin: aim + (hot ? 0 : 0.72), tint: hot ? AMBER : JADE, additive: 0.68, grow: 0.5 })
    } else if (e.by === 'grasp' && e.sourceId !== u.id) {
      bursts.add({ name: 'glob', x, y, z, ahead, span: 0.24, scale: 0.4,
        drift: [0, 1.2, 0], tint: h.role?.blood ?? FLESH, additive: 0.28 })
    }
  }

  private tint(beat: Beat, h: Hit, otherwise: Tint): Tint {
    if (beat.tone === 'blood' && h.role) return h.role.blood
    return beat.tone ? TONES[beat.tone] : otherwise
  }

  private perform(b: Beat, h: Hit): void {
    this.acts[b.kind](b, h)
  }

  private readonly acts: Record<BeatKind, (b: Beat, h: Hit) => void> = {
    cut: (b, h) => this.repeat(b.n, (i) => this.on.bursts.add({ name: 'slash', x: h.at[0], y: h.at[1] + near(0.25), z: h.at[2], span: 0.2, scale: b.size * (0.55 + h.wide * 0.55), spin: this.slant(h.dx, 0, h.dz) + (i % 2 ? 2.4 : -0.5) + near(0.4), tint: this.tint(b, h, JADE), additive: 0.45, delay: i * 0.07, ahead: 1.2 })),
    stab: (b, h) => this.on.bursts.add({ name: 'seam', x: h.at[0] - h.dx * h.wide * 0.4, y: h.at[1], z: h.at[2] - h.dz * h.wide * 0.4, span: 0.16, scale: b.size * (0.65 + h.wide * 0.6), stretch: 1.2, spin: this.slant(h.dx, -0.5, h.dz), tint: this.tint(b, h, JADE), additive: 0.5, ahead: 1.2 }),
    jaws: (b, h) => {
      if (h.role?.body === 'machine') this.cone(h, b.size * 0.45, true, 0.03)
      this.repeat(2, () => this.stick({ ...b, thing: 'hole', tone: h.role && isFlesh(h.role) ? 'blood' : 'soot', size: b.size * 0.8 }, h))
      this.on.bursts.add({ name: 'dust', x: h.at[0], y: h.floor + 0.05, z: h.at[2], span: 0.45, scale: 0.6 + b.size * 0.5, tint: DUST, fade: 0.55, priority: 'detail' })
    },
    rake: (b, h) => this.repeat(b.n, (i) => {
      const off = (i - (b.n - 1) / 2) * 0.2 * b.size
      this.on.bursts.add({ name: 'seam', x: h.at[0] - h.dz * off + h.dx * near(0.2), y: h.at[1] + off * 0.7, z: h.at[2] + h.dx * off, span: 0.17, scale: b.size * (0.6 + h.wide * 0.6), spin: this.slant(h.dx, -0.25, h.dz) + near(0.3), tint: this.tint(b, h, BONE), additive: 0, fade: 0.8, delay: i * 0.025, ahead: 1.1 })
    }),
    rip: (b, h) => this.repeat(b.n, () => this.fling(this.stuffOf(h), h, b, -0.6)),
    slam: (b, h) => {
      const size = b.size * (0.5 + h.wide * 0.4)
      this.on.bursts.add({ name: 'dirt', x: h.at[0], y: h.floor + 0.45 * size, z: h.at[2], span: 0.6, scale: 0.85 * size, tint: SOIL, ahead: 0.7 })
      for (let i = 0; i < 4; i++) {
        const angle = i * (TAU / 4) + 0.6
        this.on.bursts.add({ name: 'dust', x: h.at[0], y: h.floor + 0.05, z: h.at[2], span: 0.75, scale: 1.2 * size, tint: DUST, fade: 0.75, drift: [Math.cos(angle) * 2.2 * size, 0.15, Math.sin(angle) * 1.6 * size], ahead: 0.6, priority: 'detail' })
      }
    },
    sparks: (b, h) => this.repeat(b.n, (i) => this.cone(h, b.size, i % 2 === 0, i * 0.04)),
    burn: (b, h) => this.repeat(b.n, (i) => this.on.bursts.add({ name: 'flame', x: h.at[0] + near(h.wide * 1.5), y: h.at[1] - 0.25 + near(0.4), z: h.at[2] + near(h.wide), span: 0.55 + Math.random() * 0.6, scale: b.size * (0.39 + h.wide * 0.32), additive: 0.58, delay: i * 0.05, drift: [h.dx * 0.3, 0.3, h.dz * 0.3], ahead: 0.6, priority: i > 1 ? 'detail' : 'clear' })),
    drip: (b, h) => this.repeat(b.n, (i) => this.on.bursts.add({ name: 'glob', x: h.at[0] + near(h.wide * 1.3), y: h.at[1] + near(0.3), z: h.at[2] + near(h.wide * 0.6), span: 0.6, scale: 0.3 * b.size, tint: this.tint(b, h, h.role?.blood ?? SOOT), additive: b.tone === 'amber' ? 0.7 : 0, drift: [near(0.5), 0.1, near(0.4)], gravity: 6, delay: i * 0.07, ahead: 0.9, priority: 'detail' })),
    spray: (b, h) => {
      if (h.role && isFlesh(h.role)) return
      this.cone(h, b.size * 0.8, false, 0.02)
      this.repeat(b.n, () => this.fling(this.stuffOf(h), h, b, 1))
    },
    hook: (b, h) => {
      if (h.unit) this.push(h.unit.id, { dx: -h.dx, dz: -h.dz, force: 3.2 * b.size }, false)
      this.on.bursts.add({ name: 'dust', x: h.at[0], y: h.floor + 0.05, z: h.at[2], span: 0.6, scale: 1, tint: DUST, fade: 0.7, drift: [h.dx, 0.2, h.dz], delay: 0.12, priority: 'detail' })
    },
    zap: (b, h) => this.repeat(b.n, (i) => this.on.bursts.add({ name: 'crackle', x: h.at[0] + near(h.wide * 1.2), y: h.at[1] + near(0.6), z: h.at[2] + near(h.wide * 0.6), span: 0.24, scale: b.size * (0.55 + h.wide * 0.45), spin: Math.random() * TAU, tint: this.tint(b, h, STATIC), additive: 1, delay: i * 0.075, ahead: 1 })),
    fold: (b, h) => this.fold(b, h),
    pierce: (b, h) => {
      const reach = h.wide * 0.9 + 0.35
      this.on.bursts.add({ name: 'seam', x: h.at[0] + h.dx * reach, y: h.at[1], z: h.at[2] + h.dz * reach, span: 0.16, scale: b.size * 1.1, stretch: 1.3, spin: this.slant(h.dx, 0, h.dz), tint: this.tint(b, h, JADE), additive: 0.5, ahead: 1 })
      this.cone(h, b.size * 0.7, false, 0)
    },
    stick: (b, h) => this.repeat(b.n, () => this.stick(b, h)),
    skid: (b, h) => this.repeat(b.n, (i) => this.on.bursts.add({ name: 'dust', x: h.at[0] - h.dx * h.wide * 0.4 + near(h.wide), y: h.floor + 0.04, z: h.at[2] - h.dz * h.wide * 0.4 + near(h.wide * 0.6), span: 0.7, scale: 0.7 + h.wide * 0.6, tint: DUST, fade: 0.7, drift: [-h.dx * 0.9, 0.25, -h.dz * 0.9], delay: i * 0.05, ahead: 0.2, priority: 'detail' })),
    wrap: (b, h) => this.repeat(b.n * 2, (i) => this.on.bursts.add({ name: b.thing ?? 'worm', x: h.at[0], y: h.at[1] - 0.2 + i * 0.16, z: h.at[2], span: 0.5, scale: b.size * (1.6 + h.wide * 1.8), grow: 0.62, spin: near(0.5), tint: this.tint(b, h, FLESH), delay: i * 0.05, ahead: 0.4 })),
    tramp: (b, h) => this.on.bursts.add({ name: 'dust', x: h.at[0], y: h.floor + 0.05, z: h.at[2], span: 0.6, scale: b.size * (0.8 + h.wide * 0.6), tint: this.tint(b, h, DUST), fade: 0.7, priority: 'detail' }),
    blast: (b, h) => this.repeat(b.n, (i) => (i === 0 ? this.explode(h.at[0] + near(0.3), h.at[1] - 0.4, h.at[2], b.size) : this.on.bursts.add({ name: 'boom', x: h.at[0] - h.dz * 0.5 * i, y: h.at[1], z: h.at[2] + h.dx * 0.5 * i, span: 0.6, scale: b.size * 0.8, additive: 0.3, delay: i * 0.11, ahead: 1.3 }))),
    punch: (b, h) => {
      const glow = this.tint(b, h, STATIC)
      const [x, z] = [h.at[0] - h.dx * h.wide * 0.5, h.at[2] - h.dz * h.wide * 0.5]
      this.on.bursts.add({ name: 'halo', x, y: h.at[1], z, span: 0.08, scale: 0.34 * b.size + 0.1, tint: glow, additive: 1, fade: 0.8, ahead: 1.4 })
      if (b.size > 0.8) for (const side of [-1, 1]) this.on.bursts.add({ name: 'dust', x: h.at[0], y: h.floor + 0.05, z: h.at[2], span: 0.6, scale: 0.9 + h.wide * 0.5, tint: DUST, fade: 0.75, drift: [-h.dz * side * 2.8, 0.15, h.dx * side * 2.8], ahead: 0.4, priority: 'detail' })
    },
    glow: (b, h) => this.repeat(b.n, () => this.stick({ ...b, thing: 'seam', tone: b.tone ?? 'jade' }, h)),
    drench: (b, h) => {
      const tint = this.tint(b, h, BILE)
      const hot = b.tone === 'amber' ? 0.6 : 0
      this.on.bursts.add({ name: 'splat', x: h.at[0], y: h.at[1] + 0.1, z: h.at[2], span: 0.5, scale: b.size * (0.5 + h.wide * 0.6), tint, additive: hot, ahead: 1 })
      this.on.bursts.add({ name: 'stain', x: h.at[0], y: h.floor, z: h.at[2], span: 6, scale: b.size * (0.35 + h.wide * 0.3), tint, fade: 0.55 })
      this.repeat(b.n + 1, (i) => this.on.bursts.add({ name: 'glob', x: h.at[0] + near(h.wide), y: h.at[1] + 0.1, z: h.at[2], span: 0.8, scale: 0.36 * b.size, tint, additive: hot, drift: [near(2.4) + h.dx, 1.4 + Math.random() * 1.6, near(1.8) + h.dz], gravity: 8, delay: i * 0.02, ahead: 1, priority: 'detail' }))
    },
    chill: (b, h) => this.repeat(b.n, (i) => this.on.bursts.add({ name: 'smoke', x: h.at[0] + near(h.wide), y: h.at[1] + 0.2, z: h.at[2], span: 0.9 + Math.random() * 0.5, scale: b.size * (0.6 + h.wide * 0.4), grow: 1.6, tint: this.tint(b, h, HAZE), fade: 0.65, additive: b.tone && GLOWING.has(b.tone) ? 0.4 : 0, drift: [0.2, 0.7, 0], delay: i * 0.08, ahead: 0.8, priority: 'detail' })),
  }

  private give(g: Gift, h: Hit): void {
    const { bursts } = this.on
    const tint = g.tone === 'blood' && h.role ? h.role.blood : TONES[g.tone]
    const additive = GLOWING.has(g.tone) ? 0.6 : 0
    const base = { name: g.thing, tint, additive, priority: 'detail' as const, ahead: 0.9 }
    const around = (): Spot => [h.at[0] + near(h.wide), h.at[1] + near(0.35), h.at[2] + near(h.wide * 0.6)]
    this.repeat(g.n, (i) => {
      const [x, y, z] = around()
      const lean = Math.random() * TAU
      switch (g.style) {
        case 'spill': return bursts.add({ ...base, x, y, z, span: 1.6, scale: g.size, spin: lean, drift: [near(1.6) + h.dx * 0.6, 1 + Math.random(), near(1.2) + h.dz * 0.6], gravity: 8, whirl: near(10) })
        case 'spurt': return bursts.add({ ...base, x, y, z, span: 0.7, scale: g.size, spin: lean, drift: [h.dx * (1.6 + Math.random()) + near(1.4), 1.6 + Math.random() * 1.4, h.dz * (1.6 + Math.random()) + near(1)], gravity: 9, delay: i * 0.03 })
        case 'flutter': return bursts.add({ ...base, x, y, z, span: 1.5, scale: g.size, spin: lean, drift: [h.dx * 0.9 + near(1), 0.5 + Math.random() * 0.7, h.dz * 0.7 + near(0.6)], gravity: 1.3, whirl: near(7) })
        case 'shed': return bursts.add({ ...base, x, y, z, span: 2, scale: g.size, spin: lean, drift: [-h.dx * 1.2 + near(1.6), 1.8 + Math.random() * 1.6, -h.dz + near(1.2)], gravity: 9, whirl: near(12), priority: 'clear' })
        case 'jet': return this.leak(g, h)
        case 'puff': return bursts.add({ ...base, x, y, z, span: 1, scale: g.size, grow: 1.7, fade: 0.6, additive: 0, drift: [h.dx * 0.5, 0.6, h.dz * 0.4], delay: i * 0.1 })
        case 'flicker': return bursts.add({ ...base, x: h.at[0], y: h.at[1] + near(0.2), z: h.at[2], span: 0.26, scale: g.size, grow: g.thing === 'ripple' ? 1.5 : 1, additive: g.thing === 'ripple' ? 0.6 : 1, delay: i * 0.08, priority: 'clear' })
      }
    })
  }

  private leak(g: Gift, h: Hit): void {
    const side = Math.random() < 0.5 ? 1 : -1
    const [dx, dz] = [-h.dz * side, h.dx * side]
    for (let i = 0; i < 5; i++) this.on.bursts.add({ name: 'flame', x: h.at[0], y: h.at[1] + 0.1, z: h.at[2], span: 0.32, scale: g.size * 0.6, grow: 1.6, spin: this.slant(dx, 0.4, dz) - Math.PI / 2, additive: 0.8, drift: [dx * 3, 1, dz * 3], delay: i * 0.05, ahead: 1, priority: 'detail' })
  }

  private fold(b: Beat, h: Hit): void {
    const { bursts } = this.on
    const size = b.size * (0.45 + h.wide * 0.5)
    bursts.add({ name: 'lens', x: h.at[0], y: h.at[1], z: h.at[2], span: 0.42, scale: size * 1.25, grow: 0.35, tint: VOID, additive: 0.15, fade: 0.85, ahead: 1.1 })
    this.repeat(b.n * 2 + 2, (i) => {
      const angle = i * 2.4 + Math.random()
      const far = 0.7 + h.wide + Math.random() * 0.5
      const span = 0.4
      const [ox, oz] = [Math.cos(angle) * far, Math.sin(angle) * far * 0.8]
      bursts.add({ name: i % 3 ? 'stone' : 'dust', x: h.at[0] + ox, y: h.floor + 0.1, z: h.at[2] + oz, span, scale: i % 3 ? 0.6 + Math.random() * 0.4 : 0.9, spin: angle, tint: i % 3 ? VOID : DUST, fade: 0.9, drift: [-ox / span, (h.at[1] - h.floor) / span, -oz / span], whirl: 5, ahead: 0.8, priority: 'detail' })
    })
  }

  private stick(b: Beat, h: Hit): void {
    if (!h.unit || !b.thing) return
    const facing = this.on.headingOf(h.unit)
    const long = LONG[b.thing] ?? 0
    const blunt = BLUNT.has(b.thing)
    const plate = h.unit.def.id === 'breaker' && (b.thing === 'seam' || b.thing === 'petal')
    const from = Math.atan2(-h.dz, -h.dx) + near(plate ? 0.24 : blunt ? 1.6 : 0.7)
    this.stuck.add(h.unit.id, {
      thing: b.thing, tint: this.tint(b, h, WHITE), size: b.size * (blunt ? 0.8 + h.wide * 0.5 : 0.9), additive: b.tone && GLOWING.has(b.tone) ? 0.5 : 0, side: from - facing,
      out: h.wide * (plate ? 0.84 : 0.42) + long * 0.55 * b.size, high: h.at[1] - this.on.spotOf(h.unit)[1] + near(0.3), lean: 0.35 + Math.random() * 0.4, born: this.on.clock, span: b.thing === 'crackle' || b.thing === 'seam' ? STAYS.short : STAYS.long, frames: this.on.painter.frames(b.thing),
    })
  }

  private fling(thing: EffectName, h: Hit, b: Beat, forward: number): void {
    const speed = 1.4 + Math.random() * 2
    this.on.bursts.add({
      name: thing, x: h.at[0], y: h.at[1], z: h.at[2], span: 1.7, scale: b.size * (0.7 + Math.random() * 0.7), spin: Math.random() * TAU, tint: this.tint(b, h, this.stuffTint(h)), drift: [h.dx * speed * forward + near(1.8), 2 + Math.random() * 2, h.dz * speed * forward + near(1.4)],
      gravity: thing === 'rag' ? 4 : 9, whirl: near(16), ahead: 1, priority: 'detail',
    })
  }

  private cone(h: Hit, size: number, bounced: boolean, delay: number): void {
    const way = bounced ? -1 : 1
    const reach = h.wide * (bounced ? 0.6 : 0.8)
    const spin = this.slant(h.dx * way, bounced ? 0.5 : 0.15, h.dz * way) + near(0.4)
    const scale = size * 0.75
    const [x, z] = [h.at[0] + h.dx * way * reach, h.at[2] + h.dz * way * reach]
    this.on.bursts.add({ name: 'cone', x: x + Math.cos(spin) * SPARK_REACH * scale, y: h.at[1] + Math.sin(spin) * SPARK_REACH * scale, z, span: 0.34, scale, spin, additive: 1, delay, ahead: 1.2 })
  }

  private stuffOf(h: Hit): EffectName {
    if (!h.role || h.role.body === 'machine') return 'scrap'
    return h.role.body === 'glass' ? 'shard' : 'rag'
  }

  private stuffTint(h: Hit): Tint {
    if (!h.role || h.role.body === 'machine') return WHITE
    return h.role.body === 'glass' ? JADE : FLESH
  }

  private slant(dx: number, dy: number, dz: number): number {
    return Math.atan2(dy * 0.5735 - dz * 0.8192, dx)
  }

  private repeat(n: number, act: (i: number) => void): void {
    for (let i = 0; i < n; i++) act(i)
  }
}
