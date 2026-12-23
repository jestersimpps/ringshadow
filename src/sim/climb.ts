import type { Combatant, EntityId, Order, Unit } from '@sim/types'
import type { World } from '@sim/world'

export const SEATS = 6
export const LATCHED = 6
const SMALLEST_HOST = 0.8
const PERCH = 0.72
const JUMP_CLEAR = 0.35
const TAU = Math.PI * 2

export const isRidingOn = (rider: Combatant, hostId: EntityId): boolean => rider.kind === 'unit' && rider.rides === hostId

const isClimbable = (t: Combatant): t is Unit => t.kind === 'unit' && !t.def.air && t.def.radius >= SMALLEST_HOST

const seatAngle = (seat: number): number => (seat / SEATS) * TAU

const canClimb = (world: World, u: Unit): boolean => u.def.id === 'skitter' && world.player(u.owner).upgrades.has('hookedClaws')

export const tryMount = (world: World, u: Unit, t: Combatant): boolean => {
  if (!isClimbable(t) || !canClimb(world, u)) return false
  const taken = new Set(world.units.filter((r) => !r.dead && r.rides === t.id).map((r) => r.seat))
  if (taken.size >= SEATS) return false
  const approach = Math.atan2(u.y - t.y, u.x - t.x)
  const away = (seat: number): number => Math.abs(Math.atan2(Math.sin(seatAngle(seat) - approach), Math.cos(seatAngle(seat) - approach)))
  const free = Array.from({ length: SEATS }, (_, i) => i).filter((i) => !taken.has(i))
  u.seat = free.reduce((a, b) => (away(b) < away(a) ? b : a))
  u.rides = t.id
  return true
}

export const leechOn = (world: World, host: Unit): Unit | undefined => world.units.find((r) => !r.dead && r.rides === host.id && r.seat === LATCHED)

export const canLatch = (world: World, u: Unit, t: Combatant): t is Unit => !u.rides && t.kind === 'unit' && !t.def.air && t.def.speed > 0 && !leechOn(world, t)

export const latch = (world: World, u: Unit, t: Unit): boolean => {
  if (!canLatch(world, u, t)) return false
  Object.assign(u, { rides: t.id, seat: LATCHED, windup: 0, hidden: false, stillFor: 0 })
  return true
}

const leavesFor = (o: Order | undefined, host: Unit): boolean =>
  o !== undefined && o.kind !== 'attackMove' && o.kind !== 'patrol' && o.kind !== 'hold' && !(o.kind === 'attack' && o.targetId === host.id)

const letGo = (u: Unit, host: Unit | null): void => {
  const angle = seatAngle(u.seat)
  u.rides = 0
  u.windup = 0
  if (!host) return
  const clear = host.def.radius + u.def.radius + JUMP_CLEAR
  u.x = host.x + Math.cos(angle) * clear
  u.y = host.y + Math.sin(angle) * clear
}

export const hostOf = (world: World, u: Unit): Unit | null => {
  if (!u.rides) return null
  const host = world.combatant(u.rides)
  if (host?.kind === 'unit' && host.status.stance !== 'under' && !leavesFor(u.orders[0], host)) return host
  letGo(u, host?.kind === 'unit' ? host : null)
  return null
}

export const carryRiders = (world: World): void => {
  for (const u of world.units) {
    if (u.dead || !u.rides) continue
    const host = world.combatant(u.rides)
    if (host?.kind !== 'unit') continue
    if (u.seat === LATCHED) {
      Object.assign(u, { x: host.x, y: host.y, facing: host.facing })
      continue
    }
    const angle = seatAngle(u.seat)
    u.x = host.x + Math.cos(angle) * host.def.radius * PERCH
    u.y = host.y + Math.sin(angle) * host.def.radius * PERCH
  }
}
