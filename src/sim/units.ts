import { canLatch, hostOf, isRidingOn, SEATS, tryMount } from '@sim/climb'
import { bulldoze } from '@sim/bulldoze'
import { acquire, boxDistance, canHit, fire, gap, inflict, vanish, weaponFor } from '@sim/combat'
import { areGunsOff, isOff } from '@sim/control'
import { ABILITIES, BUILDINGS } from '@sim/factions'
import { rhythm, sidestep, turnToward } from '@sim/footwork'
import { dragHost, startLeap, stepHabits, stepLeap, waitsForLeap, weld } from '@sim/habits'
import { lightLamp, stepLamp } from '@sim/lamp'
import { canAfford, canPlace, pay } from '@sim/placement'
import { announce, canCastAt, castReach, stepPowers, stepStance, strikePose, victimAt } from '@sim/powers'
import type { AbilityId, Building, Combatant, Order, ResourceNode, Unit, Vec2, WeaponDef, Zone } from '@sim/types'
import { DT, type World } from '@sim/world'

export const CARRY = 5
const MINE_TIME = 2
const BURN_DPS = 5
const FLARE_DPS = 4
const SHELL_REGEN = 1.6
const REGEN_DELAY = 5
const STILL_SECONDS = 2.2
const TURNING_PACE = 0.3
const NODE_HALF = 0.5
const TOUCHING = 0.08
const SLAG_DPS = 8
const QUILL_PER_TILE = 4
const NEST_PACE = 3
const ORBIT = { turn: 0.55, reach: 0.65 }

const scratch: Vec2 = { x: 0, y: 0 }

export const isGathering = (u: Unit): boolean => {
  const kind = u.orders[0]?.kind
  return kind === 'gather' || kind === 'return'
}

export const canHide = (u: Unit): boolean => u.def.id === 'grasp' || (u.def.faction === 'keth' && u.def.role !== 'worker' && !u.def.air && u.def.speed > 0)

const insideHostile = (world: World, u: Unit, kind: Zone['kind']): Zone | undefined =>
  world.zones.find((z) => z.kind === kind && z.owner !== u.owner && Math.hypot(z.x - u.x, z.y - u.y) < z.radius)

export const rangeOf = (world: World, u: Unit): number =>
  (u.def.weapon?.range ?? 0) + (u.def.id === 'linesman' && world.player(u.owner).upgrades.has('longBarrels') ? 1 : 0)

export const speedOf = (world: World, u: Unit): number => {
  if (u.rootUntil > world.time || isOff(world, u)) return 0
  let speed = u.def.speed
  if (u.slowUntil > world.time) speed *= u.status.slowTo
  if (u.boostUntil > world.time) speed *= 2
  return u.def.role !== 'worker' && world.player(u.owner).upgrades.has('quickBlood') ? speed * 1.15 : speed
}

interface Goal {
  x: number
  y: number
  half: number
}

const travel = (world: World, u: Unit, x: number, y: number, goal: Goal): void => {
  const step = speedOf(world, u) * DT
  u.action = 'move'
  u.work = 0
  if (step <= 0) {
    u.action = 'idle'
    return
  }
  if (u.def.air) {
    advance(u, x, y, step)
    return
  }
  if (world.tick - u.wayAt >= 4 || Math.hypot(u.wayX - u.x, u.wayY - u.y) < 0.35) {
    u.wayAt = world.tick
    route(world, u, x, y, goal)
  }
  advance(u, u.wayX, u.wayY, step)
}

const route = (world: World, u: Unit, x: number, y: number, goal: Goal): void => {
  const slack = Math.min(u.def.radius, 0.45)
  if (Math.hypot(x - u.x, y - u.y) < 13 && goal.half === 0 && world.nav.lineClear(u.x, u.y, x, y, slack, false)) {
    u.wayX = x
    u.wayY = y
    return
  }
  const wide = u.def.radius > 0.6
  let found = world.nav.waypoint(world.nav.field(goal.x, goal.y, goal.half, wide), u.x, u.y, u.def.radius, scratch)
  if (!found && wide) found = world.nav.waypoint(world.nav.field(goal.x, goal.y, goal.half, false), u.x, u.y, u.def.radius, scratch)
  u.wayX = found ? scratch.x : x
  u.wayY = found ? scratch.y : y
}

