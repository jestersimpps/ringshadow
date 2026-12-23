import { armsMultiplier, boxDistance, gap, inflict, isAir } from '@sim/combat'
import { bringDown, isOff, isSmall, shove, subdue } from '@sim/control'
import { ABILITIES } from '@sim/factions'
import { DOME_HEALTH } from '@sim/shelter'
import type { AbilityId, Omen, Unit, Vec2 } from '@sim/types'
import { DT, type World } from '@sim/world'

const SLUG = { reach: 14, half: 0.7, damage: 60, structure: 90 }
const SWALLOWS = 4
const UNDERTOW_DAMAGE = 25
const CARRY_LIMIT = 0.25
const DELIVERED_STUN = 0.5
const FOLD_SECONDS = 0.8
const CHARGE = { reach: 0.15, aside: 8, ram: 24 }
const DEAF_SECONDS = 6
const DOOR_ROSTER = 12
const DOOR_REACH = 1.15
const DOOR_GAIN = 3
const GRAB_REACH = 1.2

const BOUND_TO_CASTER: ReadonlySet<AbilityId> = new Set(['skippingSlug', 'undertow', 'carryOff', 'openDoor'])

export const castReach = (id: AbilityId): number => {
  if (id === 'fullBeam' || id === 'skippingSlug') return Infinity
  return id === 'carryOff' ? GRAB_REACH : ABILITIES[id].range
}

const foesNear = (world: World, owner: number, x: number, y: number, radius: number, visit: (t: Unit) => void): void =>
  world.spatial.query(x, y, radius + 1.4, (t) => {
    if (!t.dead && t.owner !== owner && Math.hypot(t.x - x, t.y - y) < radius + t.def.radius) visit(t)
  })

const nearestFoe = (world: World, owner: number, x: number, y: number, radius: number, fits: (t: Unit) => boolean): Unit | null => {
  let best: Unit | null = null
  let least = Infinity
  foesNear(world, owner, x, y, radius, (t) => {
    const d = Math.hypot(t.x - x, t.y - y)
    if (d >= least || !fits(t) || !world.canSee(owner, t)) return
    least = d
    best = t
  })
  return best
}

const canBeCarried = (t: Unit): boolean => isSmall(t) && !isAir(t) && !t.rides && !t.status.grippedBy

export const victimAt = (world: World, owner: number, x: number, y: number): Unit | null => nearestFoe(world, owner, x, y, ABILITIES.carryOff.radius, canBeCarried)

export const canCastAt = (world: World, u: Unit, id: AbilityId, x: number, y: number): boolean => {
  if (id === 'openDoor') return world.player(u.owner).visible[world.tile(x, y)] !== 0
  if (id === 'namePrey') return nearestFoe(world, u.owner, x, y, ABILITIES.namePrey.radius, () => true) !== null
  if (id === 'carryOff') return victimAt(world, u.owner, x, y) !== null
  return true
}

const takeStance = (world: World, u: Unit, stance: Unit['status']['stance'], seconds: number): void => {
  Object.assign(u.status, { stance, stanceFrom: world.time, stanceUntil: world.time + seconds })
  u.windup = 0
  u.hidden = false
}

export const announce = (world: World, u: Unit, id: AbilityId, x: number, y: number): void => {
  const { warning, radius } = ABILITIES[id]
  const omen: Omen = { id: world.tick * 100 + world.omens.length, ability: id, owner: u.owner, sourceId: u.id, fromX: u.x, fromY: u.y, x, y, radius, born: world.time, lands: world.time + warning }
  if (id === 'skippingSlug') {
    const angle = Math.atan2(y - u.y, x - u.x)
    Object.assign(omen, { x: u.x + Math.cos(angle) * SLUG.reach, y: u.y + Math.sin(angle) * SLUG.reach })
    u.facing = angle
    takeStance(world, u, 'aiming', warning)
  }
  if (id === 'undertow') {
    const free = world.nav.nearestFree(x, y) ?? { x: u.x, y: u.y }
    Object.assign(omen, free)
    takeStance(world, u, 'under', warning)
  }
  world.omens.push(omen)
}

