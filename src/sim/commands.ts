import { ABILITIES, BUILDINGS, UNITS, UPGRADES } from '@sim/factions'
import { canAfford, canPlace, hasTech, pay, refund, snapSite } from '@sim/placement'
import type { Building, Command, Cost, DenyReason, EntityId, Order, OrderKind, Player, Unit, UnitId, UpgradeId, Vec2 } from '@sim/types'
import { activate, gatherOrder } from '@sim/units'
import type { World } from '@sim/world'

export const QUEUE_MAX = 5

const order = (kind: OrderKind, x: number, y: number, extra: Partial<Order> = {}): Order => ({
  kind, x, y, goalX: x, goalY: y, targetId: 0, building: null, ability: null, ...extra,
})

const give = (u: Unit, o: Order, queue: boolean): void => {
  if (!queue) {
    u.orders.length = 0
    u.windup = 0
    u.target = 0
    u.work = 0
  }
  u.hold = false
  u.stuck = 0
  u.wayAt = -99
  u.orders.push(o)
}

const deny = (world: World, p: Player, reason: DenyReason): void => {
  world.events.push({ kind: 'denied', owner: p.id, reason })
}

const denyCost = (world: World, p: Player, cost: Cost): void => deny(world, p, p.iron < cost.iron ? 'iron' : 'phosphor')

const ownUnits = (world: World, p: Player, ids: readonly EntityId[]): Unit[] => {
  const result: Unit[] = []
  for (const id of ids) {
    const e = world.entity(id)
    if (e?.kind === 'unit' && !e.dead && e.owner === p.id) result.push(e)
  }
  return result
}

const ownBuilding = (world: World, p: Player, id: EntityId): Building | null => {
  const e = world.entity(id)
  return e?.kind === 'building' && !e.dead && e.owner === p.id ? e : null
}

const formationSlots = (world: World, units: readonly Unit[], x: number, y: number): Vec2[] => {
  const spacing = Math.max(...units.map((u) => u.def.radius)) * 2.15
  const slots: Vec2[] = []
  for (let ring = 0; slots.length < units.length && ring < 24; ring++) {
    const count = ring === 0 ? 1 : ring * 6
    for (let i = 0; i < count && slots.length < units.length; i++) {
      const a = (i / count) * Math.PI * 2 + ring * 0.4
      const sx = x + Math.cos(a) * ring * spacing
      const sy = y + Math.sin(a) * ring * spacing
      if (ring === 0 || (!world.nav.isBlocked(sx, sy) && world.nav.lineClear(x, y, sx, sy, 0.2, false))) slots.push({ x: sx, y: sy })
    }
  }
  while (slots.length < units.length) slots.push({ x, y })
  return slots
}

const orderGroup = (world: World, units: Unit[], kind: 'move' | 'attackMove' | 'patrol', x: number, y: number, queue: boolean): void => {
  const ground = units.filter((u) => !u.def.air)
  const air = units.filter((u) => u.def.air)
  for (const group of [ground, air]) {
    if (!group.length) continue
    const free = group === ground ? (world.nav.nearestFree(x, y) ?? { x, y }) : { x, y }
    const slots = formationSlots(world, group, free.x, free.y)
    const cx = group.reduce((s, u) => s + u.x, 0) / group.length
    const cy = group.reduce((s, u) => s + u.y, 0) / group.length
    const ranked = [...group].sort((a, b) => (a.def.weapon?.range ?? 9) - (b.def.weapon?.range ?? 9))
    const heading = Math.atan2(free.y - cy, free.x - cx)
    const front = (s: Vec2): number => (s.x - free.x) * Math.cos(heading) + (s.y - free.y) * Math.sin(heading)
    slots.sort((a, b) => front(b) - front(a))
    for (const u of ranked) {
      const wantX = free.x + (u.x - cx) * 0.3
      const wantY = free.y + (u.y - cy) * 0.3
      let best = 0
      let bestScore = Infinity
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i] as Vec2
        const score = Math.hypot(s.x - wantX, s.y - wantY) + i * 0.12
        if (score < bestScore) {
          bestScore = score
          best = i
        }
      }
      const slot = slots.splice(best, 1)[0] ?? free
      give(u, order(kind, slot.x, slot.y, { goalX: free.x, goalY: free.y }), queue)
      if (kind === 'patrol' && !queue) u.orders.push(order(kind, u.x, u.y))
    }
  }
}

