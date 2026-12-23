import { ARMS } from '@render/clash/arms'
import { armOf } from '@render/clash/meet'
import type { Arm } from '@render/clash/types'
import { ROLES, type Role } from '@render/flat/acting'
import { AMBER, BILE, chance, DUST, HAZE, JADE, near, SOIL, STATIC, TAU, type Canvas } from '@render/flat/canvas'
import type { Clashes } from '@render/flat/clashes'
import { Launches, sagging, slant, tintOf } from '@render/flat/launches'
import type { Magnetism } from '@render/flat/magnetism'
import { blowOf, KICKBACK, SHOT_FORCE, weigh, type Push } from '@render/flat/motion'
import { LAYER, WHITE, type Spot } from '@render/flat/painter'
import { muzzleOf } from '@render/flat/turrets'
import type { Combatant, EntityId, Projectile, SimEvent, Unit } from '@sim/types'

type Fire = Extract<SimEvent, { kind: 'fire' }>
type Impact = Extract<SimEvent, { kind: 'impact' }>

interface Tether {
  kind: 'cable' | 'tangle' | 'pull'
  stroke: number
  from: EntityId
  to: EntityId
  until: number
  since: number
}

const TETHER_SECONDS = { held: 3, brief: 0.45 }
const BLAST_EDGE = 0.8
const PIERCED = 1.6
const FLIES: ReadonlySet<Arm['launch']> = new Set(['coil', 'rail', 'powder', 'nailgun', 'rocket', 'winch', 'release', 'spines', 'spit', 'mortar', 'string', 'rings', 'shed', 'splinter'])
const SKY_ARC = 0.25

const pacing: Record<Arm['pace'], (t: number) => number> = { even: (t) => t, burn: (t) => t ** 1.7, fall: (t) => t, drag: (t) => 1 - (1 - t) ** 1.25 }

export class Shots {
  readonly launches: Launches
  private tethers: Tether[] = []
  private readonly origins = new WeakMap<Projectile, Spot>()

  constructor(private readonly on: Canvas, private readonly clashes: Clashes, private readonly magnetism: Magnetism, private readonly push: (id: EntityId, push: Push, pause: boolean) => void) {
    this.launches = new Launches(on)
  }

  draw(dt: number, alpha: number): void {
    for (const p of this.on.world.projectiles) this.drawProjectile(p, dt, alpha)
    this.launches.draw(dt)
    this.tethers = this.tethers.filter((t) => this.drawTether(t))
  }

  fired(e: Fire): void {
    const source = this.on.world.combatant(e.sourceId)
    if (source?.kind !== 'unit') return
    const role = ROLES[source.def.id]
    const heading = Math.atan2(e.ty - e.y, e.tx - e.x)
    if (!role) return
    if (!e.projectile) return this.swing(source, role, heading, e)
    const kick = KICKBACK[e.projectile]
    if (kick) this.push(source.id, { dx: -Math.cos(heading), dz: -Math.sin(heading), force: kick }, false)
    const by = armOf(source.def.id, e.projectile)
    const arm = by && ARMS[by]
    if (!arm) return
    const target = this.on.world.units.find((u) => Math.abs(u.x - e.tx) < 0.05 && Math.abs(u.y - e.ty) < 0.05) ?? null
    this.launches.let({ unit: source, role, arm, from: this.muzzleAt(source, role, heading, 0), to: this.bodyOf(e.tx, e.ty, target), heading, far: Math.hypot(e.tx - e.x, e.ty - e.y) })
  }