const land = (world: World, o: Omen): void => {
  const u = world.combatant(o.sourceId)
  const caster = u?.kind === 'unit' ? u : null
  world.events.push({ kind: 'lands', ability: o.ability, owner: o.owner, sourceId: o.sourceId, fromX: o.fromX, fromY: o.fromY, x: o.x, y: o.y, radius: o.radius })
  switch (o.ability) {
    case 'flare':
    case 'shroud':
      return addZone(world, o.ability, o.owner, o.x, o.y, o.radius, ABILITIES[o.ability].duration)
    case 'snare': return landSnare(world, o)
    case 'blackout': return landBlackout(world, o)
    case 'namePrey': return landName(world, o)
    case 'skippingSlug': return caster ? skipSlug(world, o, caster) : undefined
    case 'undertow': return caster ? surface(world, o, caster) : undefined
    case 'carryOff': return caster ? grab(world, o, caster) : undefined
    case 'openDoor': return caster ? openDoor(world, o, caster) : undefined
  }
}

export const addZone = (world: World, kind: World['zones'][number]['kind'], owner: number, x: number, y: number, radius: number, seconds: number): void => {
  world.zones.push({ id: world.tick * 100 + world.zones.length, kind, owner, x, y, radius, born: world.time, until: world.time + seconds })
}

export const stepOmens = (world: World): void => {
  if (!world.omens.length) return
  const due: Omen[] = []
  world.omens = world.omens.filter((o) => {
    const source = world.combatant(o.sourceId)
    if (BOUND_TO_CASTER.has(o.ability) && (source?.kind !== 'unit' || isOff(world, source))) return false
    if (world.time < o.lands) return true
    due.push(o)
    return false
  })
  for (const o of due) land(world, o)
}

const landSnare = (world: World, o: Omen): void => {
  const { duration } = ABILITIES.snare
  addZone(world, 'snare', o.owner, o.x, o.y, o.radius, duration)
  foesNear(world, o.owner, o.x, o.y, o.radius, (t) => {
    if (isAir(t)) return
    const d = Math.hypot(o.x - t.x, o.y - t.y)
    if (d > 0.6) shove(world, t, Math.atan2(o.y - t.y, o.x - t.x), d - 0.5)
    subdue(world, t, 'held', duration)
  })
}

const landBlackout = (world: World, o: Omen): void => {
  const { duration } = ABILITIES.blackout
  foesNear(world, o.owner, o.x, o.y, o.radius, (t) => {
    if (t.def.machine) subdue(world, t, 'off', duration)
    if (t.status.stance === 'dome') t.status.shell = 0
    if (t.def.faction === 'gloam') t.status.deafUntil = world.time + DEAF_SECONDS
  })
  for (const b of world.buildings) if (!b.dead && b.owner !== o.owner && boxDistance(o.x, o.y, b) < o.radius) b.offUntil = world.time + duration
  const cut = world.zones.filter((z) => z.kind === 'snare' && z.owner !== o.owner && Math.hypot(z.x - o.x, z.y - o.y) < z.radius + o.radius)
  if (!cut.length) return
  world.zones = world.zones.filter((z) => !cut.includes(z))
  for (const u of world.units) if (u.owner === o.owner && !u.status.grippedBy && cut.some((z) => Math.hypot(z.x - u.x, z.y - u.y) < z.radius + u.def.radius)) u.rootUntil = world.time
}

const landName = (world: World, o: Omen): void => {
  const prey = nearestFoe(world, o.owner, o.x, o.y, o.radius, () => true)
  if (!prey) return
  for (const t of world.units) if (t.status.namedBy === o.owner) t.status.namedUntil = 0
  prey.status.namedBy = o.owner
  prey.status.namedUntil = world.time + ABILITIES.namePrey.duration
}

