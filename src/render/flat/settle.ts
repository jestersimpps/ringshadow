import { GRAVITY, isBlast, tumble, type Corpse } from '@render/flat/fallen'
import { ROLES, isFlesh, type Role } from '@render/flat/acting'
import type { SheetInfo } from '@render/flat/types'
import { SIN } from '@render/flat/field'
import { UNITS } from '@sim/factions'
import type { NavGrid } from '@sim/nav'

const STEP = 1 / 90

// The last visible stride or engine speed survives the killing hit.
// Cap presentation velocity so a correction in a replay cannot fling a body.
export function carryThrough(c: Corpse, role: Role, vx: number, vz: number): void {
  if (c.fate === 'pin' || c.fate === 'drag' || c.fate === 'implode' || c.fate === 'crush' || c.fate === 'drain') return
  const speed = Math.hypot(vx, vz)
  if (!speed) return
  const momentum = role.lift ? 0.79 : role.gait === 'roll' ? 0.92 : 0.49
  const keep = Math.min(momentum, (role.lift ? 4.1 : 3.2) / speed)
  c.vx += vx * keep
  c.vz += vz * keep
}

// First weight-bearing pose in art/sprites/*_moves.py, before the rebound.
const IMPACT: Partial<Record<Corpse['id'], number>> = {
  breaker: 0.7,
  hunger: 0.68,
  skitter: 0.66,
  blister: 0.24,
  quillback: 0.55,
  matron: 0.55,
  lodestar: 0.7,
  duskwing: 0.6,
  eclipse: 0.4,
  harrow: 0.55,
  lighthouse: 0.45,
  bulwark: 0.45,
  longlight: 0.55,
}

export function fallRate(c: Corpse): number {
  return (c.fate === 'crush' ? 1.42 : c.fate === 'drain' ? 0.82 : 1) * (0.87 + 0.29 * c.seed)
}

// Stretch only the approach to impact. The rest of the clip (a rotor
// breaking off, a wing folding, a final twitch) keeps its authored speed.
export function deathTime(c: Corpse, role: Role): number {
  const rate = isFlesh(role) ? fallRate(c) : 1
  const contact = role.deathSpan * (IMPACT[c.id] ?? 0.62)
  if (c.impactAge >= 0) return contact + (c.age - c.impactAge) * rate
  if (!c.airborne) return c.age * rate
  const drop = Math.max(0, c.y - c.ground)
  const remaining = (c.vy + Math.sqrt(c.vy ** 2 + 2 * GRAVITY * drop)) / GRAVITY
  return (contact * c.age) / Math.max(0.001, c.age + remaining)
}
export const brokenBody = (c: Corpse): boolean =>
  c.fate === 'cleave' || c.fate === 'shred' || (isBlast(c.cause) && (c.fate === null || c.fate === 'fling') && c.seed > 0.32)

// A prone sprite can extend a full body length to one side of the foot
// pivot. Project the centre of its last frame back onto the ground plane.
export function torsoOffset(info: SheetInfo, facing: number, spin: number, scale: number): readonly [number, number] {
  const clip = info.clips.death
  if (!clip?.frames) return [0, 0]
  const way = ((Math.round((facing * info.ways) / (Math.PI * 2)) % info.ways) + info.ways) % info.ways
  const i = ((clip.start + clip.frames - 1) * info.ways + way) * 7
  const f = info.figures
  const x = (f[i + 5] + f[i + 3] / (2 * info.scale)) * scale
  const y = (f[i + 6] + f[i + 4] / (2 * info.scale)) * scale
  const c = Math.cos(spin),
    s = Math.sin(spin)
  return [x * c - y * s, -(x * s + y * c) / SIN]
}

// Bound ballistic motion and collision steps at low playback frame rates.
// The single returned contact drives the impact spray, even after a bounce.
export function settle(c: Corpse, dt: number, floor: (x: number, z: number) => number, nav: Pick<NavGrid, 'isBlocked'>): boolean {
  if (dt <= 0) return false
  if (c.landed && !c.airborne && c.vx * c.vx + c.vz * c.vz < 0.000144) {
    c.age += dt
    return false
  }
  const role = ROLES[c.id]
  if (!role) return false
  const radius = UNITS[c.id].radius
  const flesh = isFlesh(role)
  if (c.age === 0 && flesh) {
    const mass = Math.max(0.46, Math.min(1.1, 0.49 / radius))
    if (isBlast(c.cause)) {
      c.vx *= mass
      c.vz *= mass
      c.vy *= Math.sqrt(mass)
    }
    // A hit can pitch the body sideways without a full pinwheel rotation.
    c.whirl *= 0.36 * mass
  }

  const steps = Math.ceil(dt / STEP)
  const h = dt / steps
  let contact = false
  for (let i = 0; i < steps; i++) {
    const x = c.x,
      z = c.z,
      spin = c.spin
    const airborne = c.airborne
    const reach = radius * 0.48
    if (c.vx && nav.isBlocked(x + c.vx * h + Math.sign(c.vx) * reach, z)) c.vx *= -0.09
    if (c.vz && nav.isBlocked(x, z + c.vz * h + Math.sign(c.vz) * reach)) c.vz *= -0.09
    const struck = tumble(c, h, floor)
    if (nav.isBlocked(c.x, c.z) && !nav.isBlocked(x, z)) {
      c.x = x
      c.z = z
      c.vx = c.vz = 0
      c.ground = floor(x, z)
      c.y = Math.max(c.y, c.ground)
    }
    if (airborne) {
      c.whirl *= Math.exp(-1.6 * h)
      if (struck) {
        contact = true
        c.vy *= 0.48
        c.whirl *= 0.18
        if (c.vy < 0.85) {
          c.airborne = false
          c.vy = 0
        }
      }
    } else {
      // Preserve the angle where the body came to rest instead of rotating
      // back upright when the horizontal motion stops.
      c.spin = spin
      if (!c.landed && deathTime(c, role) >= role.deathSpan * (IMPACT[c.id] ?? 0.62)) {
        contact = c.landed = true
      }
    }
    if (contact && c.impactAge < 0) c.impactAge = c.age
  }
  return contact
}
