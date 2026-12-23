import { isFlesh, ROLES, type Tint } from '@render/flat/acting'
import type { Canvas } from '@render/flat/canvas'
import { isBlast, type Corpse } from '@render/flat/fallen'
import { COS, SIN } from '@render/flat/field'
import { LAYER, type Spot } from '@render/flat/painter'
import { isUnitId, UNITS } from '@sim/factions'
import { Rng } from '@sim/rng'
import type { SimEvent } from '@sim/types'

// Fresh spray and old stains use the same pigment as the unit's death animation.
const pigment = (base: Tint, brightness: number): Tint => [base[0] * brightness, base[1] * brightness, base[2] * brightness]

// Ramp shared across all drops of the same species. A wet stain loses its
// bright edge quickly, then darkens slowly into the underlying terrain.
const ramps = new Map<Tint, Tint[]>()
function stains(base: Tint): Tint[] {
  let ramp = ramps.get(base)
  if (!ramp) {
    ramp = Array.from({ length: 64 }, (_, i) => pigment(base, 1.27 - 0.49 * (1 - Math.exp(-i * 0.18)) - (0.28 * i) / 63))
    ramps.set(base, ramp)
  }
  return ramp
}
const LIMIT = 480
const GRAVITY = 15
type Hit = Extract<SimEvent, { kind: 'impact' | 'death' }>
const dryDeath = (fate: Corpse['fate']) => fate === 'char' || fate === 'implode' || fate === 'zap' || fate === 'melt'

interface Drop {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  tint: Tint
  ramp: Tint[]
  stretch: number
  scale: number
  spin: number
  frame: number
  pool: boolean
  chunk: boolean
  settled: boolean
  age: number
  span: number
}

// Particle randomness stays out of the simulation and its replay seed.
export class Blood {
  private readonly rng = new Rng(11983)
  private readonly drops: Drop[] = []
  private readonly last = new Map<number, number>()
  constructor(private readonly on: Canvas) {}

  get count(): number {
    return this.drops.length
  }