const skipSlug = (world: World, o: Omen, u: Unit): void => {
  const angle = Math.atan2(o.y - u.y, o.x - u.x)
  const [c, s] = [Math.cos(angle), Math.sin(angle)]
  const inLine = (x: number, y: number, slack: number): boolean => {
    const ahead = (x - u.x) * c + (y - u.y) * s
    return ahead > 0 && ahead < SLUG.reach + slack && Math.abs((y - u.y) * c - (x - u.x) * s) < SLUG.half + slack
  }
  const arms = armsMultiplier(world.player(u.owner))
  const blow = { cause: 'shell' as const, fromX: u.x, fromY: u.y }
  for (const t of [...world.units]) if (!t.dead && t.owner !== u.owner && !isAir(t) && inLine(t.x, t.y, t.def.radius)) inflict(world, t, SLUG.damage * arms - t.def.armor, u.owner, u.id, blow)
  for (const b of [...world.buildings]) if (!b.dead && b.owner !== u.owner && inLine(b.x, b.y, b.def.size / 2)) inflict(world, b, SLUG.structure * arms, u.owner, u.id, blow)
}

const surface = (world: World, o: Omen, u: Unit): void => {
  Object.assign(u, { x: o.x, y: o.y, px: o.x, py: o.y, guardX: o.x, guardY: o.y })
  u.status.stance = 'none'
  const near: Unit[] = []
  foesNear(world, o.owner, o.x, o.y, o.radius, (t) => near.push(t))
  near.sort((a, b) => Math.hypot(a.x - o.x, a.y - o.y) - Math.hypot(b.x - o.x, b.y - o.y))
  for (const t of near) {
    if (isAir(t)) continue
    if (isSmall(t) && !t.status.faint && u.status.meal.length < SWALLOWS) swallow(world, u, t)
    else inflict(world, t, UNDERTOW_DAMAGE, u.owner, u.id, { cause: 'bite', fromX: o.x, fromY: o.y })
  }
  u.status.mealUntil = world.time + ABILITIES.undertow.duration
}

const swallow = (world: World, u: Unit, t: Unit): void => {
  letGoOf(world, t)
  u.status.meal.push({ id: t.def.id, owner: t.owner })
  t.dead = true
  world.player(t.owner).stats.unitsLost++
  world.player(u.owner).stats.unitsKilled++
  world.events.push({ kind: 'swallowed', sourceId: u.id, facing: t.facing, slot: u.status.meal.length - 1, id: t.id, defId: t.def.id, owner: t.owner, x: t.x, y: t.y })
}

export const spill = (world: World, u: Unit): void => {
  u.status.meal.forEach((m, i) => {
    const angle = (i / Math.max(1, u.status.meal.length)) * Math.PI * 2
    const at = world.nav.nearestFree(u.x + Math.cos(angle) * 1.2, u.y + Math.sin(angle) * 1.2) ?? u
    const back = world.spawnUnit(m.id, m.owner, at.x, at.y, angle)
    back.hp = back.maxHp / 2
    world.player(m.owner).stats.unitsLost--
    world.player(u.owner).stats.unitsKilled--
    world.events.push({ kind: 'spawned', freedFrom: { x: u.x, y: u.y }, id: back.id, owner: m.owner, x: at.x, y: at.y })
  })
  u.status.meal = []
}

const grab = (world: World, o: Omen, u: Unit): void => {
  const t = nearestFoe(world, o.owner, u.x, u.y, GRAB_REACH + o.radius, canBeCarried)
  if (!t) return
  const seconds = subdue(world, t, 'off', ABILITIES.carryOff.duration)
  if (!seconds) return
  Object.assign(u.status, { grip: t.id, gripUntil: world.time + seconds, gripHp: u.hp - u.maxHp * CARRY_LIMIT })
  Object.assign(t.status, { grippedBy: u.id, lifted: true })
  t.windup = 0
}

const drop = (world: World, u: Unit, t: Unit): void => {
  u.status.grip = 0
  const at = world.nav.nearestFree(u.x, u.y) ?? { x: u.x, y: u.y }
  Object.assign(t, { x: at.x, y: at.y, px: at.x, py: at.y, guardX: at.x, guardY: at.y })
  Object.assign(t.status, { grippedBy: 0, lifted: false, offUntil: world.time + DELIVERED_STUN })
}

export const letGoOf = (world: World, u: Unit): void => {
  const held = world.combatant(u.status.grip)
  if (held?.kind === 'unit' && held.status.grippedBy === u.id) {
    if (held.status.lifted) drop(world, u, held)
    else {
      held.status.grippedBy = 0
      held.rootUntil = world.time
    }
  }
  const holder = world.combatant(u.status.grippedBy)
  if (holder?.kind === 'unit') holder.status.grip = 0
  u.status.grip = 0
}

