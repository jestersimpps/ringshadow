import { latch, LATCHED } from '@sim/climb'
import { acquire, areFriends, blast, canHit, fire, gap, inflict, isAir } from '@sim/combat'
import { areGunsOff, corrode, isSmall, shove, slowDown, subdue } from '@sim/control'
import { addZone, hookFlyer, letGoOf, seize, spill } from '@sim/powers'
import type { Blow, Combatant, PlayerId, Projectile, Unit } from '@sim/types'
import { DT, type World } from '@sim/world'

const PING = { every: 8, radius: 8, seconds: 3 }
const TRAIL = { every: 0.5, radius: 1.2, seconds: 2.4 }
const LEAP = { reach: 4.2, seconds: 0.3 }
const SPRING = { buried: 3.2, open: 1.7 }
const LEECH = { drinks: 0.35, slowsSmall: 0.55, slowsBig: 0.8 }
const SEIZE_SECONDS = 4
const PINNED_SECONDS = 1.5
const WINCH_SECONDS = 3
const FALL_DAMAGE = 20
const QUILLED_SECONDS = 6
const SILENCE_SECONDS = 0.9
const SLAG = { radius: 1.3, seconds: 6 }
const BROOD = { size: 3, seconds: 14 }
const BURST = { radius: 1.9, share: 0.6, layers: 2 }
const TANK = { near: 2.5, radius: 1.8, damage: 25 }
const WRECK = { radius: 1.6, damage: 30, pools: 3 }
const WELD = { reach: 6, quiet: 8 }

type Hit = Pick<Projectile, 'owner' | 'sourceId' | 'from' | 'ambush' | 'sx' | 'sy'> & { kind: Projectile['kind'] | null }

const BILE: ReadonlySet<Hit['kind']> = new Set(['spit', 'lob'])

export const leaveMark = (world: World, t: Unit, s: Hit): void => {
  const has = world.player(s.owner).upgrades
  const source = world.combatant(s.sourceId)
  const u = source?.kind === 'unit' ? source : null
  if (BILE.has(s.kind)) corrode(world, t, 1, has.has('sourBile'))
  switch (s.from) {
    case 'quillback':
      if (has.has('barbedQuills')) t.status.quilledUntil = world.time + QUILLED_SECONDS
      return
    case 'longbow':
      if (s.ambush) subdue(world, t, 'held', PINNED_SECONDS)
      return
    case 'skyhook':
      if (isAir(t)) return hookFlyer(world, t, WINCH_SECONDS, 0, s.owner, s.sourceId)
      if (!isSmall(t)) slowDown(world, t, 0.7, 2)
      return
    case 'lodestar':
      if (isAir(t)) return hookFlyer(world, t, WINCH_SECONDS, FALL_DAMAGE, s.owner, s.sourceId)
      return slowDown(world, t, 0.55, 1.6)
    case 'jammer':
      if (t.def.machine) t.status.gunsUntil = Math.max(t.status.gunsUntil, world.time + SILENCE_SECONDS)
      return
    case 'tangle': return slowDown(world, t, 0.6, 1.2)
    case 'grasp': return u ? bite(world, u, t) : undefined
    case 'warden':
      shove(world, t, Math.atan2(t.y - s.sy, t.x - s.sx), 1)
  }
}

const bite = (world: World, u: Unit, t: Unit): void => {
  if (u.rides === t.id) {
    u.hp = Math.min(u.maxHp, u.hp + (u.def.weapon?.damage ?? 0) * LEECH.drinks)
    return
  }
  if (latch(world, u, t) && isSmall(t)) seize(world, u, t, SEIZE_SECONDS)
}

export const dragHost = (world: World, u: Unit, host: Unit): void => {
  if (u.seat === LATCHED) slowDown(world, host, isSmall(host) ? LEECH.slowsSmall : LEECH.slowsBig, DT * 3)
}

const leapReach = (u: Unit): number => {
  if (u.def.id === 'glaive') return u.hidden ? LEAP.reach : 0
  if (u.def.id === 'grasp') return u.hidden ? SPRING.buried : SPRING.open
  return 0
}