  hit(e: Hit, origin?: Spot, fate: Corpse['fate'] = null): void {
    const { world, clock, bursts } = this.on
    const fatal = e.kind === 'death'
    const target = fatal ? null : world.combatant(e.targetId)
    const id = fatal ? e.defId : target?.def.id
    if (!id || !isUnitId(id)) return
    const role = ROLES[id]
    if (!role || !isFlesh(role)) return
    if (fatal && (dryDeath(fate) || e.blow.cause === null || e.blow.cause === 'burn' || e.blow.cause === 'flame')) return
    if (!fatal) {
      if (target?.kind !== 'unit' || target.dead || target.status.faint || e.projectile === 'flame' || e.projectile === 'pull') return
      if (clock - (this.last.get(target.id) ?? -1) < 0.145) return
      this.last.set(target.id, clock)
    }
    const def = UNITS[id],
      tint = pigment(role.blood, 1.48)
    const spot = target?.kind === 'unit' ? this.on.spotOf(target) : origin
    const x = spot?.[0] ?? e.x,
      z = spot?.[2] ?? e.y
    const y = (spot?.[1] ?? this.on.groundAt(x, z) + (fatal && e.air ? role.lift : 0)) + def.height * 0.49
    if (!this.on.inView(x, y, z)) return
    const from = fatal ? e.blow : e
    const dx = e.x - from.fromX,
      dz = e.y - from.fromY
    const angle = dx * dx + dz * dz < 0.01 ? this.rng.range(-Math.PI, Math.PI) : Math.atan2(dz, dx)
    const cause = fatal ? e.blow.cause : e.projectile
    const explosive = isBlast(cause)
    const heavy = fatal && (explosive || cause === 'bite' || def.radius > 0.78 || fate === 'cleave' || fate === 'shred')
    const drained = fate === 'drain'
    const size = (0.52 + def.radius * 0.62) * (drained ? 0.46 : fatal ? 1.32 : 0.67)
    // A compact mist at the wound. Large fragments and streaks carry the
    // direction, so a firing line never produces a wall of opaque red flowers.
    const dense = this.drops.length > 300
    if (!drained && (!dense || fatal))
      bursts.add({
        name: 'gore',
        x,
        y,
        z,
        scale: size * (heavy ? 0.74 : 0.61),
        span: fatal ? 0.26 : 0.16,
        fade: dense ? 0.48 : 0.76,
        tint,
        spin: Math.atan2(-SIN * Math.sin(angle), Math.cos(angle)) + this.rng.range(-0.24, 0.24),
        stretch: 1.28,
        ahead: 1.1,
        priority: fatal ? 'clear' : 'detail',
      })
    const n = drained ? 3 : dense ? (fatal ? 6 : 2) : heavy ? 13 : fatal ? 9 : 4
    const ramp = stains(role.blood)
    for (let i = 0; i < n; i++) {
      const chunk = fatal && !drained && i < (heavy ? 3 : 1)
      const back = !explosive && !chunk && this.rng.next() < 0.17
      const theta = angle + (back ? Math.PI : 0) + this.rng.range(-1, 1) * (explosive ? Math.PI : chunk ? 1.28 : 0.52)
      const speed = this.rng.range(0.8, heavy ? 6.1 : fatal ? 4.8 : 3.1) * (drained ? 0.12 : back ? 0.44 : chunk ? 0.69 : 1)
      this.drops.push({
        x,
        y,
        z,
        vx: Math.cos(theta) * speed,
        vz: Math.sin(theta) * speed,
        vy: drained ? 0.1 : this.rng.range(0.15, heavy ? 4.6 : fatal ? 3.4 : 2.2),
        stretch: 1,
        ramp,
        tint,
        scale: this.rng.range(0.61, 1.23) * (chunk ? 0.26 : 0.097) * size,
        spin: theta,
        frame: this.rng.int(5),
        chunk,
        pool: false,
        settled: false,
        age: 0,
        span: this.rng.range(0.62, 1) * (chunk ? 9 : fatal ? 6 : 2.6),
      })
    }
    if (this.drops.length > LIMIT) this.drops.splice(0, this.drops.length - LIMIT)
  }

  // Replace alternate dust kicks on wounded runners. Never reveal hidden
  // units and relinquish this detail first when a large fight fills the budget.
  trail(base: Tint, x: number, y: number, z: number, heading: number, wide: number): void {
    if (this.drops.length >= 160) return
    const ramp = stains(base)
    this.drops.push({
      x,
      y,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      spin: Math.atan2(-SIN * Math.sin(heading), Math.cos(heading)),
      frame: this.rng.int(5),
      scale: Math.min(0.4, 0.13 + wide * 0.28) * this.rng.range(0.68, 1.12),
      tint: ramp[0],
      ramp,
      stretch: this.rng.range(1.35, 2.1),
      chunk: false,
      pool: false,
      settled: true,
      age: 0,
      span: this.rng.range(3, 5),
    })
  }