export const seize = (world: World, u: Unit, t: Unit, seconds: number): void => {
  if (u.status.grip || t.status.grippedBy || isAir(t) || t.def.speed === 0) return
  const granted = subdue(world, t, 'held', seconds)
  if (!granted) return
  Object.assign(u.status, { grip: t.id, gripUntil: world.time + granted })
  t.status.grippedBy = u.id
}

const stepGrip = (world: World, u: Unit): void => {
  const s = u.status
  if (!s.grip) return
  const t = world.combatant(s.grip)
  if (t?.kind !== 'unit') {
    s.grip = 0
    return
  }
  if (world.time >= s.gripUntil || (t.status.lifted && u.hp < s.gripHp) || (!t.status.lifted && gap(u, t) > 1.6)) letGoOf(world, u)
}

export const carryCaptives = (world: World): void => {
  for (const t of world.units) {
    if (t.dead || !t.status.lifted) continue
    const holder = world.combatant(t.status.grippedBy)
    if (holder) Object.assign(t, { x: holder.x, y: holder.y, facing: holder.facing })
    else Object.assign(t.status, { lifted: false, grippedBy: 0 })
  }
}

const openDoor = (world: World, o: Omen, u: Unit): void => {
  const front = world.nav.nearestFree(u.x + Math.cos(u.facing) * 2, u.y + Math.sin(u.facing) * 2)
  const far = world.nav.nearestFree(o.x, o.y)
  if (!front || !far) return
  const [near, away] = [front, far].map((at) => world.spawnUnit('door', o.owner, at.x, at.y, u.facing, true)) as [Unit, Unit]
  near.status.link = away.id
  away.status.link = near.id
  for (const d of [near, away]) d.status.fadesAt = world.time + ABILITIES.openDoor.duration
}

const wantsThrough = (u: Unit, from: Vec2, to: Vec2): boolean => {
  const o = u.orders[0]
  if (!o || (o.kind !== 'move' && o.kind !== 'attackMove' && o.kind !== 'follow')) return false
  return Math.hypot(o.goalX - to.x, o.goalY - to.y) + DOOR_GAIN < Math.hypot(o.goalX - from.x, o.goalY - from.y)
}

const stepDoor = (world: World, door: Unit): void => {
  const twin = world.combatant(door.status.link)
  if (twin?.kind !== 'unit') return inflict(world, door, door.hp, door.owner, 0)
  if (isOff(world, door) || isOff(world, twin)) return
  world.spatial.query(door.x, door.y, 2, (t) => {
    const spent = door.status.passed + twin.status.passed
    if (t.dead || t.owner !== door.owner || t.def.air || t.def.speed === 0 || spent + t.def.roster > DOOR_ROSTER) return
    if (Math.hypot(t.x - door.x, t.y - door.y) > DOOR_REACH + t.def.radius || !wantsThrough(t, door, twin)) return
    const [fromX, fromY] = [t.x, t.y]
    const angle = Math.atan2((t.orders[0]?.goalY ?? twin.y) - twin.y, (t.orders[0]?.goalX ?? twin.x) - twin.x)
    const at = world.nav.nearestFree(twin.x + Math.cos(angle) * 1.3, twin.y + Math.sin(angle) * 1.3) ?? twin
    Object.assign(t, { x: at.x, y: at.y, px: at.x, py: at.y, guardX: at.x, guardY: at.y, wayAt: -99, stuck: 0 })
    door.status.passed += t.def.roster
    world.events.push({ kind: 'passed', id: t.id, owner: t.owner, fromX, fromY, x: at.x, y: at.y })
  })
}

export const strikePose = (world: World, u: Unit, id: AbilityId): void => {
  const { duration } = ABILITIES[id]
  if (id === 'charge') {
    u.boostUntil = world.time + duration
    u.braceUntil = world.time + duration
    u.status.rammed = false
  }
  if (id === 'openWide' || id === 'nest') {
    if (u.status.stance === 'none') takeStance(world, u, id === 'nest' ? 'nest' : 'open', Infinity)
    else standUp(world, u)
    u.orders.length = 0
  }
  if (id === 'dome') {
    takeStance(world, u, 'dome', duration)
    u.status.shell = DOME_HEALTH
  }
  if (id === 'divide') divide(world, u, duration)
}