  landed(e: Impact): Unit | null {
    const { on, clashes } = this
    const target = on.world.combatant(e.targetId)
    // Lobbed attacks land at the old coordinate. A unit that cleared the
    // blast radius cannot take a direct hit or carry its impact effects.
    const unit = target?.kind === 'unit' && (!e.splash || Math.hypot(target.x - e.x, target.y - e.y) < e.splash + target.def.radius) ? target : null
    const by = armOf(e.by, e.projectile)
    const arm = by && ARMS[by]
    const strike = clashes.strikeOf(e, unit)
    const spot = unit ? this.edgeOf(e, unit) : ([e.x, on.groundAt(e.x, e.y) + 0.5, e.y] as const)
    const { dx, dz } = this.away(e, 0)
    if (e.splash > 0 && e.projectile && e.projectile !== 'flame') this.shove(e)
    else if (unit && e.projectile && strike) this.push(unit.id, clashes.pushOf(strike, dx, dz, SHOT_FORCE[e.projectile] ?? 0, unit.id + unit.attackSeq), false)
    if (!e.projectile) this.struck(e, unit, dx, dz)
    if (e.projectile && arm) this.ground(e, arm, unit)
    clashes.play(e, unit, spot)
    if (unit && (arm?.launch === 'winch' || e.by === 'tangle' || e.projectile === 'pull')) this.tie(e, unit)
    if (arm?.launch === 'shed' || arm?.launch === 'splinter') this.callBack(e, arm, spot)
    return unit
  }

  explode(x: number, y: number, z: number, splash: number): void {
    const { bursts } = this.on
    const size = Math.max(0.35, splash)
    bursts.add({ name: 'gleam', x, y: y + 0.4, z, span: 0.07, scale: 1.2 * size, additive: 1, fade: 0.8, ahead: 2 })
    bursts.add({ name: 'boom', x, y: y + 0.55 * size, z, span: 0.34 + 0.3 * Math.min(1, size), scale: size * 0.85, spin: near(0.8), additive: 0.12, ahead: 0.7 })
    if (size < 0.75) return
    bursts.add({ name: 'dirt', x, y: y + 0.5 * size, z, span: 0.75, scale: 0.9 * size, tint: SOIL, ahead: 0.9 })
    bursts.add({ name: 'scorch', x, y, z, span: 16, scale: 0.8 * size, fade: 0.8 })
    for (let i = 0; i < 2; i++) bursts.add({ name: 'smoke', x: x + near(size), y: y + 0.7, z, span: 1.45, scale: 1.45 * size, tint: HAZE, fade: 0.41, delay: 0.3 + i * 0.16, drift: [0.4, 0.7, 0], priority: 'detail' })
  }

  splash(at: Spot, size: number): void {
    const [x, y, z] = at
    this.on.bursts.add({ name: 'splat', x, y, z, span: 0.5, scale: size, tint: BILE, ahead: 1 })
    this.on.bursts.add({ name: 'stain', x, y: this.on.groundAt(x, z), z, span: 7, scale: 0.65 * size, tint: BILE, fade: 0.6 })
  }

  eruption(x: number, y: number, z: number, heading: number): void {
    const { bursts } = this.on
    const [dx, dz] = [Math.cos(heading), Math.sin(heading)]
    bursts.add({ name: 'dirt', x, y: y + 0.45, z, span: 0.62, scale: 1.05, tint: SOIL, ahead: 0.7 })
    for (const side of [-1, 0, 1]) bursts.add({ name: 'dust', x, y: y + 0.05, z, span: 0.9, scale: 1.1, tint: DUST, fade: 0.8, drift: [dx * 0.9 - dz * side * 1.5, 0.35, dz * 0.9 + dx * side * 1.5], ahead: 0.6 })
  }

  private muzzleAt(u: Unit, role: Role, heading: number, barrel: number): Spot {
    const works = role.works?.muzzles
    const at = works ? works[barrel % works.length] : role.muzzle
    return this.launches.at(u, at ?? { ahead: u.def.radius, aside: 0, high: 0.6 }, works ? this.on.headingOf(u) : heading, role.scale)
  }

  private bodyOf(x: number, z: number, u: Unit | null): Spot {
    const [, y] = u ? this.on.spotOf(u) : [0, this.on.groundAt(x, z)]
    return [x, y + (u ? Math.min(1.1, 0.25 + u.def.height * 0.4) : 0.35), z]
  }

