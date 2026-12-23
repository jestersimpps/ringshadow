import { isRidingOn } from '@sim/climb'
import { corrosionOf } from '@sim/control'
import { UNITS } from '@sim/factions'
import { brood, burst, lastWords, leaveMark, spillSlag } from '@sim/habits'
import { absorb, coverFor } from '@sim/shelter'
import type { ArmorClass, Blow, Combatant, Player, PlayerId, Projectile, Unit, UpgradeId, WeaponDef } from '@sim/types'
import type { World } from '@sim/world'

const UPHILL = 0.8
const AMBUSH = 1.6
const DEEP_AMBUSH = 2
const BURN_SECONDS = 4
const BOUNTY_SHARE = 0.12
const CLUB = { reach: 0.4, windup: 0.2, force: 1.7 }
const PIERCE_EVERY = 4
const PIERCE_REACH = 2.2
const PIERCE_WIDTH = 0.45
const RAIL_REACH = 4
const NEEDLE_REACH = 3
const SECOND_MISSILE = 0.6
const HEAVIER_EACH = 0.25
const HEAVIEST = 6
const FAINT = 0.25
const NAMED = 1.2
const NAMED_BOUNTY = 0.12
const BENT = { from: 4, share: 0.7 }

const countUpgrades = (p: Player, stem: string): number =>
  (p.upgrades.has(`${stem}1` as UpgradeId) ? 1 : 0) + (p.upgrades.has(`${stem}2` as UpgradeId) ? 1 : 0)

const PREFIX = { lamplighter: 'lamp', gloam: 'gloam', keth: 'keth' } as const

export const armsMultiplier = (p: Player): number => 1 + 0.12 * countUpgrades(p, `${PREFIX[p.faction]}Arms`)
export const plateBonus = (p: Player): number => countUpgrades(p, `${PREFIX[p.faction]}Plate`)

export const reach = (e: Combatant): number => (e.kind === 'unit' ? e.def.radius : e.def.size / 2)

export const gap = (a: Combatant, b: Combatant): number => {
  if (b.kind === 'building') return boxDistance(a.x, a.y, b) - reach(a)
  if (a.kind === 'building') return boxDistance(b.x, b.y, a) - reach(b)
  return Math.hypot(a.x - b.x, a.y - b.y) - reach(a) - reach(b)
}

export const boxDistance = (x: number, y: number, b: { x: number; y: number; def: { size: number } }): number => {
  const h = b.def.size / 2
  return Math.hypot(Math.max(0, Math.abs(x - b.x) - h), Math.max(0, Math.abs(y - b.y) - h))
}

export const isAir = (e: Combatant): boolean => e.kind === 'unit' && e.def.air && !e.status.grounded

export const areFriends = (a: Combatant, b: Combatant): boolean => a.owner === b.owner

const clubsWith = (weapon: WeaponDef): WeaponDef => ({ ...weapon, projectile: null, damage: weapon.damage * CLUB.force, windup: CLUB.windup, cooldown: weapon.cooldown + weapon.windup - CLUB.windup })

const canClub = (e: Unit, target: Combatant): boolean => e.def.id === 'linesman' && target.kind === 'unit' && !isAir(target) && gap(e, target) < CLUB.reach

export const weaponFor = (e: Unit, target: Combatant): WeaponDef | null => {
  if (e.def.skyWeapon && isAir(target)) return e.def.skyWeapon
  return e.def.weapon && canClub(e, target) ? clubsWith(e.def.weapon) : e.def.weapon
}

export const canHit = (weapon: WeaponDef, target: Combatant): boolean => (isAir(target) ? weapon.hitsAir : weapon.hitsGround)

export const armorClassOf = (e: Combatant): ArmorClass => (e.kind === 'building' ? 'structure' : e.def.armorClass)

const priority = (target: Combatant): number => {
  if (target.kind === 'building') return target.def.weapon ? 3 : 14
  if (!target.def.weapon) return 2.5
  return target.def.role === 'worker' ? 3.5 : 0
}

