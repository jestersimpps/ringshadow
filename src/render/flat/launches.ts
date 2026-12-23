import type { Arm, Launch, Tone } from '@render/clash/types'
import { mount, type Muzzle, type Role, type Tint } from '@render/flat/acting'
import { AMBER, BILE, DUST, HAZE, JADE, near, SOIL, SOOT, STATIC, STEEL, TAU, VOID, type Canvas } from '@render/flat/canvas'
import { LAYER, WHITE, type EffectName, type Spot } from '@render/flat/painter'
import type { Unit } from '@sim/types'

export interface Shooting {
  unit: Unit
  role: Role
  arm: Arm
  from: Spot
  to: Spot
  heading: number
  far: number
}

interface Rope {
  name: EffectName
  points: readonly Spot[]
  thick: number
  tint: Tint
  additive: number
  tile: number
  span: number
  age: number
  grows: boolean
}

const TINTS: Partial<Record<Tone, Tint>> = { jade: JADE, bile: BILE, amber: AMBER, static: STATIC, void: VOID }
const RISE = 0.5735
const SQUASH = 0.8192
const FLASH_LEFT = 0.15
const SECOND_BARREL = 0.3
const FUEL_SECONDS = 0.42
const DRONES: readonly Muzzle[] = [{ ahead: -0.15, aside: 0.42, high: 1.55 }, { ahead: 0.2, aside: -0.35, high: 1.75 }]

export const tintOf = (arm: Arm): Tint => TINTS[arm.tone] ?? WHITE

export const slant = (dx: number, dy: number, dz: number): number => Math.atan2(dy * RISE - dz * SQUASH, dx)

export const sagging = (from: Spot, to: Spot, sag: number, parts: number): readonly Spot[] =>
  Array.from({ length: parts + 1 }, (_, i) => {
    const t = i / parts
    return [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t - 4 * sag * t * (1 - t), from[2] + (to[2] - from[2]) * t] as const
  })

export class Launches {
  private ropes: Rope[] = []

  constructor(private readonly on: Canvas) {}

  draw(dt: number): void {
    this.ropes = this.ropes.filter((r) => this.drawRope(r, dt))
  }

  let(s: Shooting): void {
    this.acts[s.arm.launch](s)
  }

  at(u: Unit, m: Muzzle, heading: number, scale: number): Spot {
    const [x, y, z] = this.on.spotOf(u)
    const off = mount(m, heading, scale)
    return [x + off.x, y + off.y, z + off.z]
  }

  rope(name: EffectName, points: readonly Spot[], thick: number, tint: Tint, span: number, extra: Partial<Pick<Rope, 'additive' | 'tile' | 'grows'>> = {}): void {
    this.ropes.push({ name, points, thick, tint, span, age: 0, additive: 1, tile: 0, grows: false, ...extra })
  }