const advance = (u: Unit, x: number, y: number, step: number): void => {
  const dx = x - u.x
  const dy = y - u.y
  const d = Math.hypot(dx, dy)
  if (d < 0.001) return
  const off = turnToward(u, Math.atan2(dy, dx))
  const drive = Math.min(d, step * Math.max(TURNING_PACE, Math.cos(off)))
  u.x += (dx / d) * drive
  u.y += (dy / d) * drive
}

const halt = (u: Unit): void => {
  if (u.action === 'move') u.action = 'idle'
  u.wayAt = -99
}

const nextOrder = (u: Unit): void => {
  u.orders.shift()
  u.stuck = 0
  u.target = 0
  u.work = 0
  u.wayAt = -99
  u.guardX = u.x
  u.guardY = u.y
  u.action = 'idle'
}

export const nearestNode = (world: World, x: number, y: number, radius: number, free = false): ResourceNode | null => {
  let best: ResourceNode | null = null
  let bestDistance = radius
  for (const n of world.nodes) {
    if (n.dead || (free && n.miners > 0)) continue
    const d = Math.hypot(n.x - x, n.y - y)
    if (d < bestDistance) {
      bestDistance = d
      best = n
    }
  }
  return best
}

export const gatherOrder = (n: ResourceNode): Order => ({ kind: 'gather', x: n.x, y: n.y, goalX: n.x, goalY: n.y, targetId: n.id, building: null, ability: null })

const finishWork = (world: World, u: Unit): void => {
  nextOrder(u)
  if (u.orders.length || u.def.role !== 'worker') return
  const node = nearestNode(world, u.x, u.y, 22)
  if (node) u.orders.push(gatherOrder(node))
}

const chase = (world: World, u: Unit, t: Combatant): void => {
  if (t.kind === 'building') travel(world, u, t.x, t.y, { x: t.x, y: t.y, half: t.def.size / 2 })
  else travel(world, u, t.x, t.y, { x: Math.floor(t.x / 2) * 2 + 1, y: Math.floor(t.y / 2) * 2 + 1, half: 0 })
}

const pace = (world: World, u: Unit, weapon: WeaponDef): number =>
  (weapon.cooldown * rhythm(u) * (insideHostile(world, u, 'shroud') ? 1.67 : 1)) / (u.status.stance === 'nest' ? NEST_PACE : 1)

const circle = (world: World, u: Unit, t: Combatant, range: number): void => {
  const angle = Math.atan2(u.y - t.y, u.x - t.x) + ORBIT.turn
  const far = range * ORBIT.reach + u.def.radius + (t.kind === 'unit' ? t.def.radius : t.def.size / 2)
  const at = { x: t.x + Math.cos(angle) * far, y: t.y + Math.sin(angle) * far }
  travel(world, u, at.x, at.y, { ...at, half: 0 })
}

const attackWith = (world: World, u: Unit, t: Combatant, mayMove: boolean): void => {
  const weapon = weaponFor(u, t)
  if (!weapon) return
  const d = gap(u, t)
  const range = weapon === u.def.weapon ? rangeOf(world, u) : weapon.range
  if (u.def.id === 'dustrunner' && d <= range) {
    if (mayMove) circle(world, u, t, range)
    return
  }
  if (areGunsOff(world, u)) {
    u.windup = 0
    if (d > range && mayMove) chase(world, u, t)
    return
  }
  if (u.def.id === 'bulwark' && d <= range) return bulldoze(world, u, t, weapon, speedOf(world, u), d <= TOUCHING, mayMove)
  if (u.windup > 0) {
    turnToward(u, Math.atan2(t.y - u.y, t.x - u.x))
    u.windup -= DT
    u.action = 'attack'
    if (u.windup > 0) return
    u.windup = 0
    if (d > range + 1.5) return
    fire(world, u, t, weapon)
    u.cooldown = pace(world, u, weapon)
    u.stillFor = 0
    u.hidden = false
    return
  }
  if (d < weapon.minRange) {
    if (!mayMove) return
    const away = Math.atan2(u.y - t.y, u.x - t.x)
    travel(world, u, u.x + Math.cos(away) * 2, u.y + Math.sin(away) * 2, { x: u.x + Math.cos(away) * 2, y: u.y + Math.sin(away) * 2, half: 0 })
    return
  }
  if (d > range) {
    if (u.cooldown <= 0 && startLeap(world, u, t)) return
    if (mayMove) chase(world, u, t)
    else halt(u)
    return
  }
  if (tryMount(world, u, t)) return
  if (u.def.id === 'grasp' && u.cooldown <= 0 && canLatch(world, u, t) && startLeap(world, u, t)) return
  u.action = 'attack'
  u.wayAt = -99
  const off = turnToward(u, Math.atan2(t.y - u.y, t.x - u.x))
  if (u.cooldown <= 0 && off < 0.6) u.windup = Math.max(DT, weapon.windup)
  else if (mayMove) sidestep(world, u, t, speedOf(world, u), range)
}