export const acquire = (world: World, e: Combatant, weapon: WeaponDef, radius: number): Combatant | null => {
  let best: Combatant | null = null
  let bestScore = Infinity
  world.spatial.query(e.x, e.y, radius + 2, (t) => {
    if (t.owner === e.owner || !canHit(weapon, t) || isRidingOn(t, e.id)) return
    const d = gap(e, t)
    if (d > radius || (weapon.minRange && d < weapon.minRange * 0.6) || !world.canSee(e.owner, t)) return
    const score = d + priority(t) + (t.hp / t.maxHp) * 0.8
    if (score < bestScore) {
      bestScore = score
      best = t
    }
  })
  if (best && bestScore < 10) return best
  for (const b of world.buildings) {
    if (b.dead || b.owner === e.owner) continue
    const d = gap(e, b)
    if (d > radius || !world.canSee(e.owner, b)) continue
    const score = d + priority(b)
    if (score < bestScore) {
      bestScore = score
      best = b
    }
  }
  return best
}

const muzzleHeight = (world: World, e: Combatant): number => world.heightAt(e.x, e.y) + (isAir(e) ? 2 : 0) + e.def.height * 0.35

const grownHeavier = (u: Unit, target: Combatant): number => {
  if (u.def.id !== 'eclipse') return 1
  u.status.focus = u.status.focusId === target.id ? Math.min(HEAVIEST, u.status.focus + 1) : 0
  u.status.focusId = target.id
  return 1 + u.status.focus * HEAVIER_EACH
}

export const fire = (world: World, source: Combatant, target: Combatant, weapon: WeaponDef): void => {
  if (source.def.id === 'matron') return brood(world, source as Unit, target)
  if (source.def.id === 'blister') return burst(world, source as Unit, 1)
  const p = world.player(source.owner)
  let multiplier = armsMultiplier(p)
  if (source.kind === 'unit') multiplier *= grownHeavier(source, target) * (source.status.faint ? FAINT : 1)
  const ambush = source.kind === 'unit' && source.hidden && source.def.faction === 'keth'
  if (ambush) {
    multiplier *= p.upgrades.has('deepStillness') ? DEEP_AMBUSH : AMBUSH
    world.events.push({ kind: 'ambush', x: target.x, y: target.y })
  }
  source.attackSeq++
  const damage = weapon.damage * multiplier
  const z = muzzleHeight(world, source)
  const tz = muzzleHeight(world, target)
  const heavy = weapon.damage >= 30
  world.events.push({ kind: 'fire', sourceId: source.id, projectile: weapon.projectile, x: source.x, y: source.y, z, tx: target.x, ty: target.y, tz, heavy })
  const burns = p.upgrades.has('whitePhosphor') && (weapon.projectile === 'flame' || (weapon.projectile === 'shell' && source.def.id === 'longlight'))
  const through = source.def.id === 'linesman' && source.attackSeq % PIERCE_EVERY === 0 && p.upgrades.has('throughShot')
  const pierces = through || (source.def.id === 'harrow' && p.upgrades.has('longRail'))
  const base = { kind: weapon.projectile, pierces, damage, bonus: weapon.bonus, splash: weapon.splash, owner: source.owner, sourceId: source.id, burns, slows: false, ambush, from: source.def.id }
  if (!weapon.projectile) {
    strike(world, { ...base, x: target.x, y: target.y, targetId: target.id, sx: source.x, sy: source.y, sz: z })
    world.events.push({ kind: 'impact', projectile: null, sourceId: source.id, targetId: target.id, x: target.x, y: target.y, z: tz, splash: weapon.splash, fromX: source.x, fromY: source.y, by: source.def.id })
    return
  }
  const distance = Math.hypot(target.x - source.x, target.y - source.y)
  const a = Math.atan2(target.y - source.y, target.x - source.x)
  const lead = Math.min(reach(source), distance * 0.4)
  const x = source.x + Math.cos(a) * lead
  const y = source.y + Math.sin(a) * lead
  const shot: Projectile = {
    ...base, id: world.tick * 1000 + world.projectiles.length, kind: weapon.projectile, targetId: target.id,
    x, y, z, sx: x, sy: y, sz: z, tx: target.x, ty: target.y, tz, t: 0, duration: Math.max(0.05, distance / weapon.projectileSpeed),
  }
  world.projectiles.push(shot)
  if (source.def.id !== 'kestrel' || armorClassOf(target) === 'light' || !p.upgrades.has('twinRacks')) return
  world.projectiles.push({ ...shot, id: shot.id + 1, damage: damage * SECOND_MISSILE, bonus: {}, duration: shot.duration + 0.15 })
}

