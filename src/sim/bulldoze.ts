import { fire } from '@sim/combat'
import { shareOf, turnToward } from '@sim/footwork'
import type { Combatant, Unit, WeaponDef } from '@sim/types'
import { DT, type World } from '@sim/world'

export const PUSH_LIMIT = 16
const DOOR = { half: 0.95, reach: 0.3, near: 0.2 }
const PACKED = 0.14
const MOST_IN_FRONT = 24
const PACE = 0.85
const STEER = 1.5
const FACING = 0.6
const GAINS = 1.4
const LOSES = 5
const FEELS = 0.15
const LOAD = { grows: 6, eases: 1.6 }
const DENSITY = { flesh: 10, machine: 16, armoured: 1.3 }

export const weightOf = (u: Unit): number =>
  u.def.radius ** 2 * (u.def.machine ? DENSITY.machine : DENSITY.flesh) * (u.def.armorClass === 'heavy' ? DENSITY.armoured : 1)

const isLoose = (u: Unit, t: Unit): boolean => !t.dead && t.owner !== u.owner && !t.def.air && !t.rides && !t.status.lifted && t.status.stance !== 'under'

const isAnchored = (t: Unit): boolean => t.def.speed === 0 || t.status.stance === 'open'

const isPushingBack = (u: Unit, t: Unit): boolean => t.def.id === 'bulwark' && t.action === 'attack' && Math.cos(t.facing - u.facing) < -0.5

const isAtDoor = (u: Unit, t: Unit): boolean => {
  const [dx, dy] = [t.x - u.x, t.y - u.y]
  const ahead = dx * Math.cos(u.facing) + dy * Math.sin(u.facing)
  const aside = Math.abs(dy * Math.cos(u.facing) - dx * Math.sin(u.facing))
  return ahead > DOOR.near && ahead < u.def.radius + t.def.radius + DOOR.reach && aside < DOOR.half + t.def.radius * 0.5
}

/** Everything the doors touch, and everything wedged behind that. */
export const packOf = (world: World, u: Unit): Unit[] => {
  const pack: Unit[] = []
  world.spatial.query(u.x, u.y, u.def.radius + 1.6, (t) => {
    if (pack.length < MOST_IN_FRONT && isLoose(u, t) && isAtDoor(u, t)) pack.push(t)
  })
  for (let i = 0; i < pack.length; i++) {
    const front = pack[i] as Unit
    world.spatial.query(front.x, front.y, front.def.radius + 1.4, (t) => {
      if (pack.length >= MOST_IN_FRONT || !isLoose(u, t) || pack.includes(t)) return
      const [dx, dy] = [t.x - front.x, t.y - front.y]
      if (Math.hypot(dx, dy) < front.def.radius + t.def.radius + PACKED && dx * Math.cos(u.facing) + dy * Math.sin(u.facing) > 0) pack.push(t)
    })
  }
  return pack
}

const helpers = (world: World, u: Unit, pack: readonly Unit[]): number => {
  let count = 1
  world.spatial.query(u.x, u.y, u.def.radius * 2 + 1.6, (ally) => {
    if (ally === u || ally.dead || ally.owner !== u.owner || ally.def.id !== 'bulwark' || ally.action !== 'attack') return
    if (Math.cos(ally.facing - u.facing) > 0.5 && pack.some((t) => isAtDoor(ally, t))) count++
  })
  return count
}

/** 0 is an empty road, 1 is as much as the engine can move. */
export const loadOf = (world: World, u: Unit, pack: readonly Unit[], target: Combatant, touching: boolean): number => {
  if (target.kind === 'building' && touching) return 1
  if (pack.some((t) => isAnchored(t) || isPushingBack(u, t))) return 1
  const weight = pack.reduce((sum, t) => sum + weightOf(t), 0)
  return Math.min(1, weight / (PUSH_LIMIT * helpers(world, u, pack)))
}

const advance = (world: World, u: Unit, pack: readonly Unit[], step: number): boolean => {
  const [dx, dy] = [Math.cos(u.facing) * step, Math.sin(u.facing) * step]
  if ([u, ...pack].some((t) => world.nav.isBlocked(t.x + dx, t.y + dy))) return false
  for (const t of [u, ...pack]) {
    t.x += dx
    t.y += dy
  }
  return true
}

export const bulldoze = (world: World, u: Unit, t: Combatant, weapon: WeaponDef, speed: number, touching: boolean, mayMove: boolean): void => {
  const { status } = u
  u.action = 'attack'
  u.wayAt = -99
  const off = turnToward(u, Math.atan2(t.y - u.y, t.x - u.x), STEER)
  const pack = packOf(world, u)
  const load = loadOf(world, u, pack, t, touching)
  status.load = shareOf(status.load, load, (load > status.load ? LOAD.grows : LOAD.eases) * DT)
  const wanted = mayMove && off < FACING ? 1 - status.load : 0
  status.drive = shareOf(status.drive, wanted, (wanted > status.drive ? GAINS : LOSES) * DT)
  if (status.drive > 0 && !advance(world, u, pack, speed * PACE * status.drive * DT)) {
    status.drive = 0
    status.load = 1
  }
  for (const pushed of pack) {
    pushed.status.pressedUntil = world.time + FEELS
    pushed.status.pressedFrom = u.facing
  }
  if (u.cooldown > 0 || off >= FACING) return
  fire(world, u, t, weapon)
  u.cooldown = weapon.cooldown
  u.stillFor = 0
}