const validTarget = (world: World, u: Unit, id: number): Combatant | null => {
  const t = world.combatant(id)
  if (!t || t.owner === u.owner || !u.def.weapon || !canHit(u.def.weapon, t) || isRidingOn(t, u.id) || !world.canSee(u.owner, t)) return null
  return t
}

const seekTarget = (world: World, u: Unit, leash: number): Combatant | null => {
  const weapon = u.def.weapon
  if (!weapon || u.def.role === 'worker') return null
  let current = validTarget(world, u, u.target)
  if (current && gap(u, current) > leash + 2) current = null
  if (u.windup > 0 && current) return current
  if ((world.tick + u.id) % 6 === 0 || (!current && u.target)) {
    const found = acquire(world, u, weapon, leash)
    if (found && (!current || gap(u, current) > rangeOf(world, u) || current.kind === 'building')) current = found
  }
  u.target = current?.id ?? 0
  if (!current) u.windup = 0
  return current
}

const aggroRadius = (world: World, u: Unit): number => Math.max(rangeOf(world, u) + 2, 6.5)

const tend = (world: World, u: Unit, mayMove: boolean): boolean => {
  if (!u.def.heal) return false
  let patient = world.combatant(u.target)
  if (!patient || patient.hp >= patient.maxHp || patient.owner !== u.owner || gap(u, patient) > 9) patient = null
  if (!patient && (world.tick + u.id) % 5 === 0) {
    let worst = 0.98
    world.spatial.query(u.x, u.y, 8, (t) => {
      if (t.owner !== u.owner || t === u || t.hp / t.maxHp >= worst) return
      worst = t.hp / t.maxHp
      patient = t
    })
  }
  u.target = patient?.id ?? 0
  if (!patient) return false
  if (gap(u, patient) > 4) {
    if (!mayMove) return false
    chase(world, u, patient)
    return true
  }
  halt(u)
  turnToward(u, Math.atan2(patient.y - u.y, patient.x - u.x))
  patient.hp = Math.min(patient.maxHp, patient.hp + u.def.heal * DT)
  u.action = 'attack'
  return true
}

const stepIdle = (world: World, u: Unit): void => {
  if (tend(world, u, !u.hold) || weld(world, u)) return
  const radius = u.hold ? rangeOf(world, u) : aggroRadius(world, u)
  const target = seekTarget(world, u, radius)
  const strayed = Math.hypot(u.x - u.guardX, u.y - u.guardY)
  if (target && waitsForLeap(u, target)) {
    halt(u)
    return
  }
  if (target && (u.hold || strayed < 12)) {
    attackWith(world, u, target, !u.hold)
    return
  }
  u.target = 0
  if (!u.hold && strayed > 2.5 && u.def.weapon && u.stuck < 1.2) {
    travel(world, u, u.guardX, u.guardY, { x: u.guardX, y: u.guardY, half: 0 })
    return
  }
  if (u.stuck >= 1.2 || strayed <= 2.5) {
    u.guardX = u.x
    u.guardY = u.y
  }
  halt(u)
  u.action = 'idle'
}

const arrived = (u: Unit, o: Order): boolean => {
  const d = Math.hypot(o.x - u.x, o.y - u.y)
  return d < 0.15 || (u.stuck > 0.45 && d < 3.5) || (u.stuck > 2.5 && d < 9) || u.stuck > 6
}

const stepMove = (world: World, u: Unit, o: Order): void => {
  if (arrived(u, o)) {
    nextOrder(u)
    return
  }
  const near = Math.hypot(o.goalX - u.x, o.goalY - u.y) < 13
  const direct = near && world.nav.lineClear(u.x, u.y, o.x, o.y, Math.min(u.def.radius, 0.45), false)
  travel(world, u, direct ? o.x : o.goalX, direct ? o.y : o.goalY, { x: o.goalX, y: o.goalY, half: 0 })
}

