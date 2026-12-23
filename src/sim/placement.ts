import { boxDistance } from '@sim/combat'
import { BUILDINGS } from '@sim/factions'
import type { BuildingDef, BuildingId, Cost, EntityId, Player, PlayerId, Unit, Vec2, Vent } from '@sim/types'
import type { World } from '@sim/world'

export const snapSite = (def: Pick<BuildingDef, 'size'>, x: number, y: number): Vec2 =>
  def.size % 2 === 1 ? { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 } : { x: Math.round(x), y: Math.round(y) }

export const ventAt = (world: World, x: number, y: number, reach = 1.6): Vent | null =>
  world.vents.find((v) => Math.abs(v.x - x) < reach && Math.abs(v.y - y) < reach) ?? null

export interface PlannedSite extends Vec2 {
  def: BuildingDef
  builder: EntityId
}

export const plannedSites = (world: World, owner: PlayerId): PlannedSite[] =>
  world.units.flatMap((u) => (u.dead || u.owner !== owner ? [] : u.orders.flatMap((o) => (o.kind === 'place' && o.building ? [{ x: o.x, y: o.y, def: BUILDINGS[o.building], builder: u.id }] : []))))

export const overlaps = (a: Vec2 & { def: Pick<BuildingDef, 'size'> }, b: Vec2 & { def: Pick<BuildingDef, 'size'> }): boolean => {
  const reach = (a.def.size + b.def.size) / 2 - 0.01
  return Math.abs(a.x - b.x) < reach && Math.abs(a.y - b.y) < reach
}

export const isOpenTile = (world: World, p: Player, tx: number, ty: number): boolean => {
  const { size, buildable } = world.map
  if (tx < 1 || ty < 1 || tx >= size - 1 || ty >= size - 1) return false
  const i = ty * size + tx
  return Boolean(buildable[i] && !world.nav.blocked[i] && p.explored[i])
}

export const canPlace = (world: World, p: Player, id: BuildingId, x: number, y: number, builder: Unit | null = null): boolean => {
  const def = BUILDINGS[id]
  const x0 = Math.round(x - def.size / 2)
  const y0 = Math.round(y - def.size / 2)
  if (def.onVent) {
    const vent = ventAt(world, x, y, 0.4)
    if (!vent || vent.buildingId) return false
  }
  for (let ty = y0; ty < y0 + def.size; ty++) {
    for (let tx = x0; tx < x0 + def.size; tx++) if (!isOpenTile(world, p, tx, ty)) return false
  }
  const half = def.size / 2
  if (!def.onVent && world.vents.some((v) => Math.abs(v.x - x) < half + 1.5 && Math.abs(v.y - y) < half + 1.5)) return false
  const clearance = def.role === 'hq' ? 2.6 : 1
  if (world.nodes.some((n) => boxDistance(n.x, n.y, { x, y, def }) < clearance)) return false
  return !world.units.some(
    (u) => u !== builder && u.owner !== p.id && !u.def.air && !u.dead && Math.abs(u.x - x) < half + u.def.radius && Math.abs(u.y - y) < half + u.def.radius,
  )
}

export const hasTech = (p: Player, requires: readonly BuildingId[]): boolean => requires.every((id) => (p.built.get(id) ?? 0) > 0)

export const canAfford = (p: Player, cost: Cost): boolean => p.iron >= cost.iron && p.phosphor >= cost.phosphor

export const pay = (p: Player, cost: Cost): void => {
  p.iron -= cost.iron
  p.phosphor -= cost.phosphor
}

export const refund = (p: Player, cost: Cost, share = 1): void => {
  p.iron += Math.floor(cost.iron * share)
  p.phosphor += Math.floor(cost.phosphor * share)
}