export const brood = (world: World, u: Unit, target: Combatant): void => {
  if (u.status.deafUntil > world.time) return
  for (let i = 0; i < BROOD.size; i++) {
    const angle = u.facing + Math.PI + (i - (BROOD.size - 1) / 2) * 0.7
    const at = world.nav.nearestFree(u.x + Math.cos(angle) * 1.1, u.y + Math.sin(angle) * 1.1) ?? u
    const l = world.spawnUnit('larva', u.owner, at.x, at.y, u.facing, true)
    l.status.fadesAt = world.time + BROOD.seconds
    l.orders.push({ kind: 'attackMove', x: target.x, y: target.y, goalX: target.x, goalY: target.y, targetId: 0, building: null, ability: null })
  }
  u.attackSeq++
  world.events.push({ kind: 'litter', owner: u.owner, x: u.x, y: u.y })
}

export const burst = (world: World, u: Unit, share: number): void => {
  if (u.status.split || !u.def.weapon) return
  u.status.split = true
  u.attackSeq++
  world.events.push({ kind: 'burst', id: u.id, owner: u.owner, x: u.x, y: u.y, radius: BURST.radius, fire: false })
  const lasting = world.player(u.owner).upgrades.has('sourBile')
  blast(world, { x: u.x, y: u.y, radius: BURST.radius, damage: u.def.weapon.damage * share, bonus: u.def.weapon.bonus, owner: u.owner, sourceId: u.id, cause: 'burst', friendly: false }, (t) => corrode(world, t, BURST.layers, lasting))
  if (!u.dead) inflict(world, u, u.hp + 1, u.owner, 0, { cause: 'burst', fromX: u.x, fromY: u.y })
}

export const lastWords = (world: World, u: Unit, blow: Blow): void => {
  letGoOf(world, u)
  if (u.def.id === 'hunger') spill(world, u)
  if (u.def.id === 'blister') burst(world, u, BURST.share)
  if (u.def.id === 'torchbearer' && Math.hypot(blow.fromX - u.x, blow.fromY - u.y) < TANK.near && blow.cause !== 'burst') {
    world.events.push({ kind: 'burst', id: u.id, owner: u.owner, x: u.x, y: u.y, radius: TANK.radius, fire: true })
    blast(world, { x: u.x, y: u.y, radius: TANK.radius, damage: TANK.damage, bonus: {}, owner: u.owner, sourceId: u.id, cause: 'burn', friendly: true }, (t) => (t.burnUntil = Math.max(t.burnUntil, world.time + 2)))
  }
  if (u.def.id === 'slagbarge') {
    blast(world, { x: u.x, y: u.y, radius: WRECK.radius, damage: WRECK.damage, bonus: {}, owner: u.owner, sourceId: u.id, cause: 'burn', friendly: false })
    for (let i = 0; i < WRECK.pools; i++) spillSlag(world, u.owner, u.x + Math.cos(i * 2.1) * 0.9, u.y + Math.sin(i * 2.1) * 0.9)
  }
}

export const spillSlag = (world: World, owner: PlayerId, x: number, y: number): void => addZone(world, 'slag', owner, x, y, SLAG.radius, SLAG.seconds)

const ping = (world: World, u: Unit): void => {
  if (world.time < u.status.pulseAt) return
  u.status.pulseAt = world.time + PING.every
  world.events.push({ kind: 'ping', owner: u.owner, x: u.x, y: u.y, radius: PING.radius })
  world.spatial.query(u.x, u.y, PING.radius, (t) => {
    if (!areFriends(t, u) && Math.hypot(t.x - u.x, t.y - u.y) < PING.radius) t.exposedUntil = Math.max(t.exposedUntil, world.time + PING.seconds)
  })
}

const layTrail = (world: World, u: Unit): void => {
  if (u.moved < 0.05 || world.time < u.status.pulseAt) return
  u.status.pulseAt = world.time + TRAIL.every
  addZone(world, 'dust', u.owner, u.x - Math.cos(u.facing) * 0.7, u.y - Math.sin(u.facing) * 0.7, TRAIL.radius, TRAIL.seconds)
}