const stepAttackMove = (world: World, u: Unit, o: Order): void => {
  if (tend(world, u, false)) return
  const target = seekTarget(world, u, aggroRadius(world, u))
  if (target) {
    u.stuck = 0
    attackWith(world, u, target, true)
    return
  }
  const patrol = o.kind === 'patrol'
  const before = u.orders.length
  stepMove(world, u, o)
  if (patrol && u.orders.length < before) u.orders.push({ ...o, x: o.goalX, y: o.goalY })
}

const stepAttack = (world: World, u: Unit, o: Order): void => {
  const t = validTarget(world, u, o.targetId)
  if (!t) {
    nextOrder(u)
    return
  }
  u.target = t.id
  attackWith(world, u, t, true)
}

const dropOff = (world: World, u: Unit): boolean => {
  let hq: Building | null = null
  let best = Infinity
  for (const b of world.buildings) {
    if (b.owner !== u.owner || b.dead || b.def.role !== 'hq' || b.progress < 1) continue
    const d = Math.hypot(b.x - u.x, b.y - u.y)
    if (d < best) {
      best = d
      hq = b
    }
  }
  if (!hq) {
    halt(u)
    u.action = 'idle'
    return false
  }
  if (boxDistance(u.x, u.y, hq) - u.def.radius > 0.45) {
    travel(world, u, hq.x, hq.y, { x: hq.x, y: hq.y, half: hq.def.size / 2 })
    return false
  }
  const p = world.player(u.owner)
  p.iron += u.cargo
  p.stats.ironMined += u.cargo
  p.incomeRate += u.cargo * 5
  u.cargo = 0
  u.wayAt = -99
  return true
}

const stepGather = (world: World, u: Unit, o: Order): void => {
  if (u.cargo > 0) {
    dropOff(world, u)
    return
  }
  let node = world.node(o.targetId)
  if (!node) {
    node = nearestNode(world, o.x, o.y, 14)
    if (!node) {
      nextOrder(u)
      return
    }
    u.orders[0] = gatherOrder(node)
    u.work = 0
  }
  if (boxDistance(u.x, u.y, { x: node.x, y: node.y, def: { size: NODE_HALF * 2 } }) - u.def.radius > 0.45) {
    travel(world, u, node.x, node.y, { x: node.x, y: node.y, half: NODE_HALF })
    return
  }
  turnToward(u, Math.atan2(node.y - u.y, node.x - u.x))
  if (u.work <= 0) {
    if (node.miners > 0) {
      const free = nearestNode(world, node.x, node.y, 6.5, true)
      if (free) u.orders[0] = gatherOrder(free)
      halt(u)
      u.action = 'idle'
      return
    }
    node.miners++
    u.nodeId = node.id
  }
  u.action = 'gather'
  u.work += DT
  if (world.tick % 9 === u.id % 9) world.events.push({ kind: 'mined', id: node.id, x: node.x, y: node.y })
  if (u.work < MINE_TIME) return
  u.cargo = Math.min(CARRY, node.amount)
  node.amount -= u.cargo
  u.work = 0
  u.wayAt = -99
  if (node.amount <= 0) node.dead = true
}

const stepReturn = (world: World, u: Unit): void => {
  if (u.cargo > 0 && !dropOff(world, u)) return
  finishWork(world, u)
}

const stepPlace = (world: World, u: Unit, o: Order): void => {
  const def = BUILDINGS[o.building as keyof typeof BUILDINGS]
  const site = { x: o.x, y: o.y, def }
  if (boxDistance(u.x, u.y, site) - u.def.radius > 0.6 && u.stuck < 4) {
    travel(world, u, o.x, o.y, { x: o.x, y: o.y, half: def.size / 2 })
    return
  }
  const p = world.player(u.owner)
  if (!canPlace(world, p, def.id, o.x, o.y, u)) {
    world.events.push({ kind: 'denied', owner: p.id, reason: 'placement' })
    finishWork(world, u)
    return
  }
  if (!canAfford(p, def.cost)) {
    world.events.push({ kind: 'denied', owner: p.id, reason: p.iron < def.cost.iron ? 'iron' : 'phosphor' })
    finishWork(world, u)
    return
  }
  pay(p, def.cost)
  const vent = def.onVent ? world.vents.find((v) => Math.abs(v.x - o.x) < 0.4 && Math.abs(v.y - o.y) < 0.4) : undefined
  const b = world.spawnBuilding(def.id, p.id, o.x, o.y, false, vent?.id ?? 0)
  world.events.push({ kind: 'buildingPlaced', id: b.id, owner: p.id, x: b.x, y: b.y })
  if (def.faction === 'gloam') {
    finishWork(world, u)
    return
  }
  u.orders[0] = { ...o, kind: 'construct', targetId: b.id }
}

