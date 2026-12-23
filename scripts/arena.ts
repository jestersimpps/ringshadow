import { UNITS } from '@sim/factions'
import type { FactionId, Unit, UnitDef, UnitId, UpgradeId } from '@sim/types'
import type { World } from '@sim/world'

export type Stance = 'march' | 'ambush'
export type Recipe = Partial<Record<UnitId, number>>

export interface Side {
  recipe: Recipe
  stance: Stance
  upgrades: UpgradeId[]
}

export const BUDGET = 1600
export const GAP = 8
export const CENTRE = 58

export const price = (u: UnitDef): number => (u.cost.iron + u.cost.phosphor) / u.batch
export const front = (u: UnitDef): number => u.weapon?.range ?? 9
export const factionOf = (recipe: Recipe): FactionId => UNITS[Object.keys(recipe)[0] as UnitId].faction
export const headcount = (recipe: Recipe, budget: number): [UnitDef, number][] =>
  (Object.entries(recipe) as [UnitId, number][]).map(([id, share]) => [UNITS[id], Math.max(1, Math.round((budget * share) / price(UNITS[id])))])

export const musterCount = (world: World, troops: readonly [UnitDef, number][], owner: number, gap = GAP): Unit[] => {
  const sign = owner ? 1 : -1
  let depth = gap
  return [...troops].sort((a, b) => front(a[0]) - front(b[0])).flatMap(([def, count]) => {
    const step = def.radius * 2.3
    const files = Math.max(1, Math.min(count, Math.round(14 / step)))
    const start = depth
    depth += Math.ceil(count / files) * step
    return Array.from({ length: count }, (_, i) =>
      world.spawnUnit(def.id, owner, CENTRE + sign * (start + Math.floor(i / files) * step), CENTRE + ((i % files) - (files - 1) / 2) * step, owner ? Math.PI : 0))
  })
}

export const muster = (world: World, recipe: Recipe, owner: number): Unit[] => musterCount(world, headcount(recipe, BUDGET), owner)
export const spend = (units: readonly Unit[]): number => Math.round(units.reduce((sum, u) => sum + price(u.def), 0))
export const worthLeft = (units: readonly Unit[]): number => units.reduce((sum, u) => sum + (u.dead ? 0 : (Math.max(0, u.hp) / u.maxHp) * price(u.def)), 0)