const smart = (world: World, p: Player, units: Unit[], targetId: EntityId, queue: boolean): void => {
  const t = world.entity(targetId)
  if (!t || t.dead) return
  if (t.kind === 'vent') {
    orderGroup(world, units, 'move', t.x, t.y, queue)
    return
  }
  const strays: Unit[] = []
  for (const u of units) {
    const worker = u.def.role === 'worker'
    if (t.kind === 'node') {
      if (worker) give(u, gatherOrder(t), queue)
      else strays.push(u)
    } else if (t.owner !== p.id) {
      if (u.def.weapon) give(u, order('attack', t.x, t.y, { targetId: t.id }), queue)
      else strays.push(u)
    } else if (t.kind === 'building') {
      if (worker && t.progress < 1) give(u, order('construct', t.x, t.y, { targetId: t.id }), queue)
      else if (worker && t.def.role === 'hq' && u.cargo > 0) give(u, order('return', t.x, t.y), queue)
      else if (worker && t.hp < t.maxHp) give(u, order('repair', t.x, t.y, { targetId: t.id }), queue)
      else strays.push(u)
    } else if (worker && t.hp < t.maxHp && t.def.armorClass === 'heavy') give(u, order('repair', t.x, t.y, { targetId: t.id }), queue)
    else if (t !== u) give(u, order('follow', t.x, t.y, { targetId: t.id }), queue)
  }
  if (strays.length) orderGroup(world, strays, 'move', t.x, t.y, queue)
}

const place = (world: World, p: Player, c: Extract<Command, { kind: 'place' }>): void => {
  const def = BUILDINGS[c.building]
  const workers = ownUnits(world, p, c.units).filter((u) => u.def.role === 'worker')
  if (!workers.length || def.faction !== p.faction) return
  if (!hasTech(p, def.requires)) return deny(world, p, 'requires')
  if (!canAfford(p, def.cost)) return denyCost(world, p, def.cost)
  const at = snapSite(def, c.x, c.y)
  if (!canPlace(world, p, c.building, at.x, at.y)) return deny(world, p, 'placement')
  const busy = (u: Unit): number => (u.orders[0]?.kind === 'place' || u.orders[0]?.kind === 'construct' ? 40 : 0)
  const builder = workers.reduce((a, b) => (Math.hypot(a.x - at.x, a.y - at.y) + busy(a) <= Math.hypot(b.x - at.x, b.y - at.y) + busy(b) ? a : b))
  give(builder, order('place', at.x, at.y, { building: c.building }), c.queue)
}

const cast = (world: World, p: Player, c: Extract<Command, { kind: 'cast' }>): void => {
  const def = ABILITIES[c.ability]
  const ready = ownUnits(world, p, c.units).filter((u) => u.def.ability === c.ability && u.abilityReady <= world.time)
  if (!ready.length) return deny(world, p, 'cooldown')
  if (!def.targeted) {
    ready.forEach((u) => activate(world, u, c.ability))
    return
  }
  const nearest = ready.reduce((a, b) => (Math.hypot(a.x - c.x, a.y - c.y) <= Math.hypot(b.x - c.x, b.y - c.y) ? a : b))
  give(nearest, order('cast', c.x, c.y, { ability: c.ability, goalX: nearest.x, goalY: nearest.y }), c.queue)
}

