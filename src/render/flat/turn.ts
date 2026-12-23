import type { Gait } from '@render/flat/acting'
import type { fallsOf } from '@render/flat/tread'

const TAU = Math.PI * 2
export const difference = (to: number, from: number): number => {
  const d = to - from
  return d >= -Math.PI && d <= Math.PI ? d : d - TAU * Math.round(d / TAU)
}

export interface Steering {
  speed: number
  lean: number
}

export const steering = (): Steering => ({ speed: 0, lean: 0 })

// Radians per second. Accelerate into a reversal, then brake over the
// remaining arc. The simulation owns movement and weapon timing.
export function steer(s: Steering, from: number, to: number, limit: number, dt: number): number {
  if (dt <= 0 || limit <= 0) return from
  let d = difference(to, from)
  if (d === 0 && s.speed === 0 && s.lean === 0) return from
  // A goal wobbling either side of the opposite heading must not swap
  // shoulders midway through the first step of an about-face.
  if (Math.abs(d) > 3 && s.speed * d < 0) d += d < 0 ? TAU : -TAU
  const accel = limit * 15
  const maxChange = accel * dt
  const remaining = Math.abs(d)
  const desired = Math.sign(d) * Math.min(limit, Math.sqrt(2 * accel * remaining))
  const accelerated = s.speed + Math.max(-maxChange, Math.min(maxChange, desired - s.speed))
  const speed = Math.max(-limit, Math.min(limit, accelerated))
  const step = speed * dt
  const done = remaining < 0.0001 || (step * d >= 0 && Math.abs(step) >= remaining)
  s.speed = done ? 0 : speed
  // Bank is filtered separately so a completed turn can level out.
  s.lean += ((done ? 0 : speed / limit) - s.lean) * Math.min(1, dt * 13)
  if (Math.abs(s.lean) < 0.003) s.lean = 0
  return done ? from + d : from + step
}

export function turnRate(gait: Gait, radius: number, attacking: boolean): number {
  if (gait === 'glide') return attacking ? 10 : 7
  if (gait === 'roll') return attacking ? 9 : 6
  if (radius >= 0.7) return attacking ? 8.6 : 3.2
  return attacking ? 11 : 8.6
}

// A small, bounded displacement from the pathfinding position. It is
// shared by the body, its shadow, the muzzle, lamps and contact marks.
export interface Corner {
  x: number
  z: number
}
export const corner = (): Corner => ({ x: 0, z: 0 })

export function settleCorner(p: Corner, dt: number, rate: number): void {
  const keep = Math.max(0, 1 - rate * dt)
  p.x *= keep
  p.z *= keep
  if (p.x * p.x + p.z * p.z < 0.000004) p.x = p.z = 0
}

function bound(p: Corner, reach: number): void {
  const d2 = p.x * p.x + p.z * p.z
  if (d2 <= reach * reach) return
  const k = reach / Math.sqrt(d2)
  p.x *= k
  p.z *= k
}

// Cancel the motion of the supporting foot caused by the heading change.
// The run cycle already takes care of forward travel. Alternate the support
// point at actual foot strikes, including the staggered claws of a quadruped.
export function stepAround(p: Corner, from: number, to: number, phase: number,
  falls: ReturnType<typeof fallsOf>, scale: number, stride: number, radius: number, dt: number): void {
  if (!falls.length) return
  let i = falls.length - 1
  while (i >= 0 && falls[i]![0] > phase) i--
  const [at, forward, lateral] = falls[i < 0 ? falls.length - 1 : i]!
  const age = phase - at
  const ahead = forward * scale - (age < 0 ? age + 1 : age) * stride
  const aside = lateral * scale
  const dc = Math.cos(from) - Math.cos(to)
  const ds = Math.sin(from) - Math.sin(to)
  settleCorner(p, dt, 3.5)
  p.x += dc * ahead + ds * aside
  p.z += ds * ahead - dc * aside
  bound(p, radius * 0.43)
}

// Integrate a wheel travelling along the tangent of an arc. The nose of
// the truck sweeps ahead of its rear bogie. The single wheel has no overhang.
// Subtract the travel already supplied by the straight navigation segment.
export function rollAround(p: Corner, from: number, to: number, dx: number, dz: number,
  radius: number, axle: number, dt: number): number {
  const mid = (from + to) * 0.5
  const c = Math.cos(mid), s = Math.sin(mid)
  const sweep = to - from
  const roll = Math.max(Math.abs(sweep) * radius * 0.92, dx * c + dz * s)
  settleCorner(p, dt, 3)
  p.x += c * roll - s * sweep * axle - dx
  p.z += s * roll + c * sweep * axle - dz
  bound(p, radius * 0.84)
  return roll
}