export const stepProjectiles = (world: World): void => {
  if (!world.projectiles.length) return
  for (const p of world.projectiles) {
    p.t += 0.05
    const target = world.combatant(p.targetId)
    if (target && p.kind !== 'shell' && p.kind !== 'lob' && p.kind !== 'barrel') {
      p.tx = target.x
      p.ty = target.y
      p.tz = muzzleHeight(world, target)
    }
    const k = Math.min(1, p.t / p.duration)
    p.x = p.sx + (p.tx - p.sx) * k
    p.y = p.sy + (p.ty - p.sy) * k
    p.z = p.sz + (p.tz - p.sz) * k
    if (k < 1) continue
    strike(world, { ...p, x: p.tx, y: p.ty })
    if (p.kind === 'barrel') spillSlag(world, p.owner, p.tx, p.ty)
    world.events.push({ kind: 'impact', projectile: p.kind, sourceId: p.sourceId, targetId: p.targetId, x: p.tx, y: p.ty, z: p.tz, splash: p.splash, fromX: p.sx, fromY: p.sy, by: p.from })
  }
  world.projectiles = world.projectiles.filter((p) => p.t < p.duration)
}

interface Strike extends Pick<Projectile, 'damage' | 'bonus' | 'splash' | 'owner' | 'sourceId' | 'burns' | 'pierces' | 'ambush' | 'from' | 'targetId' | 'sx' | 'sy' | 'sz'> {
  kind: Projectile['kind'] | null
  x: number
  y: number
}

const strike = (world: World, s: Strike): void => {
  const main = world.combatant(s.targetId)
  if (!s.splash) {
    if (main) hurt(world, main, s, 1)
    if (main && s.pierces) pierce(world, main, s)
    if (main?.dead && s.from === 'longbow' && world.player(s.owner).upgrades.has('threadingNeedle')) thread(world, main, s)
    return
  }
  const air = main ? isAir(main) : false
  const direct = main && Math.hypot(main.x - s.x, main.y - s.y) < s.splash + reach(main) ? main : null
  if (direct) hurt(world, direct, s, 1)
  world.spatial.query(s.x, s.y, s.splash + 1.5, (t) => {
    if (t === direct || t.owner === s.owner || isAir(t) !== air || isRidingOn(t, s.sourceId)) return
    const d = Math.hypot(t.x - s.x, t.y - s.y) - t.def.radius
    if (d < s.splash) hurt(world, t, s, d < s.splash * 0.45 ? 0.75 : 0.45)
  })
  if (main && s.pierces) pierce(world, main, s)
  if (air) return
  for (const b of world.buildings) {
    if (b === direct || b.dead || b.owner === s.owner) continue
    if (boxDistance(s.x, s.y, b) < s.splash * 0.6) hurt(world, b, s, 0.45)
  }
}