  private readonly acts: Record<Launch, (s: Shooting) => void> = {
    coil: ({ from, heading, unit, role }) => {
      this.burst('flash', from, heading, 0.75 + Math.random() * 0.25, 0.1)
      const coil = this.at(unit, { ahead: (role.muzzle?.ahead ?? 0.8) * 0.65, aside: role.muzzle?.aside ?? 0, high: role.muzzle?.high ?? 0.8 }, heading, role.scale)
      this.on.bursts.add({ name: 'crackle', x: coil[0], y: coil[1], z: coil[2], span: 0.12, scale: 0.35, tint: STATIC, additive: 1, ahead: 1.3, priority: 'detail' })
    },
    rail: ({ from, heading, unit, role }) => {
      this.burst('flash', from, heading, 2.3, 0.17)
      for (let i = 0; i < 5; i++) {
        const [x, y, z] = this.at(unit, { ahead: 0.3 + i * 0.32, aside: 0, high: role.muzzle?.high ?? 1.1 }, heading, role.scale)
        this.on.bursts.add({ name: 'crackle', x, y, z, span: 0.2, scale: 0.65, spin: Math.random() * TAU, tint: STATIC, additive: 1, delay: i * 0.018, ahead: 1.4 })
      }
      this.groundWave(from, 1.7, 5)
      this.puff(from, heading, 1.1, 0.8, HAZE, 1.4)
    },
    powder: ({ unit, role, heading }) => {
      role.works?.muzzles.forEach((m, i) => {
        const at = this.at(unit, m, heading, role.scale)
        this.burst('muzzle', at, heading, 1.05, 0.2, i * SECOND_BARREL)
        this.puff(at, heading, 1.2, 1.3, HAZE, 1.5, i * SECOND_BARREL + 0.06)
        this.puff(at, heading, 0.8, 1, SOOT, 0.8, i * SECOND_BARREL + 0.12)
        const breech = this.at(unit, { ...m, ahead: 0.35 }, heading, role.scale)
        this.on.bursts.add({ name: 'scrap', x: breech[0], y: breech[1], z: breech[2], span: 1.6, scale: 0.6, tint: AMBER, drift: [Math.sin(heading) * (i ? 2.2 : -2.2), 2.4, -Math.cos(heading) * (i ? 2.2 : -2.2)], gravity: 9, whirl: 11, delay: i * SECOND_BARREL + 0.1, ahead: 1.2, priority: 'detail' })
      })
      this.groundWave([this.on.spotOf(unit)[0] + Math.cos(heading) * 2.2, 0, this.on.spotOf(unit)[2] + Math.sin(heading) * 2.2], 1.5, 4)
    },
    nailgun: ({ unit, role, heading, arm }) => {
      const m = role.muzzle
      if (!m) return
      for (let i = 0; i < arm.count; i++) this.burst('muzzle', this.at(unit, { ...m, aside: m.aside * (i % 2 ? -1 : 1) }, heading, role.scale), heading, 0.3, 0.07, i * 0.045)
    },
    rocket: ({ from, heading }) => {
      this.puff(from, heading, 0.5, 0.35, HAZE, 0.3)
      this.burst('muzzle', from, heading + Math.PI, 0.42, 0.14, 0.05)
      this.puff(from, heading + Math.PI, 0.8, 0.8, HAZE, 1.8, 0.06)
    },
    winch: ({ from, heading, unit }) => {
      this.burst('muzzle', from, heading, 0.5, 0.12)
      this.puff(from, heading, 0.8, 0.7, HAZE, 1)
      this.stamp(unit)
    },
    drones: ({ from, to, unit, role, heading, far }) => {
      const hop = this.at(unit, DRONES[unit.attackSeq % 2] as Muzzle, heading, role.scale)
      const relay: Spot = [hop[0] + (to[0] - hop[0]) * 0.35, hop[1] + 0.25, hop[2] + (to[2] - hop[2]) * 0.35]
      this.rope('arcs', [from, hop, relay, to], 0.95, STATIC, 0.26, { tile: 1.1 })
      this.rope('arcs', [relay, to], 1.3, WHITE, 0.12, { tile: Math.max(1, far * 0.4) })
      for (const [x, y, z] of [from, hop, relay]) this.on.bursts.add({ name: 'crackle', x, y, z, span: 0.2, scale: 0.5, tint: STATIC, additive: 1, ahead: 1.4 })
    },
    release: ({ from }) => {
      for (const side of [-1, 1]) this.on.bursts.add({ name: 'spark', x: from[0] + side * 0.25, y: from[1], z: from[2], span: 0.18, scale: 0.6, additive: 1, ahead: 1 })
      this.puff(from, 0, 0.8, 0.7, SOOT, 0.2)
    },
    fuel: (s) => this.pour(s),
    spines: ({ from, heading }) => {
      for (let i = 0; i < 3; i++) this.on.bursts.add({ name: 'glob', x: from[0] + near(0.3), y: from[1], z: from[2] + near(0.2), span: 0.35, scale: 0.18, tint: BILE, drift: [Math.cos(heading) * 1.2 + near(1), 1.6, Math.sin(heading) * 1.2 + near(1)], gravity: 8, ahead: 1, priority: 'detail' })
    },
    spit: ({ from, heading }) => this.retch(from, heading, 0.4, 3),
    mortar: ({ from, heading, unit }) => {
      this.retch(from, heading, 0.8, 6)
      this.stamp(unit)
    },
    string: ({ from, heading }) => {
      this.gleam(from, 0.22, JADE)
      this.on.bursts.add({ name: 'seam', x: from[0], y: from[1], z: from[2], span: 0.12, scale: 0.9, stretch: 0.8, spin: slant(Math.cos(heading), 0, Math.sin(heading)) + Math.PI / 2, tint: JADE, additive: 0.5, ahead: 1.2 })
    },
    rings: ({ from, heading, unit, role }) => {
      this.gleam(from, 0.35, JADE)
      for (let i = 0; i < 3; i++) {
        const [x, y, z] = this.at(unit, { ahead: 0.2 + i * 0.42, aside: 0, high: role.muzzle?.high ?? 1 }, heading, role.scale)
        this.on.bursts.add({ name: 'seam', x, y, z, span: 0.16, scale: 1, stretch: 0.7, spin: slant(Math.cos(heading), 0, Math.sin(heading)) + Math.PI / 2, tint: JADE, additive: 0.5, delay: i * 0.03, ahead: 1.2 })
      }
      this.groundWave(from, 1.2, 4)
    },
    shed: ({ from, heading }) => this.flick('petal', from, heading, 2, 0.4),
    crown: ({ from, to, far }) => {
      this.rope('ray', [from, to], 0.5, JADE, 0.26)
      this.rope('ray', [from, to], 0.2, WHITE, 0.18)
      this.gleam(from, 0.35, JADE)
      this.gleam(to, 0.4, JADE)
      this.on.bursts.add({ name: 'dust', x: from[0] + (to[0] - from[0]) * 0.6, y: this.on.groundAt(to[0], to[2]) + 0.1, z: to[2], span: 0.5, scale: 0.5 + far * 0.12, tint: DUST, fade: 0.4, priority: 'detail' })
    },
    splinter: ({ from, heading }) => this.flick('shard', from, heading, 2, 0.5),
    haul: ({ from, to, unit }) => {
      this.on.bursts.add({ name: 'lens', x: from[0], y: from[1], z: from[2], span: 0.3, scale: 0.42, grow: 0.6, tint: VOID, fade: 0.8, ahead: 1 })
      this.tractor(from, to, 9, 1)
      const over = 1.5
      for (let i = 0; i < 4; i++) this.on.bursts.add({ name: 'filing', x: to[0] + near(0.9), y: to[1] + over, z: to[2] + near(0.4), span: 0.26, scale: 1.2, spin: Math.PI / 2, tint: STEEL, additive: 0, drift: [0, -over / 0.26, 0], delay: i * 0.035, ahead: 1 })
      if (unit.target) this.on.bursts.add({ name: 'lens', x: to[0], y: this.on.groundAt(to[0], to[2]) + 0.05, z: to[2], span: 0.4, scale: 0.9, grow: 0.5, tint: VOID, fade: 0.55, ahead: -0.5 })
    },
    well: ({ from, to, unit }) => {
      this.tractor(to, from, 6, 1 + unit.status.focus * 0.25)
      const heavier = 1 + unit.status.focus * 0.12
      this.on.bursts.add({ name: 'lens', x: to[0], y: this.on.groundAt(to[0], to[2]) + 0.06, z: to[2], span: 0.55, scale: 1.2 * heavier, grow: 0.7, tint: VOID, fade: 0.6, ahead: -0.6 })
      for (let i = 0; i < 3; i++) this.on.bursts.add({ name: 'stone', x: to[0] + near(1.6), y: this.on.groundAt(to[0], to[2]) + 0.05, z: to[2] + near(1.1), span: 0.7, scale: 0.5 + Math.random() * 0.5, tint: VOID, drift: [near(0.5), 2.2 * heavier, near(0.3)], whirl: near(9), ahead: 0.9, priority: 'detail' })
    },
  }

