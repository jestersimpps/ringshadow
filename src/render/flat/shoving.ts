import { isFlesh, type Role } from '@render/flat/acting'
import type { Bursts } from '@render/flat/bursts'
import { chance, DUST, HAZE, near, SOIL } from '@render/flat/canvas'
import type { Figure } from '@render/flat/painter'
import type { Unit } from '@sim/types'

const DOOR = { ahead: 1.12, wide: 1.7 }
const TRACK = { behind: 0.95, aside: 0.62 }
const RATE = { berm: 16, dirt: 22, exhaust: 5 }
const SPIN = 0.9
const TREMBLE = { every: 47, lean: 0.007 }
const BRACE = { lean: 0.05, sink: 0.024 }

export const isPushing = (u: Unit): boolean => u.def.id === 'bulwark' && u.action === 'attack'

/** Tracks that bite too little ground for the load spin faster than the hull moves. */
export const slip = (u: Unit): number => (isPushing(u) ? SPIN * u.status.load : 0)

type Pose = Omit<Figure, 'sheet'>

export const strain = (u: Unit, f: Pose, clock: number): void => {
  if (!isPushing(u)) return
  f.spin += Math.sin(clock * TREMBLE.every + u.id) * TREMBLE.lean * u.status.load
}

/** Whoever is being pushed leans into the doors while the feet give way. */
export const brace = (u: Unit, role: Role, f: Pose, now: number): void => {
  if (u.status.pressedUntil <= now || !isFlesh(role)) return
  f.spin += Math.cos(u.status.pressedFrom) * BRACE.lean
  f.y -= BRACE.sink
}

export const churn = (u: Unit, bursts: Bursts, x: number, y: number, z: number, dt: number): void => {
  if (!isPushing(u) || dt <= 0) return
  const { load, drive } = u.status
  const [c, s] = [Math.cos(u.facing), Math.sin(u.facing)]
  if (chance(RATE.berm * drive, dt)) {
    const aside = near(DOOR.wide)
    const [bx, bz] = [x + c * DOOR.ahead - s * aside, z + s * DOOR.ahead + c * aside]
    bursts.add({ name: 'stone', x: bx, y: y + 0.05, z: bz, span: 0.5, scale: 0.3 + Math.random() * 0.35, tint: SOIL, drift: [c * 0.9 + near(1), 0.8 + Math.random() * 0.5, s * 0.9 + near(0.8)], gravity: 6, whirl: 7, priority: 'detail' })
    if (chance(0.4, 1)) bursts.add({ name: 'dust', x: bx, y: y + 0.05, z: bz, span: 0.7, scale: 0.9, tint: DUST, fade: 0.4, drift: [c * 0.4, 0.2, s * 0.4], priority: 'detail' })
  }
  if (chance(RATE.dirt * load, dt)) {
    const side = Math.random() < 0.5 ? TRACK.aside : -TRACK.aside
    const [bx, bz] = [x - c * TRACK.behind - s * side, z - s * TRACK.behind + c * side]
    bursts.add({ name: 'stone', x: bx, y: y + 0.08, z: bz, span: 0.55, scale: 0.25 + Math.random() * 0.3, tint: SOIL, drift: [-c * (1.4 + load) + near(0.8), 1.2 + Math.random(), -s * (1.4 + load) + near(0.8)], gravity: 7, whirl: 9, priority: 'detail' })
    if (chance(0.3, 1)) bursts.add({ name: 'dust', x: bx, y: y + 0.05, z: bz, span: 0.8, scale: 0.8 + load * 0.5, tint: DUST, fade: 0.45, drift: [-c * 0.7, 0.25, -s * 0.7], priority: 'detail' })
  }
  if (chance(RATE.exhaust * load * load, dt)) bursts.add({ name: 'smoke', x: x - c * 0.5, y: y + 1.5, z: z - s * 0.5, span: 1.3, scale: 0.6, tint: HAZE, fade: 0.45, drift: [near(0.3), 1, 0], ahead: 0.5, priority: 'detail' })
}