const approachBuilding = (world: World, u: Unit, b: Building): boolean => {
  if (boxDistance(u.x, u.y, b) - u.def.radius <= 0.6) {
    turnToward(u, Math.atan2(b.y - u.y, b.x - u.x))
    return true
  }
  travel(world, u, b.x, b.y, { x: b.x, y: b.y, half: b.def.size / 2 })
  return false
}

const stepConstruct = (world: World, u: Unit, o: Order): void => {
  const b = world.combatant(o.targetId)
  if (b?.kind !== 'building' || b.progress >= 1) {
    finishWork(world, u)
    return
  }
  if (!approachBuilding(world, u, b)) return
  b.builders++
  u.action = 'build'
}

const stepRepair = (world: World, u: Unit, o: Order): void => {
  const t = world.combatant(o.targetId)
  if (!t || t.owner !== u.owner || t.hp >= t.maxHp || (t.kind === 'building' && t.progress < 1)) {
    finishWork(world, u)
    return
  }
  if (t.kind === 'building') {
    if (!approachBuilding(world, u, t)) return
  } else if (gap(u, t) > 0.8) {
    chase(world, u, t)
    return
  }
  const p = world.player(u.owner)
  const share = DT / (t.def.buildTime * 1.2)
  const price = t.def.cost.iron * share * 0.3
  if (p.iron < price) return
  p.iron -= price
  t.hp = Math.min(t.maxHp, t.hp + t.maxHp * share)
  u.action = 'build'
}

const stepFollow = (world: World, u: Unit, o: Order): void => {
  const t = world.combatant(o.targetId)
  if (!t) {
    nextOrder(u)
    return
  }
  if (tend(world, u, false)) return
  if (gap(u, t) > 1.8) chase(world, u, t)
  else halt(u)
}

const stalk = (world: World, u: Unit, o: Order): Unit | null => {
  if (!o.targetId) o.targetId = victimAt(world, u.owner, o.x, o.y)?.id ?? 0
  const prey = world.combatant(o.targetId)
  return prey?.kind === 'unit' && world.canSee(u.owner, prey) ? prey : null
}

const stepCast = (world: World, u: Unit, o: Order): void => {
  const ability = ABILITIES[o.ability as AbilityId]
  const prey = ability.id === 'carryOff' ? stalk(world, u, o) : null
  if (prey) Object.assign(o, { x: prey.x, y: prey.y })
  if (Math.hypot(o.x - u.x, o.y - u.y) > castReach(ability.id)) {
    travel(world, u, o.x, o.y, { x: o.x, y: o.y, half: 0 })
    return
  }
  const works = u.abilityReady <= world.time && canCastAt(world, u, ability.id, o.x, o.y)
  if (works) castAt(world, u, ability.id, o.x, o.y)
  nextOrder(u)
  if (works && ability.id === 'carryOff' && !u.orders.length) u.orders.push({ ...o, kind: 'move', x: o.goalX, y: o.goalY, ability: null })
}

const castAt = (world: World, u: Unit, id: AbilityId, x: number, y: number): void => {
  const ability = ABILITIES[id]
  u.abilityReady = world.time + ability.cooldown
  u.attackSeq++
  world.events.push({ kind: 'cast', ability: id, owner: u.owner, x, y, radius: ability.radius })
  if (id === 'fullBeam') lightLamp(world, u, x, y)
  else announce(world, u, id, x, y)
}

export const activate = (world: World, u: Unit, id: AbilityId): void => {
  const ability = ABILITIES[id]
  if (u.abilityReady > world.time) return
  u.abilityReady = world.time + ability.cooldown
  strikePose(world, u, id)
  world.events.push({ kind: 'cast', ability: id, owner: u.owner, x: u.x, y: u.y, radius: 1 })
}