  private pour({ from, to, far }: Shooting): void {
    const { bursts } = this.on
    const body: Spot = [to[0], to[1] - 0.12, to[2]]
    this.rope('stream', sagging(from, body, -far * 0.05, 5), 1.1, WHITE, FUEL_SECONDS, { additive: 0.35, grows: true })
    this.gleam(from, 0.7, AMBER)
    const [dx, dz] = [(to[0] - from[0]) / Math.max(0.5, far), (to[2] - from[2]) / Math.max(0.5, far)]
    for (let i = 0; i < 7; i++) {
      const t = 0.25 + Math.random() * 0.7
      bursts.add({ name: 'glob', x: from[0] + (body[0] - from[0]) * t, y: from[1] + (body[1] - from[1]) * t, z: from[2] + (body[2] - from[2]) * t, span: 0.5, scale: 0.2 + Math.random() * 0.16, tint: AMBER, additive: 0.9, drift: [dx * 2 + near(0.8), 0.3, dz * 2 + near(0.8)], gravity: 8, delay: 0.08 + i * 0.03, ahead: 1, priority: 'detail' })
    }
    for (let i = 0; i < 4; i++) {
      const aside = near(1.3)
      bursts.add({ name: 'boom', x: body[0] - dz * aside * 0.4, y: body[1], z: body[2] + dx * aside * 0.4, span: 0.4, scale: 0.22, grow: 1.9, spin: Math.random() * TAU, additive: 0.5, delay: 0.1 + i * 0.05, drift: [dx * 1.2 - dz * aside, 0.7, dz * 1.2 + dx * aside], ahead: 1.1 })
      bursts.add({ name: 'flame', x: body[0] + near(1.1), y: this.on.groundAt(body[0], body[2]) + 0.05, z: body[2] + near(0.7), span: 0.9 + Math.random() * 0.8, scale: 0.4 + Math.random() * 0.3, additive: 0.7, delay: 0.2 + i * 0.05, ahead: 0.3, priority: 'detail' })
    }
    this.puff(body, Math.atan2(dz, dx), 1, 1.1, SOOT, 0.7, 0.25)
  }