  private edgeOf(e: Impact, u: Unit): Spot {
    const { dx, dz } = this.away(e, 0)
    const [sx, , sz] = this.on.spotOf(u)
    const edge = u.def.radius * (e.projectile ? 0.35 : e.by === 'glaive' && u.def.id === 'breaker' ? 0.94 : 0.6)
    return [sx - dx * edge, this.bodyOf(e.x, e.y, u)[1], sz - dz * edge]
  }

  private mouthOf(p: Projectile, source: Combatant | null, heading: number): Spot {
    const ground = this.on.groundAt(p.sx, p.sy)
    if (source?.kind !== 'building') return [p.sx, ground + 0.8, p.sy]
    return muzzleOf(source.def.id, source.x, this.on.groundAt(source.x, source.y), source.y, heading) ?? [p.sx, ground + 0.8 + source.def.height * 0.6, p.sy]
  }

  private drawProjectile(p: Projectile, dt: number, alpha: number): void {
    const by = armOf(p.from, p.kind)
    const arm = by && ARMS[by]
    if (!arm || !FLIES.has(arm.launch)) return
    const { on } = this
    const source = on.world.combatant(p.sourceId)
    const role = source?.kind === 'unit' ? ROLES[source.def.id] : undefined
    const heading = Math.atan2(p.ty - p.sy, p.tx - p.sx)
    // A round has left the barrel. Recoil or a turn of the hull cannot
    // bend the path behind it. The harpoon's cable still follows the winch.
    let start = this.origins.get(p)
    if (!start) {
      start = source?.kind === 'unit' && role ? this.muzzleAt(source, role, heading, 0) : this.mouthOf(p, source, heading)
      this.origins.set(p, start)
    }
    const target = on.world.combatant(p.targetId)
    const aimed = target?.kind === 'unit' && (!p.splash || target.def.air) ? target : null
    const end = this.bodyOf(p.tx, p.ty, aimed)
    const time = Math.max(0, Math.min(1, (p.t + (alpha - 1) * 0.05) / p.duration))
    if (this.magnetism.stop(p, start, end, time)) return
    const reach = Math.hypot(end[0] - start[0], end[2] - start[2])
    const [c, s] = [Math.cos(heading), Math.sin(heading)]
    const arc = arm.arc * (aimed?.def.air ? SKY_ARC : 1)
    const path = (raw: number, i: number): Spot => {
      const delay = i * arm.stagger
      const t = pacing[arm.pace](Math.max(0, raw - delay) / (1 - delay))
      const spread = (i - (arm.count - 1) / 2) * arm.gap * (1 - t * 0.55)
      const bend = Math.sin(Math.PI * t) * arm.bend * reach * (i % 2 ? 1 : -1)
      const down = arm.pace === 'fall' ? t * t : t
      return [start[0] + (end[0] - start[0]) * t - s * (spread + bend), start[1] + (end[1] - start[1]) * down + 4 * arc * reach * t * (1 - t) + Math.abs(spread) * 0.15, start[2] + (end[2] - start[2]) * t + c * (spread + bend)]
    }
    for (let i = 0; i < arm.count; i++) {
      if (i > 0 && time <= i * arm.stagger) continue
      const [x, y, z] = path(time, i)
      if (!on.inView(x, y, z)) continue
      const [a, b] = [path(Math.max(0, time - 0.04), i), path(Math.min(1, time + 0.04), i)]
      const along = slant(b[0] - a[0], b[1] - a[1], b[2] - a[2])
      const frames = on.painter.frames(arm.thing)
      on.painter.effect({ name: arm.thing, frame: Math.floor(on.clock * 18 + p.id + i) % frames, order: LAYER.shot + z, x, y, z, spin: arm.turns ? along + time * arm.turns * TAU * (i % 2 ? -1 : 1) : along, scale: arm.scale * (p.pierces ? PIERCED : 1), tint: tintOf(arm), additive: arm.additive, fade: 1, lift: 0.8 })
      if (arm.gleam) on.painter.effect({ name: arm.tone === 'jade' ? 'halo' : 'gleam', frame: 0, order: LAYER.shot + z, x, y, z, spin: 0, scale: arm.gleam, tint: arm.tone === 'jade' ? JADE : WHITE, additive: 1, fade: 0.9, lift: 0.8 })
      this.leaveTrail(arm, a, dt)
    }
    if (arm.launch === 'winch') this.payOut(source?.kind === 'unit' && role ? this.muzzleAt(source, role, heading, 0) : start, path(time, 0), 0.1 + 0.35 * time * (1 - time) * reach * 0.4)
  }