const pierce = (world: World, first: Combatant, s: Strike): void => {
  const far = Math.hypot(s.x - s.sx, s.y - s.sy) || 1
  const [dx, dy] = [(s.x - s.sx) / far, (s.y - s.sy) / far]
  let next: Unit | null = null
  let nearest = (s.from === 'harrow' ? RAIL_REACH : PIERCE_REACH) + reach(first)
  world.spatial.query(s.x, s.y, nearest + 0.5, (t) => {
    if (t === first || t.dead || t.owner === s.owner || isAir(t) !== isAir(first)) return
    const ahead = (t.x - s.x) * dx + (t.y - s.y) * dy
    const aside = Math.abs((t.y - s.y) * dx - (t.x - s.x) * dy)
    if (ahead <= 0.1 || ahead >= nearest || aside > PIERCE_WIDTH + t.def.radius) return
    nearest = ahead
    next = t
  })
  if (next) hurt(world, next, s, 1)
}

const thread = (world: World, fallen: Combatant, s: Strike): void => {
  let next: Unit | null = null
  let nearest = NEEDLE_REACH
  world.spatial.query(fallen.x, fallen.y, NEEDLE_REACH + 1, (t) => {
    const d = Math.hypot(t.x - fallen.x, t.y - fallen.y) - t.def.radius
    if (t.dead || t.owner === s.owner || d >= nearest || !world.canSee(s.owner, t)) return
    nearest = d
    next = t
  })
  const found: Unit | null = next
  if (!found) return
  const { x, y, id } = found as Unit
  hurt(world, found, { ...s, sx: fallen.x, sy: fallen.y, ambush: false }, 1)
  world.events.push({ kind: 'impact', projectile: 'arrow', sourceId: s.sourceId, targetId: id, x, y, z: s.sz, splash: 0, fromX: fallen.x, fromY: fallen.y, by: s.from })
}

export interface Blast {
  x: number
  y: number
  radius: number
  damage: number
  bonus: WeaponDef['bonus']
  owner: PlayerId
  sourceId: number
  cause: Blow['cause']
  friendly: boolean
}

export const blast = (world: World, b: Blast, mark: (t: Unit) => void = () => undefined): void => {
  const blow: Blow = { cause: b.cause, fromX: b.x, fromY: b.y }
  world.spatial.query(b.x, b.y, b.radius + 1.4, (t) => {
    if (t.dead || t.id === b.sourceId || isAir(t) || isBeyondReach(t) || (!b.friendly && t.owner === b.owner)) return
    if (Math.hypot(t.x - b.x, t.y - b.y) - t.def.radius > b.radius) return
    mark(t)
    inflict(world, t, Math.max(1, b.damage + (b.bonus[armorClassOf(t)] ?? 0) - t.def.armor), b.owner, b.sourceId, blow)
  })
  for (const h of world.buildings) if (!h.dead && h.owner !== b.owner && boxDistance(b.x, b.y, h) < b.radius) inflict(world, h, b.damage + (b.bonus.structure ?? 0), b.owner, b.sourceId, blow)
}

const isBeyondReach = (t: Combatant): boolean => t.kind === 'unit' && (t.status.stance === 'under' || t.status.lifted)

const favour = (world: World, target: Combatant, s: Strike): number => {
  if (target.kind !== 'unit') return 1
  const { status, def } = target
  const named = status.namedUntil > world.time && status.namedBy === s.owner ? NAMED : 1
  return named * (def.id === 'eclipse' && s.kind && Math.hypot(s.sx - target.x, s.sy - target.y) > BENT.from ? BENT.share : 1)
}

const hurt = (world: World, target: Combatant, s: Strike, scale: number): void => {
  if (target.dead || isBeyondReach(target)) return
  const cover = coverFor(world, target, s)
  if (cover) return absorb(world, cover, s.damage * scale, s)
  const owner = world.player(target.owner)
  const uphill = !isAir(target) && world.heightAt(target.x, target.y) > s.sz + 0.45 ? UPHILL : 1
  const armor = Math.max(0, target.def.armor + (target.kind === 'unit' ? plateBonus(owner) : 0) - corrosionOf(world, target))
  let amount = (s.damage + (s.bonus[armorClassOf(target)] ?? 0)) * scale * uphill * favour(world, target, s)
  if (target.kind === 'unit' && target.braceUntil > world.time) amount *= 0.5
  if (s.burns && target.kind === 'unit') target.burnUntil = world.time + BURN_SECONDS
  const [fromX, fromY] = s.splash > 0 && s.kind ? [s.x, s.y] : [s.sx, s.sy]
  if (target.kind === 'unit') leaveMark(world, target, s)
  inflict(world, target, Math.max(0.5, amount - armor), s.owner, s.sourceId, { cause: s.kind ?? 'bite', fromX, fromY, by: s.from })
}