const train = (world: World, p: Player, buildingId: EntityId, unitId: UnitId): void => {
  const b = ownBuilding(world, p, buildingId)
  const def = UNITS[unitId]
  if (!b || b.progress < 1 || !b.def.trains.includes(unitId)) return
  if (b.queue.length >= QUEUE_MAX) return deny(world, p, 'queue')
  if (!hasTech(p, def.requires)) return deny(world, p, 'requires')
  if (!canAfford(p, def.cost)) return denyCost(world, p, def.cost)
  if (p.rosterUsed + def.roster > p.rosterCap) return deny(world, p, 'roster')
  pay(p, def.cost)
  p.rosterUsed += def.roster
  b.queue.push({ kind: 'unit', id: unitId, time: 0, total: def.buildTime })
}

const research = (world: World, p: Player, buildingId: EntityId, id: UpgradeId): void => {
  const b = ownBuilding(world, p, buildingId)
  const def = UPGRADES[id]
  if (!b || b.progress < 1 || !b.def.researches.includes(id)) return
  if (p.upgrades.has(id) || p.researching.has(id)) return
  if (b.queue.length >= QUEUE_MAX) return deny(world, p, 'queue')
  if (def.requires && !p.upgrades.has(def.requires)) return deny(world, p, 'requires')
  if (!canAfford(p, def.cost)) return denyCost(world, p, def.cost)
  pay(p, def.cost)
  p.researching.add(id)
  b.queue.push({ kind: 'upgrade', id, time: 0, total: def.time })
}

const cancel = (world: World, p: Player, buildingId: EntityId, index: number): void => {
  const b = ownBuilding(world, p, buildingId)
  if (!b) return
  if (b.progress < 1) {
    refund(p, b.def.cost, 0.75)
    b.dead = true
    world.releaseBuilding(b)
    world.events.push({ kind: 'death', id: b.id, defId: b.def.id, isBuilding: true, owner: p.id, x: b.x, y: b.y, facing: b.facing, air: false, size: b.def.size / 2, blow: { cause: null, fromX: b.x, fromY: b.y } })
    return
  }
  const [item] = b.queue.splice(index, 1)
  if (!item) return
  if (item.kind === 'unit') {
    const def = UNITS[item.id as UnitId]
    refund(p, def.cost)
    p.rosterUsed -= def.roster
  } else {
    refund(p, UPGRADES[item.id as UpgradeId].cost)
    p.researching.delete(item.id as UpgradeId)
  }
}

export const applyCommand = (world: World, p: Player, c: Command): void => {
  switch (c.kind) {
    case 'move':
    case 'attackMove':
    case 'patrol':
      return orderGroup(world, ownUnits(world, p, c.units), c.kind, c.x, c.y, c.queue)
    case 'smart':
      return smart(world, p, ownUnits(world, p, c.units), c.targetId, c.queue)
    case 'attack': {
      const t = world.combatant(c.targetId)
      if (!t) return
      for (const u of ownUnits(world, p, c.units)) if (u.def.weapon && t !== u) give(u, order('attack', t.x, t.y, { targetId: t.id }), c.queue)
      return
    }
    case 'stop':
    case 'hold':
      for (const u of ownUnits(world, p, c.units)) {
        u.orders.length = 0
        u.target = 0
        u.windup = 0
        u.work = 0
        u.guardX = u.x
        u.guardY = u.y
        u.action = 'idle'
        u.hold = c.kind === 'hold'
      }
      return
    case 'place':
      return place(world, p, c)
    case 'cast':
      return cast(world, p, c)
    case 'train':
      return train(world, p, c.building, c.unit)
    case 'research':
      return research(world, p, c.building, c.upgrade)
    case 'cancel':
      return cancel(world, p, c.building, c.index)
    case 'rally':
      for (const id of c.buildings) {
        const b = ownBuilding(world, p, id)
        if (!b) continue
        b.rallyX = c.x
        b.rallyY = c.y
        b.rallyTarget = c.targetId
        b.hasRally = true
      }
      return
    case 'surrender':
      return world.eliminate(p)
  }
}