  private payOut(from: Spot, to: Spot, sag: number): void {
    const { painter } = this.on
    if (!this.on.inView(...from) || !this.on.inView(...to)) return
    const points = sagging(from, to, sag, 8)
    for (let i = 0; i < 8; i++) painter.line(points[i] as Spot, points[i + 1] as Spot, { name: 'cable', thick: 0.8, tint: WHITE, additive: 0, fade: 1, order: LAYER.shot + to[2] })
  }

  private leaveTrail(arm: Arm, [x, y, z]: Spot, dt: number): void {
    if (!arm.trail) return
    const { bursts } = this.on
    switch (arm.trail) {
      case 'smoke':
        if (chance(85, dt)) bursts.add({ name: 'smoke', x, y, z, span: 0.75, scale: 0.34 * arm.scale, grow: 1.9, tint: HAZE, fade: 0.6, drift: [near(0.3), 0.25, near(0.3)], priority: 'detail' })
        return
      case 'drip':
        if (chance(26, dt)) bursts.add({ name: 'glob', x, y, z, span: 0.5, scale: 0.24 * arm.scale, tint: BILE, drift: [near(0.6), 0.1, near(0.6)], gravity: 8, priority: 'detail' })
        return
      case 'slag':
        if (chance(34, dt)) bursts.add({ name: 'glob', x, y, z, span: 0.6, scale: 0.22, tint: AMBER, additive: 0.9, drift: [near(1.2), 0.2, near(1)], gravity: 6, priority: 'detail' })
        if (chance(20, dt)) bursts.add({ name: 'smoke', x, y, z, span: 0.8, scale: 0.4, grow: 1.6, tint: HAZE, fade: 0.5, priority: 'detail' })
        return
      case 'light':
        if (chance(30, dt)) bursts.add({ name: 'mote', x, y, z, span: 0.3, scale: 0.5, tint: JADE, additive: 0.6, priority: 'detail' })
    }
  }

