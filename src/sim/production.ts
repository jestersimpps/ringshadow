import { acquire, canHit, fire, gap } from '@sim/combat'
import { UNITS } from '@sim/factions'
import type { Building, Unit, UnitId, UpgradeId, Vec2 } from '@sim/types'
import { gatherOrder, nearestNode } from '@sim/units'
import { DT, type World } from '@sim/world'

export const PHOSPHOR_RATE = 1.3
const LITTER_SECONDS = 75
const LITTER_HQ = 2
const NEST_REGEN = 1.5
const GLOAM_GROWTH = 0.85

const litterSize = (world: World, b: Building): number => {
  const surge = world.player(b.owner).upgrades.has('litterSurge') ? 1 : 0
  if (b.def.id === 'hollow') return LITTER_HQ + surge
  return b.def.id === 'warren' ? surge : 0
}

export const litterIn = (world: World, b: Building): number | null => {
  if (b.progress < 1 || !litterSize(world, b)) return null
  return LITTER_SECONDS - (world.time % LITTER_SECONDS)
}

const exitPoint = (world: World, b: Building): Vec2 => {
  const angle = b.hasRally ? Math.atan2(b.rallyY - b.y, b.rallyX - b.x) : b.facing
  const r = b.def.size / 2 + 0.7
  const scale = 1 / Math.max(Math.abs(Math.cos(angle)), Math.abs(Math.sin(angle)))
  const x = b.x + Math.cos(angle) * r * scale
  const y = b.y + Math.sin(angle) * r * scale
  return world.nav.nearestFree(x, y) ?? { x, y }
}

const release = (world: World, b: Building, id: UnitId): Unit => {
  const at = exitPoint(world, b)
  const u = world.spawnUnit(id, b.owner, at.x + world.rng.range(-0.2, 0.2), at.y + world.rng.range(-0.2, 0.2), Math.atan2(at.y - b.y, at.x - b.x))
  world.events.push({ kind: 'spawned', id: u.id, owner: b.owner, x: u.x, y: u.y })
  if (!b.hasRally) {
    const node = u.def.role === 'worker' ? nearestNode(world, b.x, b.y, 12) : null
    if (node) u.orders.push(gatherOrder(node))
    return u
  }
  const node = world.node(b.rallyTarget)
  if (node && u.def.role === 'worker') u.orders.push(gatherOrder(node))
  else {
    const jitterX = b.rallyX + world.rng.range(-1, 1)
    const jitterY = b.rallyY + world.rng.range(-1, 1)
    u.orders.push({ kind: 'move', x: jitterX, y: jitterY, goalX: b.rallyX, goalY: b.rallyY, targetId: 0, building: null, ability: null })
  }
  return u
}

const stepQueue = (world: World, b: Building): void => {
  const item = b.queue[0]
  if (!item) return
  item.time += DT
  if (item.time < item.total) return
  b.queue.shift()
  const p = world.player(b.owner)
  if (item.kind === 'upgrade') {
    const id = item.id as UpgradeId
    p.upgrades.add(id)
    p.researching.delete(id)
    world.events.push({ kind: 'researched', owner: p.id, upgrade: id })
    return
  }
  const def = UNITS[item.id as UnitId]
  p.rosterUsed -= def.roster
  for (let i = 0; i < def.batch; i++) release(world, b, def.id)
  p.stats.unitsBuilt += def.batch
}

const birthLitter = (world: World, b: Building): void => {
  const p = world.player(b.owner)
  const count = litterSize(world, b)
  for (let i = 0; i < count && p.rosterUsed + 0.5 <= p.rosterCap; i++) release(world, b, 'skitter')
  world.events.push({ kind: 'litter', owner: b.owner, x: b.x, y: b.y })
}

const stepTurret = (world: World, b: Building): void => {
  const weapon = b.def.weapon
  if (!weapon) return
  if (b.cooldown > 0) b.cooldown -= DT
  if (b.offUntil > world.time) return
  let target = world.combatant(b.target)
  if (target && (!canHit(weapon, target) || gap(b, target) > weapon.range + 0.5 || !world.canSee(b.owner, target))) target = null
  if (!target && (world.tick + b.id) % 5 === 0) target = acquire(world, b, weapon, weapon.range)
  b.target = target?.id ?? 0
  if (!target) return
  b.facing = Math.atan2(target.y - b.y, target.x - b.x)
  if (b.cooldown > 0) return
  fire(world, b, target, weapon)
  b.cooldown = weapon.cooldown
}

const stepConstruction = (world: World, b: Building): void => {
  const crew = b.def.faction === 'gloam' ? GLOAM_GROWTH : b.builders ? 1 + (b.builders - 1) * 0.5 : 0
  b.builders = 0
  if (!crew) return
  const gain = (DT / b.def.buildTime) * crew
  b.progress += gain
  b.hp = Math.min(b.maxHp, b.hp + b.maxHp * 0.9 * gain)
  if (b.progress < 1) return
  world.finishBuilding(b)
  world.events.push({ kind: 'buildingDone', id: b.id, owner: b.owner, x: b.x, y: b.y })
}

export const stepBuilding = (world: World, b: Building): void => {
  if (b.progress < 1) {
    stepConstruction(world, b)
    return
  }
  b.builders = 0
  stepQueue(world, b)
  stepTurret(world, b)
  if (b.def.role === 'collector') {
    const p = world.player(b.owner)
    const gain = PHOSPHOR_RATE * DT
    p.phosphor += gain
    p.stats.phosphorMined += gain
  }
  if (b.def.faction !== 'gloam') return
  const wait = litterIn(world, b)
  if (wait !== null && wait <= DT) birthLitter(world, b)
  if (b.hp < b.maxHp) b.hp = Math.min(b.maxHp, b.hp + NEST_REGEN * DT)
}