export const inflict = (world: World, target: Combatant, amount: number, by: PlayerId, sourceId: number, blow: Blow = { cause: 'burn', fromX: target.x, fromY: target.y }): void => {
  if (target.dead) return
  target.hp -= amount
  target.lastHit = world.time
  raiseAlarm(world, target, sourceId)
  if (target.hp <= 0) kill(world, target, by, sourceId, blow)
}

const raiseAlarm = (world: World, target: Combatant, sourceId: number): void => {
  const last = world.alertAt[target.owner] as number
  if (world.time - last > 7) {
    world.alertAt[target.owner] = world.time
    world.events.push({ kind: 'underAttack', owner: target.owner, x: target.x, y: target.y, building: target.kind === 'building' })
  }
  const attacker = world.combatant(sourceId)
  if (!attacker || attacker.owner === target.owner || !world.canSee(target.owner, attacker)) return
  const respond = (u: Unit): void => {
    if (u.owner !== target.owner || u.target || u.orders.length || u.hold || !u.def.weapon || u.def.role === 'worker') return
    if (canHit(u.def.weapon, attacker)) u.target = attacker.id
  }
  world.spatial.query(target.x, target.y, 7, respond)
}

const kill = (world: World, target: Combatant, by: PlayerId, sourceId: number, blow: Blow): void => {
  target.dead = true
  target.hp = 0
  if (target.kind === 'unit' && target.status.faint) return vanish(world, target)
  const loser = world.player(target.owner)
  const victor = world.players[by]
  const killer = world.combatant(sourceId)
  if (killer?.kind === 'unit') killer.kills++
  const size = target.kind === 'unit' ? target.def.radius : target.def.size / 2
  world.events.push({
    kind: 'death', id: target.id, defId: target.def.id, isBuilding: target.kind === 'building', owner: target.owner,
    x: target.x, y: target.y, facing: target.facing, air: isAir(target), size, blow,
  })
  if (target.kind === 'building') {
    loser.stats.buildingsLost++
    if (victor && by !== target.owner) victor.stats.buildingsRazed++
    world.releaseBuilding(target)
    for (const item of target.queue) refundQueue(loser, item.kind === 'unit' ? item.id : null, item.id)
  } else {
    loser.stats.unitsLost++
    if (victor && by !== target.owner) victor.stats.unitsKilled++
  }
  if (target.kind === 'unit') lastWords(world, target, blow)
  if (victor?.faction !== 'keth' || by === target.owner) return
  const batch = target.kind === 'unit' ? target.def.batch : 1
  const value = (target.def.cost.iron + target.def.cost.phosphor) / batch
  const named = target.kind === 'unit' && target.status.namedBy === by && target.status.namedUntil > world.time ? NAMED_BOUNTY : 0
  const amount = Math.round(value * (BOUNTY_SHARE * (victor.upgrades.has('trophyRites') ? 2 : 1) + named))
  if (!amount) return
  victor.iron += amount
  victor.stats.bounty += amount
  world.events.push({ kind: 'bounty', owner: by, x: target.x, y: target.y, amount })
}

export const vanish = (world: World, u: Unit): void => {
  u.dead = true
  world.events.push({ kind: 'vanished', id: u.id, defId: u.def.id, owner: u.owner, x: u.x, y: u.y, facing: u.facing })
}

const refundQueue = (p: Player, unitId: string | null, id: string): void => {
  if (unitId && unitId in UNITS) p.rosterUsed = Math.max(0, p.rosterUsed - UNITS[unitId as keyof typeof UNITS].roster)
  else p.researching.delete(id as UpgradeId)
}