  private drawTether(t: Tether): boolean {
    const { world, clock } = this.on
    const [a, b] = [world.combatant(t.from), world.combatant(t.to)]
    if (a?.kind !== 'unit' || b?.kind !== 'unit' || world.time > t.until) return false
    const role = ROLES[a.def.id]
    if (!role) return true
    const [ax, ay, az] = this.on.spotOf(a)
    const [bx, by, bz] = this.on.spotOf(b)
    if (!this.on.inView(ax, ay, az) || !this.on.inView(bx, by, bz)) return true
    const end: Spot = [bx, by + Math.min(1.2, b.def.height * 0.53), bz]
    const age = clock - t.since
    if (t.kind === 'tangle') {
      if (Math.hypot(ax - bx, az - bz) > a.def.radius + b.def.radius + 1.25) return false
      const pull = Math.sin(Math.PI * Math.min(1, age / 0.54))
      const r = b.def.radius
      const order = Math.max(az, bz) + 0.3
      for (const side of [-1, 1]) {
        const x = bx + side * r * 0.48
        const z = bz + r * (0.63 - 0.32 * pull)
        const y = by + b.def.height * (0.34 + side * 0.1)
        const fade = Math.min(1, Math.max(0, (0.54 - age) * 8))
        this.on.painter.line([ax, ay + 0.36, az + side * 0.18], [x, y, z],
          { name: 'cable', order, thick: 2.25, tint: [1, 0.58, 0.24], additive: 0.42, fade })
        this.on.painter.effect({ name: 'worm', frame: 0, order, x, y, z,
          spin: side * (0.54 + 0.39 * pull), scale: (0.92 + r) * (1.2 - 0.31 * pull),
          tint: [1, 0.58, 0.34], fade, additive: 0.24, lift: 0.6 })
      }
      return true
    }
    if (t.kind === 'pull') {
      const k = Math.min(1, age / 0.35)
      const start = this.muzzleAt(a, role, a.facing, 0)
      const order = LAYER.shot + bz
      const fade = (1 - k) ** 2
      this.on.painter.line(start, end, { name: 'ray', order, thick: 0.64, tint: JADE, additive: 0.74, fade })
      // Filings travel back against the attack path, from the lifted body to the magnet.
      for (let i = 0; i < 4; i++) {
        const f = Math.max(0, k - i * 0.09)
        this.on.painter.effect({ name: 'filing', frame: i, order, x: bx + (start[0] - bx) * f,
          y: end[1] + (start[1] - end[1]) * f + 0.4 * Math.sin(Math.PI * f),
          z: bz + (start[2] - bz) * f, spin: slant(ax - bx, ay - by, az - bz),
          scale: 1.9, tint: JADE, additive: 0.65, fade: 1 - k, lift: 0.6 })
      }
      return true
    }
    const stroke = Math.floor(age / 0.85)
    const tug = Math.max(0, Math.sin(age * TAU / 0.85))
    // One opposing impulse each time the winch takes up the slack, at any frame rate.
    if (stroke > t.stroke && age - stroke * 0.85 >= 0.14) {
      t.stroke = stroke
      this.push(b.id, this.toward(b, a, 1.8), false)
      this.push(a.id, this.toward(a, b, 1.35), false)
    }
    this.payOut(this.muzzleAt(a, role, a.facing, 0), end, 0.02 + 0.29 * (1 - tug))
    return true
  }

  private tie(e: Impact, target: Unit): void {
    const { world, clock } = this.on
    const hook = world.combatant(e.sourceId)
    if (hook?.kind !== 'unit') return
    const kind = e.by === 'tangle' ? 'tangle' : e.projectile === 'pull' ? 'pull' : 'cable'
    const span = kind === 'tangle' ? 0.54 : kind === 'pull' ? 0.35 : target.status.grounded ? TETHER_SECONDS.held : TETHER_SECONDS.brief
    this.tethers.push({ kind, stroke: -1, from: hook.id, to: target.id, since: clock, until: world.time + span })
  }

  private callBack(e: Impact, arm: Arm, [x, y, z]: Spot): void {
    const source = this.on.world.combatant(e.sourceId)
    if (source?.kind !== 'unit') return
    const [hx, hy, hz] = this.on.spotOf(source)
    const span = 0.32
    for (let i = 0; i < arm.count; i++) {
      const side = i % 2 ? 1 : -1
      this.on.bursts.add({ name: arm.thing, x, y, z, span, scale: arm.scale * 0.9, spin: Math.random() * TAU, tint: JADE, additive: 0.45, fade: 0.85, drift: [(hx - x) / span + near(1.4) * side, (hy + 0.5 - y) / span, (hz - z) / span + near(1.4)], delay: 0.05 + i * 0.05, whirl: 18 * side, ahead: 1 })
    }
  }