  private tractor(from: Spot, to: Spot, count: number, size: number): void {
    const span = 0.36
    for (let i = 0; i < count; i++) {
      const start = Math.random() * 0.5
      const [x, y, z] = [from[0] + (to[0] - from[0]) * start + near(0.3), from[1] + (to[1] - from[1]) * start + near(0.3), from[2] + (to[2] - from[2]) * start + near(0.3)]
      this.on.bursts.add({ name: i % 3 ? 'filing' : 'stone', x, y, z, span, scale: (i % 3 ? 0.95 : 0.4) * size, spin: slant(to[0] - x, to[1] - y, to[2] - z), tint: STEEL, additive: 0, drift: [(to[0] - x) / span, (to[1] - y) / span, (to[2] - z) / span], delay: i * 0.018, ahead: 1.2, priority: i % 2 ? 'detail' : 'clear' })
    }
  }

  private retch(from: Spot, heading: number, size: number, drops: number): void {
    const [c, s] = [Math.cos(heading), Math.sin(heading)]
    this.on.bursts.add({ name: 'splat', x: from[0], y: from[1], z: from[2], span: 0.28, scale: size * 0.6, tint: BILE, ahead: 1 })
    for (let i = 0; i < drops; i++) this.on.bursts.add({ name: 'glob', x: from[0], y: from[1], z: from[2], span: 0.5, scale: size * (0.3 + Math.random() * 0.3), tint: BILE, drift: [c * (1.5 + Math.random() * 2) + near(0.9), 0.6 + Math.random(), s * (1.5 + Math.random() * 2) + near(0.9)], gravity: 8, ahead: 1, priority: 'detail' })
  }

