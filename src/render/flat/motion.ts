import type { Sway } from '@render/clash/types'
import type { ProjectileKind } from '@sim/types'

export interface Body {
  x: number
  z: number
  vx: number
  vz: number
  lean: number
  sway: number
  rise: number
  climb: number
  pause: number
  pausedAt: number
  flinch: number
  clock: number
}

export interface Push {
  dx: number
  dz: number
  force: number
}

export interface Swing {
  since: number
  contact: number
  span: number
  gap: number
  radius: number
}

const TRUNK = 0.4
const BULK = 2.4
const DENSE = 1.5
const SPRING = 190
const DAMPING = 16
const RIGHTING = 150
const SETTLING = 13
const GRAVITY = 15
const FASTEST = 6.5
const LEAN_PER_PUSH = 1.25
const MOST_LEAN = 0.42
const HOP_FROM = 2.6
const HOP_PER_PUSH = 0.5
const FLINCH_FROM = 1.1
const FLINCH_SECONDS = 0.17
const PAUSE = { shortest: 0.035, longest: 0.09, rest: 0.4, from: 0.5 }
const STEP = 1 / 120
const TOUCH = 0.08
const COIL = 0.16
const ALERT = 2.1

export const SHOT_FORCE: Partial<Record<ProjectileKind, number>> = {
  slug: 1.3, nail: 0.35, quill: 0.9, spit: 0.6, arrow: 1.8, blade: 1.5, harpoon: 2.4, missile: 4.5, lob: 4, beam: 4.5, bolt: 8, shell: 9, barrel: 7, zap: 0.8,
}
export const KICKBACK: Partial<Record<ProjectileKind, number>> = { slug: 0.75, nail: 0.25, spit: 0.5, blade: 0.6, arrow: 0.5, harpoon: 1.5, missile: 2, bolt: 9, shell: 12, lob: 7, beam: 4 }

export const atRest = (clock = 0): Body => ({ x: 0, z: 0, vx: 0, vz: 0, lean: 0, sway: 0, rise: 0, climb: 0, pause: 0, pausedAt: -9, flinch: 0, clock })

export const weigh = (radius: number, dense: boolean): number => (radius / TRUNK) ** BULK * (dense ? DENSE : 1)

export const blowOf = (mass: number): number => 2.1 * mass ** 0.62

interface Manner {
  slide: number
  lean: number
  hop: number
  flinch: number
}

const PLAIN: Manner = { slide: 1, lean: 1, hop: 1, flinch: 1 }
const MANNERS: Record<Sway, Manner> = {
  stagger: PLAIN, tumble: { slide: 1.15, lean: 1.9, hop: 1.7, flinch: 1.3 }, rock: { slide: 0.55, lean: 1.7, hop: 0.3, flinch: 0.8 }, slide: { slide: 1.4, lean: 0.35, hop: 0, flinch: 0.6 },
  ripple: { slide: 0.8, lean: 0.6, hop: 0.4, flinch: 1.2 }, dip: { slide: 1, lean: 1.5, hop: 0, flinch: 1 }, chime: { slide: 0.7, lean: 0.8, hop: 0, flinch: 0 }, stand: { slide: 0.4, lean: 0.45, hop: 0, flinch: 0 },
}

const shoved = (force: number, mass: number): number => Math.min(FASTEST, force / Math.max(0.35, mass))

export const knock = (b: Body, { dx, dz, force }: Push, mass: number, sway: Sway = 'stagger'): number => {
  const manner = MANNERS[sway]
  const speed = shoved(force, mass)
  b.vx += dx * speed * manner.slide
  b.vz += dz * speed * manner.slide
  b.sway -= (dx || 0.3) * speed * LEAN_PER_PUSH * manner.lean
  if (speed * manner.hop > HOP_FROM && b.rise <= 0) b.climb = speed * HOP_PER_PUSH
  if (speed > FLINCH_FROM) b.flinch = FLINCH_SECONDS * Math.min(1.5, speed / 2) * manner.flinch
  return speed
}

