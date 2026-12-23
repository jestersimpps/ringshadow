import { gap, isAir } from '@sim/combat'
import { isSmall } from '@sim/control'
import { ABILITIES } from '@sim/factions'
import { bestLampAim } from '@sim/lamp'
import { canCastAt } from '@sim/powers'
import type { AbilityId, PlayerId, Unit, Vec2 } from '@sim/types'
import type { World } from '@sim/world'

const CROWD = 4
const LAMP_CROWD = 5
const LINE = { reach: 14, half: 0.7, worth: 4 }
const TROPHY = 150
const DOOR = { least: 10, most: 25, step: 1.5 }

const HERE: Vec2 = { x: 0, y: 0 }

export const seenFoes = (world: World, u: Unit, reach: number): Unit[] => {
  const found: Unit[] = []
  world.spatial.query(u.x, u.y, reach, (t) => {
    if (!t.dead && t.owner !== u.owner && t.def.id !== 'larva' && Math.hypot(t.x - u.x, t.y - u.y) < reach && world.canSee(u.owner, t)) found.push(t)
  })
  return found
}

const densest = (units: readonly Unit[], radius: number, worth: (u: Unit) => number, least: number): Vec2 | null => {
  let best: Vec2 | null = null
  let most = least - 0.01
  for (const u of units) {
    const total = units.reduce((sum, o) => sum + (Math.hypot(o.x - u.x, o.y - u.y) < radius ? worth(o) : 0), 0)
    if (total > most) {
      most = total
      best = { x: u.x, y: u.y }
    }
  }
  return best
}

const bestLine = (u: Unit, foes: readonly Unit[]): Vec2 | null => {
  let best: Vec2 | null = null
  let most = LINE.worth - 0.01
  for (const aim of foes) {
    const angle = Math.atan2(aim.y - u.y, aim.x - u.x)
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    const total = foes.reduce((sum, t) => {
      const [ahead, aside] = [(t.x - u.x) * c + (t.y - u.y) * s, Math.abs((t.y - u.y) * c - (t.x - u.x) * s)]
      return sum + (!isAir(t) && ahead > 0 && ahead < LINE.reach && aside < LINE.half + t.def.radius ? 1 + t.def.radius : 0)
    }, 0)
    if (total <= most) continue
    most = total
    best = { x: aim.x, y: aim.y }
  }
  return best
}

const costOf = (u: Unit): number => (u.def.cost.iron + u.def.cost.phosphor) / u.def.batch

const dearest = (units: readonly Unit[], least: number): Vec2 | null =>
  units.reduce<Unit | null>((best, u) => (costOf(u) >= least && (!best || costOf(u) > costOf(best)) ? u : best), null)

const doorway = (world: World, u: Unit): Vec2 | null => {
  const goal = u.orders[0]
  if (goal?.kind !== 'attackMove') return null
  const far = Math.hypot(goal.goalX - u.x, goal.goalY - u.y)
  const [dx, dy] = [(goal.goalX - u.x) / far, (goal.goalY - u.y) / far]
  for (let d = Math.min(DOOR.most, far); d > DOOR.least; d -= DOOR.step) {
    const [x, y] = [u.x + dx * d, u.y + dy * d]
    if (canCastAt(world, u, 'openDoor', x, y) && !world.nav.isBlocked(x, y)) return { x, y }
  }
  return null
}

const blackoutWorth = (t: Unit): number => (t.status.stance === 'dome' ? 3 : t.def.machine ? 1.5 : t.def.faction === 'gloam' ? 0.6 : 0)

const aimFor = (world: World, u: Unit, id: AbilityId): Vec2 | null => {
  const { range, radius } = ABILITIES[id]
  const target = world.combatant(u.target)
  const near = target && target.owner !== u.owner ? gap(u, target) : Infinity
  switch (id) {
    case 'charge': return near > 2 && near < 8 ? HERE : null
    case 'divide': return near < 4 ? HERE : null
    case 'nest': return u.status.stance === 'none' && seenFoes(world, u, 9).length >= CROWD ? HERE : null
    case 'openWide': return u.status.stance === 'none' && seenFoes(world, u, 8).filter((t) => t.def.weapon?.projectile).length >= CROWD - 1 ? HERE : null
    case 'dome': {
      const friends = world.units.filter((t) => !t.dead && t.owner === u.owner && Math.hypot(t.x - u.x, t.y - u.y) < radius)
      return friends.some((t) => world.time - t.lastHit < 1) && friends.length > 2 && seenFoes(world, u, 9).length >= CROWD - 1 ? HERE : null
    }
    case 'fullBeam': {
      const aim = bestLampAim(world, u)
      return aim.foes >= LAMP_CROWD ? aim : null
    }
    case 'skippingSlug': return bestLine(u, seenFoes(world, u, LINE.reach))
    case 'blackout': return densest(seenFoes(world, u, range + 2), radius, blackoutWorth, 3)
    case 'undertow': return densest(seenFoes(world, u, range + 1).filter((t) => isSmall(t) && !isAir(t)), radius, () => 1, 3)
    case 'carryOff': return u.hp > u.maxHp * 0.6 ? dearest(seenFoes(world, u, range).filter((t) => isSmall(t) && !isAir(t) && !t.status.grippedBy && !t.rides), 50) : null
    case 'namePrey': return dearest(seenFoes(world, u, range), TROPHY)
    case 'openDoor': return doorway(world, u)
    case 'shroud': return densest(seenFoes(world, u, range + 5), radius, () => 1, CROWD)
    default: return densest(seenFoes(world, u, range + 2), radius, () => 1, CROWD)
  }
}

export const isReady = (world: World, u: Unit): boolean =>
  !u.dead && u.def.ability !== null && u.abilityReady <= world.time && u.orders[0]?.kind !== 'cast' && u.status.offUntil <= world.time

export const castWell = (world: World, u: Unit): boolean => {
  const id = u.def.ability
  if (!id || !isReady(world, u)) return false
  const at = aimFor(world, u, id)
  if (!at) return false
  const march = ABILITIES[id].targeted && id !== 'carryOff' ? u.orders.find((o) => o.kind === 'attackMove') : undefined
  world.issue(u.owner, { kind: 'cast', units: [u.id], ability: id, x: at.x, y: at.y, queue: false })
  if (march) world.issue(u.owner, { kind: 'attackMove', units: [u.id], x: march.goalX, y: march.goalY, queue: true })
  return true
}

export const useAbilities = (world: World, owner: PlayerId): void => {
  const used = new Set<AbilityId>()
  for (const u of world.units) {
    const id = u.def.ability
    if (u.owner !== owner || !id || (ABILITIES[id].targeted && used.has(id))) continue
    if (castWell(world, u)) used.add(id)
  }
}
