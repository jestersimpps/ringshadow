import { gap } from '@sim/combat'
import type { Combatant, Unit } from '@sim/types'
import { DT, type World } from '@sim/world'

const NIMBLE = 0.6
const ARM = 1.2
const ELBOW_ROOM = 1.75
const SIDESTEP = 0.12
const PROWL = 0.2
const READY = 0.12
const GOLDEN = 0.618
const SWING = { least: 0.9, spread: 0.2, turn: 0.377 }

const TURN_RATE = 11

export const shareOf = (from: number, to: number, most: number): number => from + Math.max(-most, Math.min(most, to - from))

export const turnToward = (u: Unit, angle: number, rate = TURN_RATE): number => {
  const delta = Math.atan2(Math.sin(angle - u.facing), Math.cos(angle - u.facing))
  u.facing += shareOf(0, delta, rate * DT)
  return Math.abs(delta)
}

const fraction = (n: number): number => n - Math.floor(n)

export const rhythm = (u: Unit): number => SWING.least + SWING.spread * fraction(u.id * GOLDEN + u.attackSeq * SWING.turn)

export const isBrawler = (u: Unit): boolean => {
  const { weapon, radius, air } = u.def
  return weapon !== null && !weapon.projectile && weapon.range <= ARM && radius <= NIMBLE && !air
}

const isDuelist = (u: Unit): boolean => u.def.id === 'glaive' || u.def.id === 'echo'

const crowding = (world: World, u: Unit, t: Combatant): number => {
  const [ux, uy] = [u.x - t.x, u.y - t.y]
  let side = 0
  let nearest = Infinity
  world.spatial.query(u.x, u.y, u.def.radius * ELBOW_ROOM + 1, (ally) => {
    if (ally === u || ally.dead || ally.owner !== u.owner || ally.def.air) return
    const d = Math.hypot(ally.x - u.x, ally.y - u.y)
    if (d >= nearest || d > (u.def.radius + ally.def.radius) * ELBOW_ROOM) return
    nearest = d
    const turn = ux * (ally.y - t.y) - uy * (ally.x - t.x)
    side = Math.abs(turn) < 1e-4 ? (u.id % 2 ? 1 : -1) : -Math.sign(turn)
  })
  return side
}

export const sidestep = (world: World, u: Unit, t: Combatant, speed: number, range: number): void => {
  if (u.cooldown < READY || u.hold || t.kind !== 'unit' || !isBrawler(u)) return
  const crowded = crowding(world, u, t)
  const side = crowded || (isDuelist(u) ? (u.id % 2 ? 1 : -1) : 0)
  if (!side) return
  const far = Math.hypot(u.x - t.x, u.y - t.y)
  if (far < 0.05) return
  const angle = Math.atan2(u.y - t.y, u.x - t.x) + (side * speed * (crowded ? SIDESTEP : PROWL) * DT) / far
  const [x, y] = [t.x + Math.cos(angle) * far, t.y + Math.sin(angle) * far]
  if (world.nav.isBlocked(x, y) || gap({ ...u, x, y }, t) > range) return
  u.x = x
  u.y = y
}
