import type { Fate } from '@render/clash/types'
import type { Tint } from '@render/flat/acting'
import { blowOf, weigh } from '@render/flat/motion'
import type { Stuck } from '@render/flat/stuck'
import { isUnitId, UNITS } from '@sim/factions'
import type { Blow, UnitId } from '@sim/types'

export interface Corpse {
  id: UnitId
  x: number
  y: number
  z: number
  facing: number
  aim: number
  tint: Tint
  seed: number
  age: number
  cause: Blow['cause']
  vx: number
  vy: number
  vz: number
  whirl: number
  spin: number
  ground: number
  airborne: boolean
  landed: boolean
  impactAge: number
  fate: Fate | null
  hot: boolean
  wounds: readonly Stuck[]
}

export const GRAVITY = 15
const THROWN_FROM = 2.4
const POINT_BLANK = 0.45
const STAYS_PUT: ReadonlySet<Fate> = new Set(['melt', 'implode', 'drag', 'drain', 'pin'])
const FASTEST_THROW = 5.5
const BOUNCE = { from: 2.6, keeps: 0.3 }
const SLIDE: Partial<Record<NonNullable<Blow['cause']>, number>> = { slug: 1.1, arrow: 1.3, blade: 0.9, harpoon: 1.4, beam: 1.6, quill: 0.7 }
const BLASTS: ReadonlySet<Blow['cause']> = new Set(['shell', 'missile', 'bolt', 'burst', 'barrel', 'lob'])

export const isBlast = (cause: Blow['cause']): boolean => BLASTS.has(cause)

type Laid = Pick<Corpse, 'id' | 'x' | 'y' | 'z' | 'facing' | 'aim' | 'tint' | 'seed' | 'ground'>

const bodyWeight = (id: UnitId): number => weigh(UNITS[id].radius, UNITS[id].machine)

const struckWith = (victim: UnitId, by: Blow['by']): number => (by && isUnitId(by) ? Math.min(FASTEST_THROW, blowOf(bodyWeight(by)) / bodyWeight(victim)) : 0)

const headed = (at: Laid, blow: Blow, along: number, up: number, whirl: number): Flight => {
  const angle = Math.atan2(at.z - blow.fromY, at.x - blow.fromX)
  return { vx: Math.cos(angle) * along, vy: up, vz: Math.sin(angle) * along, whirl: (Math.cos(angle) < 0 ? 1 : -1) * whirl }
}

type Flight = Pick<Corpse, 'vx' | 'vy' | 'vz' | 'whirl'>

const FLIGHTS: Partial<Record<Fate, (at: Laid, blow: Blow) => Flight>> = {
  cleave: (at, blow) => headed(at, blow, 0.9 + at.seed * 0.5, 0, 0),
  crush: (at, blow) => headed(at, blow, 0.25, 0, 0),
  melt: (at, blow) => headed(at, blow, 0.2, 0, 0),
  char: (at, blow) => headed(at, blow, 0.7, 0, 0),
  pin: (at, blow) => headed(at, blow, 2.4, 0, 0),
  shred: (at, blow) => headed(at, blow, 1.7 + at.seed, 1.2 + at.seed, 3),
  drag: (at, blow) => headed(at, blow, -2.6, 0.8, 1.5),
  drain: () => ({ vx: 0, vy: 0, vz: 0, whirl: 0 }),
  zap: (at, blow) => headed(at, blow, 0.5, 0, 0),
  implode: () => ({ vx: 0, vy: 0, vz: 0, whirl: 0 }),
}

const flight = (at: Laid, blow: Blow, fate: Fate | null): Flight => {
  const known = fate && (!isBlast(blow.cause) || STAYS_PUT.has(fate)) && FLIGHTS[fate]
  if (known) return known(at, blow)
  const [dx, dz] = [at.x - blow.fromX, at.z - blow.fromY]
  const far = Math.hypot(dx, dz)
  const angle = far > POINT_BLANK ? Math.atan2(dz, dx) : at.facing + Math.PI + (at.seed - 0.5)
  if (isBlast(blow.cause)) {
    const push = 2.6 + at.seed * 2.4
    return { vx: Math.cos(angle) * push, vy: 4 + at.seed * 2.2, vz: Math.sin(angle) * push, whirl: (Math.cos(angle) < 0 ? 1 : -1) * (5 + at.seed * 5) }
  }
  const blown = blow.cause === 'bite' ? struckWith(at.id, blow.by) : 0
  if (blown > THROWN_FROM) return { vx: Math.cos(angle) * blown, vy: 1.6 + blown * 0.55, vz: Math.sin(angle) * blown, whirl: (Math.cos(angle) < 0 ? 1 : -1) * (2 + blown) }
  const nudge = blown || (blow.cause && SLIDE[blow.cause]) || 0
  return { vx: Math.cos(angle) * nudge, vy: 0, vz: Math.sin(angle) * nudge, whirl: 0 }
}

export const layDown = (at: Laid, blow: Blow, machine: boolean, fate: Fate | null = null, wounds: readonly Stuck[] = []): Corpse => {
  const still = { vx: 0, vy: 0, vz: 0, whirl: 0 }
  const move = machine ? still : flight(at, blow, fate)
  return { ...at, ...move, fate, wounds, hot: blow.cause === 'barrel' || blow.cause === 'beam', cause: blow.cause, age: 0, spin: 0, impactAge: -1, landed: false, airborne: move.vy > 0 || at.y > at.ground + 0.1 }
}

export const tumble = (c: Corpse, dt: number, groundAt: (x: number, z: number) => number): boolean => {
  c.age += dt
  c.x += c.vx * dt
  c.z += c.vz * dt
  c.ground = groundAt(c.x, c.z)
  if (!c.airborne) {
    c.y = c.ground
    const drag = Math.max(0, 1 - dt * 9)
    c.vx *= drag
    c.vz *= drag
    c.spin *= Math.max(0, 1 - dt * 14)
    return false
  }
  c.vy -= GRAVITY * dt
  c.y += c.vy * dt
  c.spin += c.whirl * dt
  if (c.y > c.ground) return false
  c.y = c.ground
  const first = !c.landed
  c.landed = true
  if (c.vy < -BOUNCE.from && c.whirl) {
    c.vy *= -BOUNCE.keeps
    c.vx *= 0.6
    c.vz *= 0.6
    c.whirl *= 0.35
    return first
  }
  c.airborne = false
  c.spin = Math.atan2(Math.sin(c.spin), Math.cos(c.spin))
  c.vx *= 0.35
  c.vz *= 0.35
  return first
}