const stepConditions = (world: World, u: Unit): void => {
  if (u.cooldown > 0) u.cooldown -= DT
  if (u.action === 'move' && u.moved < speedOf(world, u) * DT * 0.3) u.stuck += DT
  else u.stuck = Math.max(0, u.stuck - DT * 1.5)
  if (u.burnUntil > world.time) inflict(world, u, BURN_DPS * DT, u.owner, 0)
  const flare = insideHostile(world, u, 'flare')
  if (flare && !u.def.air) inflict(world, u, FLARE_DPS * DT, flare.owner, 0)
  const slag = insideHostile(world, u, 'slag')
  if (slag && !u.def.air) {
    u.burnUntil = Math.max(u.burnUntil, world.time + DT * 2)
    inflict(world, u, SLAG_DPS * DT, slag.owner, 0)
  }
  if (u.status.quilledUntil > world.time && u.moved > 0.02) inflict(world, u, u.moved * QUILL_PER_TILE, u.owner, 0)
  u.status.grounded = u.status.groundUntil > world.time
  if (u.def.faction === 'gloam' && !u.dead && u.status.deafUntil <= world.time && world.time - u.lastHit > REGEN_DELAY) u.hp = Math.min(u.maxHp, u.hp + SHELL_REGEN * DT)
  if (canHide(u)) stepStillness(world, u)
}

const stepStillness = (world: World, u: Unit): void => {
  if (u.status.leapUntil) return
  const still = u.moved < 0.01 && (u.windup <= 0 || u.hidden)
  if (!still) {
    u.stillFor = 0
    u.hidden = false
    return
  }
  const deep = world.player(u.owner).upgrades.has('deepStillness') ? 2 : 1
  u.stillFor += DT * deep
  if (u.stillFor < STILL_SECONDS || u.exposedUntil > world.time || world.time - u.lastHit < 1.5 || world.isDetected(u)) {
    u.hidden = false
    return
  }
  if ((world.tick + u.id) % 4 !== 0) return
  let crowded = false
  world.spatial.query(u.x, u.y, 2.4, (t) => {
    if (t.owner !== u.owner && Math.hypot(t.x - u.x, t.y - u.y) < 1.9 + t.def.radius) crowded = true
  })
  u.hidden = !crowded
}

const shedSkitter = (world: World, u: Unit): void => {
  if (u.def.id !== 'hunger' || !u.target || world.time < u.spawnAt) return
  u.spawnAt = world.time + 7
  const p = world.player(u.owner)
  if (p.rosterUsed + 0.5 > p.rosterCap) return
  const s = world.spawnUnit('skitter', u.owner, u.x - Math.cos(u.facing) * 1.6, u.y - Math.sin(u.facing) * 1.6, u.facing)
  world.events.push({ kind: 'litter', owner: u.owner, x: s.x, y: s.y })
}

const stepRide = (world: World, u: Unit, host: Unit): void => {
  u.target = host.id
  u.action = 'attack'
  u.stuck = 0
  dragHost(world, u, host)
  if (u.seat < SEATS) turnToward(u, Math.atan2(host.y - u.y, host.x - u.x))
  if (u.cooldown > 0 || !u.def.weapon) return
  fire(world, u, host, u.def.weapon)
  u.cooldown = u.def.weapon.cooldown * rhythm(u) * (insideHostile(world, u, 'shroud') ? 1.67 : 1)
}

export const stepUnit = (world: World, u: Unit): void => {
  if (u.action !== 'attack') Object.assign(u.status, { load: 0, drive: u.action === 'move' ? 1 : 0 })
  stepConditions(world, u)
  if (u.dead) return
  if (u.status.fadesAt && world.time >= u.status.fadesAt) return vanish(world, u)
  stepPowers(world, u)
  if (u.dead) return
  if (isOff(world, u)) {
    u.action = 'idle'
    u.windup = 0
    return
  }
  if (stepLeap(world, u) || stepStance(world, u)) return
  stepHabits(world, u)
  const host = hostOf(world, u)
  if (host) return stepRide(world, u, host)
  shedSkitter(world, u)
  stepLamp(world, u)
  const o = u.orders[0]
  if (!o) {
    stepIdle(world, u)
    return
  }
  switch (o.kind) {
    case 'move': return stepMove(world, u, o)
    case 'attackMove':
    case 'patrol': return stepAttackMove(world, u, o)
    case 'attack': return stepAttack(world, u, o)
    case 'gather': return stepGather(world, u, o)
    case 'return': return stepReturn(world, u)
    case 'place': return stepPlace(world, u, o)
    case 'construct': return stepConstruct(world, u, o)
    case 'repair': return stepRepair(world, u, o)
    case 'follow': return stepFollow(world, u, o)
    case 'cast': return stepCast(world, u, o)
    case 'hold':
      u.hold = true
      nextOrder(u)
  }
}