export const hitPause = (b: Body, speed: number, now: number): void => {
  if (speed < PAUSE.from || now - b.pausedAt < PAUSE.rest) return
  b.pausedAt = now
  b.pause = PAUSE.shortest + (PAUSE.longest - PAUSE.shortest) * Math.min(1, speed / FASTEST)
}

const spring = (b: Body, dt: number): void => {
  b.vx += (-SPRING * b.x - DAMPING * b.vx) * dt
  b.vz += (-SPRING * b.z - DAMPING * b.vz) * dt
  b.x += b.vx * dt
  b.z += b.vz * dt
  b.sway += (-RIGHTING * b.lean - SETTLING * b.sway) * dt
  b.lean = Math.max(-MOST_LEAN, Math.min(MOST_LEAN, b.lean + b.sway * dt))
  if (b.rise <= 0 && b.climb <= 0) return
  b.climb -= GRAVITY * dt
  b.rise = Math.max(0, b.rise + b.climb * dt)
  if (b.rise === 0) b.climb = 0
}

export const struggle = (b: Body, now: number, seed: number, dt: number): void => {
  const beat = Math.sin(now * 9 + seed * 7) + 0.6 * Math.sin(now * 15.7 + seed * 3)
  b.sway += beat * 34 * dt
  b.vx += beat * 9 * dt
  b.vz += Math.cos(now * 11 + seed * 5) * 7 * dt
}

export const settleBody = (b: Body, dt: number, alert: boolean): number => {
  const held = Math.min(b.pause, dt)
  b.pause -= held
  const left = dt - held
  b.flinch = Math.max(0, b.flinch - left)
  b.clock += left * (alert ? ALERT : 1)
  for (let t = left; t > 1e-6; t -= STEP) spring(b, Math.min(STEP, t))
  return held
}

const ease = (k: number): number => {
  const t = Math.max(0, Math.min(1, k))
  return t * t * (3 - 2 * t)
}

export interface Swoop {
  since: number
  contact: number
  span: number
  gap: number
  leap: number
  lift: number
  low: boolean
}

export interface Reach {
  drive: number
  rise: number
}

const SWOOP = { quickest: 0.18, farthest: 1.5, drop: 0.75 }
const POUNCE_HEIGHT = 0.75

export const swoopOf = ({ since, contact, span, gap, leap, lift, low }: Swoop): Reach => {
  const turn = Math.max(SWOOP.quickest, contact)
  if (since < 0 || since >= span + turn) return { drive: 0, rise: 0 }
  const k = since < turn ? ease(since / turn) : 1 - ease((since - turn) / Math.max(0.2, span - contact))
  return { drive: Math.min(gap + 0.3, SWOOP.farthest) * Math.abs(leap) * k, rise: low ? -lift * SWOOP.drop * Math.abs(leap) * k : 0 }
}

export const pounceOf = (since: number, contact: number, leap: number): number => {
  const span = contact * 1.5
  return since > 0 && since < span ? Math.sin((since / span) * Math.PI) * leap * POUNCE_HEIGHT : 0
}

export const lungeOf = ({ since, contact, span, gap, radius }: Swing): number => {
  if (since < 0 || since >= span) return 0
  const stretch = Math.min(0.22 + radius * 0.45, Math.max(0, gap - TOUCH) + radius * 0.22)
  const coiled = contact * 0.55
  if (since < coiled) return -COIL * radius * ease(since / coiled)
  if (since < contact) return -COIL * radius + (stretch + COIL * radius) * ((since - coiled) / (contact - coiled)) ** 2
  return stretch * (1 - ease((since - contact - 0.05) / Math.max(0.1, (span - contact) * 0.7)))
}

// Two attackers share the clear space between their collision circles.
// The leading parts of the painted weapon already extend beyond that edge.
export const contactDrive = (drive: number, gap: number, opposed: boolean): number => {
  if (drive <= 0) return drive
  const space = Math.max(0, gap - 0.075)
  return Math.min(drive, space * (opposed ? 0.42 : 0.84))
}