  contact(c: Corpse, offset?: readonly [number, number]): void {
    const role = ROLES[c.id]
    if (!role || !isFlesh(role) || !c.cause || dryDeath(c.fate) || c.cause === 'burn' || c.cause === 'flame') return
    const x = c.x + (offset?.[0] ?? 0),
      z = c.z + (offset?.[1] ?? 0)
    const y = offset ? this.on.groundAt(x, z) : c.ground
    const size = (0.68 + UNITS[c.id].radius * 1.35) * (c.fate === 'drain' ? 0.4 : c.fate === 'crush' ? 1.28 : 1)
    const speed = Math.hypot(c.vx, c.vz)
    if (speed > 0.45 && this.on.inView(x, y, z))
      this.on.bursts.add({
        name: 'splat',
        x,
        y: y + 0.04,
        z,
        span: 0.19,
        scale: size * (isBlast(c.cause) ? 0.85 : 0.46),
        fade: 0.54,
        tint: pigment(role.blood, 1.3),
        ahead: 0.12,
      })
    // The thin end of a skid stops at the impact point even while the body slides.
    const ramp = stains(role.blood)
    if (speed > 0.75 && this.drops.length < 300) {
      const length = Math.min(speed * 0.28, 0.85)
      const sx = x + (c.vx * length * 0.5) / speed,
        sz = z + (c.vz * length * 0.5) / speed
      this.drops.push({
        x: sx,
        y: this.on.groundAt(sx, sz),
        z: sz,
        vx: 0,
        vy: 0,
        vz: 0,
        spin: Math.atan2(-SIN * c.vz, c.vx),
        frame: this.rng.int(5),
        scale: 0.32 * size,
        tint: ramp[0],
        ramp,
        stretch: 2.2 + length * 2,
        chunk: false,
        pool: false,
        settled: true,
        age: 0,
        span: 12,
      })
    }
    // Anchor a single spreading pool at the actual point of contact.
    this.drops.push({
      x,
      y,
      z,
      vx: c.vx,
      vy: 0,
      vz: c.vz,
      tint: ramp[0],
      ramp,
      stretch: 1 + Math.min(0.6, speed * 0.16),
      scale: size * (1.24 + c.seed * 0.32),
      spin: speed > 0.04 ? Math.atan2(-SIN * c.vz, c.vx) : c.seed * Math.PI,
      frame: this.rng.int(5),
      pool: true,
      chunk: false,
      settled: true,
      age: 0,
      span: 24 + c.seed * 9,
    })
    if (this.drops.length > LIMIT) this.drops.shift()
  }

  private advance(d: Drop, dt: number): void {
    const steps = Math.ceil(dt * 60)
    const h = dt / steps
    const drag = Math.exp(-h * (d.chunk ? 0.24 : 1.55))
    for (let i = 0; i < steps && !d.settled; i++) {
      d.vx *= drag
      d.vz *= drag
      d.x += d.vx * h
      d.z += d.vz * h
      d.y += (d.vy - 0.5 * GRAVITY * h) * h
      d.vy -= GRAVITY * h
      if (d.chunk) d.spin += h * 8
      const floor = this.on.groundAt(d.x, d.z)
      if (d.y > floor) continue
      d.y = floor
      if (d.chunk && d.vy < -4.8) {
        d.vy *= -0.13
        d.vx *= 0.28
        d.vz *= 0.28
        continue
      }
      if (!d.chunk) d.spin = Math.atan2(-SIN * d.vz, d.vx)
      d.settled = true
    }
    if (!d.chunk) {
      const vertical = (d.settled ? 0 : COS * d.vy) - SIN * d.vz
      if (!d.settled) d.spin = Math.atan2(vertical, d.vx)
      const speed = Math.sqrt(d.vx * d.vx + vertical * vertical)
      d.stretch = d.settled ? 1 + Math.min(1.45, speed * 0.37) : 1 + Math.min(2.4, speed * 0.37)
    }
  }

  draw(dt: number): void {
    const { painter, clock } = this.on
    for (const [id, t] of this.last) if (clock - t > 0.2) this.last.delete(id)
    let kept = 0
    for (const d of this.drops) {
      d.age += dt
      if (d.age >= d.span) continue
      this.drops[kept++] = d
      if (!d.settled && dt > 0) this.advance(d, dt)
      if (!this.on.inView(d.x, d.y, d.z)) continue
      const smear = d.settled && !d.chunk
      const age = Math.min(1, d.age / d.span)
      const scale = d.pool ? d.scale * (d.age > 3 ? 1 : 1 - 0.78 * Math.exp(-1.6 * d.age)) : d.scale * (smear ? 1.54 : 1)
      const tint = d.settled ? d.ramp[Math.floor(age * 63)] : d.tint
      painter.fluid(smear ? 'puddle' : d.chunk ? 'fragment' : 'drop', {
        frame: d.frame,
        order: d.settled ? LAYER.stain + d.z + 1 : d.z + 1.5,
        x: d.x,
        y: d.y,
        z: d.z,
        spin: d.spin,
        scale,
        stretch: d.stretch,
        tint,
        fade: Math.min(1, (1 - age) * 4) * (d.settled ? 0.83 : 1),
      })
    }
    this.drops.length = kept
  }
}