  private ground(e: Impact, arm: Arm, unit: Unit | null): void {
    const { bursts, groundAt } = this.on
    const [x, y, z] = [e.x, groundAt(e.x, e.y), e.y]
    if (unit?.def.air && !unit.status.grounded) return
    switch (arm.launch) {
      case 'rail': {
        const { dx, dz } = this.away(e, 0)
        const spin = slant(dx, 0.35, dz)
        bursts.add({ name: 'halo', x, y: y + 0.5, z, span: 0.09, scale: 1.1, tint: STATIC, additive: 1, ahead: 2 })
        bursts.add({ name: 'dirt', x: x + dx * 0.5, y: y + 0.9, z: z + dz * 0.5, span: 0.85, scale: 1.45, tint: SOIL, ahead: 0.9 })
        for (const side of [-1, 1]) bursts.add({ name: 'dust', x, y: y + 0.05, z, span: 0.7, scale: 1.5, tint: DUST, fade: 0.8, drift: [-dz * side * 3.4, 0.15, dx * side * 3.4], ahead: 0.5 })
        for (const lean of [0, 0.35]) bursts.add({ name: 'cone', x: x + Math.cos(spin + lean) * 1.1, y: y + 0.4 + Math.sin(spin + lean) * 1.1, z, span: 0.42, scale: 1.35, spin: spin + lean, additive: 1, ahead: 1.3 })
        bursts.add({ name: 'scorch', x, y, z, span: 16, scale: 0.8, fade: 0.75 })
        for (let i = 0; i < 3; i++) bursts.add({ name: 'dust', x: x + dx * i * 0.6, y: y + 0.1, z: z + dz * i * 0.6, span: 1.2, scale: 1.6, tint: DUST, fade: 0.75, drift: [dx * 2, 0.7, dz * 2], delay: i * 0.03, priority: 'detail' })
        return
      }
      case 'powder': return this.explode(x, y, z, unit ? 0.8 : e.splash)
      case 'release': return this.explode(x, y, z, e.splash * 0.55)
      case 'mortar': return this.splash([x, y + 0.35, z], unit ? 0.9 : 1.5)
      case 'spit':
        if (!unit) this.splash([x, y + 0.35, z], 0.75)
        return
      case 'rocket':
        if (!unit) this.explode(x, y, z, 0.5)
        return
      default:
    }
  }

  private swing(u: Unit, role: Role, heading: number, e: Fire): void {
    if (u.def.faction !== 'keth') return
    const [x, y, z] = this.on.spotOf(u)
    const reach = u.def.radius + 0.35
    this.on.bursts.add({ name: 'slash', x: x + Math.cos(heading) * reach, y: y + 0.55 * role.scale + (role.lift ? -0.4 : 0), z: z + Math.sin(heading) * reach, span: 0.18, scale: 0.7 + u.def.radius * 0.6, spin: slant(e.tx - e.x, 0, e.ty - e.y), tint: JADE, additive: 0.4, ahead: 1.2, priority: 'detail' })
  }

  private away(e: Pick<Impact, 'x' | 'y' | 'fromX' | 'fromY'>, force: number): Push {
    const far = Math.hypot(e.x - e.fromX, e.y - e.fromY) || 1
    return { dx: (e.x - e.fromX) / far, dz: (e.y - e.fromY) / far, force }
  }

  private toward(from: Unit, to: Unit, force: number): Push {
    return this.away({ x: to.x, y: to.y, fromX: from.x, fromY: from.y }, force)
  }

  private shove(e: Impact): void {
    const force = (e.projectile && SHOT_FORCE[e.projectile]) || 0
    const reach = e.splash + BLAST_EDGE
    this.on.world.spatial.query(e.x, e.y, reach + 1.4, (t) => {
      const [dx, dz] = [t.x - e.x, t.y - e.y]
      const far = Math.hypot(dx, dz)
      const close = 1 - Math.max(0, far - t.def.radius) / reach
      if (t.dead || close <= 0) return
      this.push(t.id, far > 0.1 ? { dx: dx / far, dz: dz / far, force: force * close } : this.away(e, force), false)
    })
  }

  private struck(e: Impact, unit: Unit | null, dx: number, dz: number): void {
    const source = this.on.world.combatant(e.sourceId)
    const by = source?.kind === 'unit' ? source : null
    const mass = by ? weigh(by.def.radius, by.def.machine) : 1
    const strike = this.clashes.strikeOf(e, unit)
    if (unit) this.push(unit.id, strike ? this.clashes.pushOf(strike, dx, dz, blowOf(mass), unit.id + (by?.attackSeq ?? 0)) : { dx, dz, force: blowOf(mass) }, true)
    if (by) this.push(by.id, { dx: -dx, dz: -dz, force: blowOf(weigh(unit?.def.radius ?? 1, unit?.def.machine ?? true)) * 0.35 }, true)
  }
}