const driveBy = (world: World, u: Unit): void => {
  const { weapon } = u.def
  if (!weapon || u.cooldown > 0 || areGunsOff(world, u)) return
  const kept = world.combatant(u.target)
  const inReach = kept && kept.owner !== u.owner && canHit(weapon, kept) && world.canSee(u.owner, kept) && gap(u, kept) <= weapon.range
  const target = inReach ? kept : acquire(world, u, weapon, weapon.range)
  if (!target) return
  fire(world, u, target, weapon)
  u.cooldown = weapon.cooldown
}

const splitApart = (world: World, u: Unit): void => {
  if (u.status.split || u.hp > u.maxHp / 2) return
  u.status.split = true
  const angle = u.facing + Math.PI / 2
  const at = world.nav.nearestFree(u.x + Math.cos(angle) * 0.8, u.y + Math.sin(angle) * 0.8) ?? u
  const half = world.spawnUnit('tangle', u.owner, at.x, at.y, u.facing, true)
  half.status.split = true
  for (const t of [u, half]) t.maxHp = u.def.hp / 2
  half.hp = u.hp
  half.target = u.target
  half.orders = u.orders.map((o) => ({ ...o }))
}

const hideInDust = (world: World, u: Unit): void => {
  const veiled = !u.def.air && u.def.id !== 'dustrunner' && u.action !== 'attack' && u.windup <= 0 && u.exposedUntil < world.time && !world.isDetected(u) &&
    world.zones.some((z) => z.kind === 'dust' && z.owner === u.owner && Math.hypot(z.x - u.x, z.y - u.y) < z.radius)
  if (veiled !== u.status.veiled) u.hidden = veiled
  u.status.veiled = veiled
}

const isWorthWelding = (u: Unit, t: Combatant): boolean =>
  t.owner === u.owner && !t.dead && t.hp < t.maxHp && (t.kind === 'building' ? t.progress >= 1 : t.def.machine && t !== u)

export const weld = (world: World, u: Unit): boolean => {
  if (u.def.id !== 'sapper' || (world.tick + u.id) % 10 !== 0) return false
  let quiet = true
  let job: Combatant | null = null
  world.spatial.query(u.x, u.y, WELD.quiet, (t) => {
    if (!areFriends(t, u) && world.canSee(u.owner, t)) quiet = false
    else if (!job && isWorthWelding(u, t) && gap(u, t) < WELD.reach) job = t
  })
  const found: Combatant | null = job ?? world.buildings.find((b) => isWorthWelding(u, b) && gap(u, b) < WELD.reach) ?? null
  if (!quiet || !found) return false
  u.orders.push({ kind: 'repair', x: found.x, y: found.y, goalX: found.x, goalY: found.y, targetId: found.id, building: null, ability: null })
  return true
}

export const waitsForLeap = (u: Unit, t: Combatant): boolean => u.hidden && leapReach(u) > 0 && gap(u, t) > leapReach(u)

export const startLeap = (world: World, u: Unit, t: Combatant): boolean => {
  if (gap(u, t) > leapReach(u) || u.rootUntil > world.time || !world.nav.lineClear(u.x, u.y, t.x, t.y, 0.3, false)) return false
  u.status.leapUntil = world.time + LEAP.seconds
  u.status.focusId = t.id
  return true
}

export const stepLeap = (world: World, u: Unit): boolean => {
  const s = u.status
  if (!s.leapUntil) return false
  const t = world.combatant(s.focusId)
  const { weapon } = u.def
  const left = s.leapUntil - world.time
  if (t && weapon && left > 0 && gap(u, t) > 0.2) {
    const step = Math.min(1, DT / left) * gap(u, t)
    const angle = Math.atan2(t.y - u.y, t.x - u.x)
    u.facing = angle
    u.x += Math.cos(angle) * step
    u.y += Math.sin(angle) * step
    u.action = 'attack'
    return true
  }
  s.leapUntil = 0
  if (t && weapon && gap(u, t) < 1.5) fire(world, u, t, weapon)
  u.cooldown = weapon?.cooldown ?? 0
  u.hidden = false
  u.stillFor = 0
  return true
}

export const stepHabits = (world: World, u: Unit): void => {
  if (u.def.id === 'wirehound') ping(world, u)
  if (u.def.id === 'dustrunner') {
    layTrail(world, u)
    driveBy(world, u)
  }
  if (u.def.id === 'tangle') splitApart(world, u)
  if (u.def.faction === 'lamplighter') hideInDust(world, u)
}