const divide = (world: World, u: Unit, seconds: number): void => {
  for (const side of [-1, 1]) {
    const angle = u.facing + (side * Math.PI) / 2
    const at = world.nav.nearestFree(u.x + Math.cos(angle) * 0.9, u.y + Math.sin(angle) * 0.9) ?? u
    const copy = world.spawnUnit(u.def.id, u.owner, at.x, at.y, u.facing, true)
    Object.assign(copy.status, { faint: true, fadesAt: world.time + seconds })
    copy.hp = u.hp
    copy.target = u.target
    copy.orders = u.orders.filter((o) => o.kind !== 'cast').map((o) => ({ ...o }))
    copy.abilityReady = Infinity
  }
}

const standUp = (world: World, u: Unit): void => {
  u.status.stance = 'none'
  u.rootUntil = Math.max(u.rootUntil, world.time + FOLD_SECONDS)
}

const stepCharge = (world: World, u: Unit): void => {
  if (u.def.ability !== 'charge' || u.braceUntil <= world.time) return
  foesNear(world, u.owner, u.x, u.y, u.def.radius + (u.def.weapon?.range ?? 0) + CHARGE.reach, (t) => {
    if (isAir(t)) return
    const angle = Math.atan2(t.y - u.y, t.x - u.x)
    const blow = { cause: 'bite' as const, fromX: u.x, fromY: u.y }
    if (isSmall(t)) {
      if (shove(world, t, angle, 1)) inflict(world, t, CHARGE.aside, u.owner, u.id, blow)
      return
    }
    if (u.status.rammed) return
    u.status.rammed = true
    u.boostUntil = world.time
    inflict(world, t, CHARGE.ram * (t.rootUntil > world.time ? 3 : 2) - t.def.armor, u.owner, u.id, blow)
  })
}

export const stepPowers = (world: World, u: Unit): void => {
  if (u.def.id === 'door') stepDoor(world, u)
  stepGrip(world, u)
  stepCharge(world, u)
  if (u.status.meal.length && world.time >= u.status.mealUntil) u.status.meal = []
}

const breakDome = (world: World, u: Unit): void => {
  if (u.status.shell <= 0) world.events.push({ kind: 'domeBroken', owner: u.owner, x: u.x, y: u.y })
  u.status.stance = 'none'
}

export const stepStance = (world: World, u: Unit): boolean => {
  const s = u.status
  if (s.stance === 'none') return false
  const over = world.time >= s.stanceUntil
  if (s.stance === 'under') {
    const o = world.omens.find((w) => w.sourceId === u.id)
    if (!o) s.stance = 'none'
    else {
      const left = Math.max(DT, o.lands - world.time)
      u.facing = Math.atan2(o.y - u.y, o.x - u.x)
      u.x += ((o.x - u.x) * DT) / left
      u.y += ((o.y - u.y) * DT) / left
    }
    return true
  }
  if (s.stance === 'aiming') {
    u.action = 'attack'
    if (over) s.stance = 'none'
    return true
  }
  if (s.stance === 'dome') {
    u.action = 'attack'
    if (over || s.shell <= 0) breakDome(world, u)
    return true
  }
  if (u.orders[0] && u.orders[0].kind !== 'hold') {
    standUp(world, u)
    return true
  }
  if (s.stance === 'nest') {
    u.rootUntil = Math.max(u.rootUntil, world.time + DT * 2)
    return false
  }
  u.action = 'idle'
  return true
}

export const isSheltering = (world: World, u: Unit): boolean =>
  (u.status.stance === 'open' && world.time >= u.status.stanceFrom + ABILITIES.openWide.warning) || (u.status.stance === 'dome' && world.time >= u.status.stanceFrom + ABILITIES.dome.warning)

export const hookFlyer = (world: World, t: Unit, seconds: number, fall: number, owner: number, sourceId: number): void => {
  if (bringDown(world, t, seconds) && fall) inflict(world, t, fall, owner, sourceId, { cause: 'pull', fromX: t.x, fromY: t.y })
}