  private flick(name: EffectName, from: Spot, heading: number, count: number, scale: number): void {
    for (let i = 0; i < count; i++) this.on.bursts.add({ name, x: from[0], y: from[1], z: from[2], span: 0.4, scale, spin: Math.random() * TAU, tint: JADE, additive: 0.1, drift: [-Math.cos(heading) + near(1.6), 0.5, -Math.sin(heading) + near(1.6)], whirl: near(16), ahead: 0.8, priority: 'detail' })
  }

  private burst(name: 'flash' | 'muzzle', [x, y, z]: Spot, heading: number, scale: number, span: number, delay = 0): void {
    const spin = slant(Math.cos(heading), 0, Math.sin(heading))
    const reach = name === 'muzzle' ? 0.75 * scale : FLASH_LEFT * 0
    this.on.bursts.add({ name, x: x + Math.cos(spin) * reach, y: y + (Math.sin(spin) * reach) / RISE, z, span, scale, additive: name === 'muzzle' ? 0.7 : 1, spin, delay, ahead: 1.4 })
  }

  private puff([x, y, z]: Spot, heading: number, span: number, scale: number, tint: Tint, speed: number, delay = 0): void {
    this.on.bursts.add({ name: 'smoke', x, y, z, span, scale, grow: 1.5, tint, fade: 0.6, drift: [Math.cos(heading) * speed, 0.45, Math.sin(heading) * speed], delay, ahead: 0.9, priority: 'detail' })
  }

  private gleam([x, y, z]: Spot, scale: number, tint: Tint): void {
    this.on.bursts.add({ name: tint === AMBER ? 'gleam' : 'halo', x, y, z, span: 0.16, scale, tint, additive: 1, ahead: 1.3 })
  }

  private groundWave([x, , z]: Spot, size: number, count: number): void {
    const y = this.on.groundAt(x, z)
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * TAU + 0.4
      this.on.bursts.add({ name: 'dust', x, y: y + 0.05, z, span: 0.8, scale: size, tint: i % 2 ? DUST : SOIL, fade: 0.65, drift: [Math.cos(angle) * size * 1.6, 0.15, Math.sin(angle) * size * 1.2], ahead: -0.3, priority: 'detail' })
    }
  }

  private stamp(u: Unit): void {
    const [x, , z] = this.on.spotOf(u)
    this.on.bursts.add({ name: 'dust', x, y: this.on.groundAt(x, z) + 0.05, z, span: 0.6, scale: 0.7 + u.def.radius, tint: DUST, fade: 0.6, ahead: -0.3, priority: 'detail' })
  }

  private drawRope(r: Rope, dt: number): boolean {
    const { painter, clock } = this.on
    const k = r.age / r.span
    const shown = r.grows ? Math.min(1, k * 3.2) : 1
    const gone = r.grows ? Math.max(0, (k - 0.55) / 0.45) : 0
    const pieces = r.points.length - 1
    const fade = r.grows ? 1 : Math.min(1, (1 - k) * 1.7)
    for (let i = 0; i < pieces; i++) {
      const [a, b] = [r.points[i] as Spot, r.points[i + 1] as Spot]
      if ((i + 0.5) / pieces > shown || (i + 0.5) / pieces < gone || !this.on.inView(...a) || !this.on.inView(...b)) continue
      painter.line(a, b, { name: r.name, frame: (Math.floor(clock * 26) + i) % painter.frames(r.name), thick: r.thick * (r.grows ? 0.7 + (0.6 * (i + 1)) / pieces : 0.55 + 0.45 * (1 - k)), tint: r.tint, additive: r.additive, fade, order: LAYER.shot + 1, ...(r.tile ? { tile: r.tile } : {}) })
    }
    r.age += dt
    return r.age < r.span
  }
}