const yieldWeight = (u: Unit): number => {
  if (u.def.speed === 0 || u.status.stance === 'open') return 0.001
  if (u.status.load > 0) return 0.01
  if (u.action === 'move') return 1
  if (u.action === 'attack' || u.hold || u.hidden) return 0.06
  return u.action === 'idle' ? 0.55 : 0.12
}

const isApart = (u: Unit): boolean => u.rides > 0 || u.status.lifted || u.status.stance === 'under'

const TIGHT = 0.94
const ELBOW_ROOM = { reach: 1.38, step: 0.014 }

const areResting = (a: Unit, b: Unit): boolean => a.owner === b.owner && a.action === 'idle' && b.action === 'idle' && !a.hold && !b.hold && !a.orders.length && !b.orders.length

export const separate = (world: World): void => {
  for (const a of world.units) {
    if (a.dead || isApart(a) || isGathering(a)) continue
    world.spatial.query(a.x, a.y, a.def.radius + 1.4, (b) => {
      if (b.id <= a.id || isApart(b) || b.def.air !== a.def.air || isGathering(b)) return
      const touch = (a.def.radius + b.def.radius) * (a.owner === b.owner ? TIGHT : 1)
      const resting = areResting(a, b)
      const min = resting ? touch * ELBOW_ROOM.reach : touch
      let dx = b.x - a.x
      let dy = b.y - a.y
      const apart = Math.hypot(dx, dy)
      let d = apart
      if (apart >= min) return
      if (apart < 0.01) {
        const angle = (a.id * 2.4 + b.id) % 6.28
        dx = Math.cos(angle)
        dy = Math.sin(angle)
        d = 1
      }
      const wa = yieldWeight(a)
      const wb = yieldWeight(b)
      const squeezed = Math.min(Math.max(0, touch - apart), 0.22) * 0.7
      const push = resting ? Math.max(squeezed, Math.min(min - apart, ELBOW_ROOM.step)) : squeezed
      const shareA = (push * wa) / (wa + wb)
      const shareB = push - shareA
      a.x -= (dx / d) * shareA
      a.y -= (dy / d) * shareA
      b.x += (dx / d) * shareB
      b.y += (dy / d) * shareB
    })
  }
  for (const u of world.units) if (!u.dead && !isApart(u)) settle(world, u)
}

const settle = (world: World, u: Unit): void => {
  const { nav } = world
  const limit = nav.size - 1.2
  u.x = Math.max(1.2, Math.min(limit, u.x))
  u.y = Math.max(1.2, Math.min(limit, u.y))
  if (u.def.air) return
  if (nav.isBlocked(u.x, u.y)) {
    if (nav.isBlocked(u.px, u.py)) {
      const free = nav.nearestFree(u.x, u.y)
      if (!free) return
      const d = Math.hypot(free.x - u.px, free.y - u.py) || 1
      const step = Math.min(d, 0.3)
      u.x = u.px + ((free.x - u.px) / d) * step
      u.y = u.py + ((free.y - u.py) / d) * step
      return
    }
    if (!nav.isBlocked(u.x, u.py)) u.y = u.py
    else if (!nav.isBlocked(u.px, u.y)) u.x = u.px
    else {
      u.x = u.px
      u.y = u.py
    }
  }
  const r = Math.min(u.def.radius, 0.45) * 0.75
  if (nav.isBlocked(u.x + r, u.y)) u.x = Math.floor(u.x + r) - r - 0.001
  else if (nav.isBlocked(u.x - r, u.y)) u.x = Math.floor(u.x - r) + 1 + r
  if (nav.isBlocked(u.x, u.y + r)) u.y = Math.floor(u.y + r) - r - 0.001
  else if (nav.isBlocked(u.x, u.y - r)) u.y = Math.floor(u.y - r) + 1 + r
}
