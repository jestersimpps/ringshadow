import { expect } from 'vitest'
import { AiController, type Difficulty } from '@sim/ai'
import { FACTIONS } from '@sim/factions'
import type { MapId } from '@sim/map'
import type { FactionId, Unit } from '@sim/types'
import { TICK_RATE, World } from '@sim/world'

export const createWorld = (factions: FactionId[] = ['lamplighter', 'gloam'], map: MapId = 'longshadow'): World =>
  new World({ map, seed: 7, players: factions.map((faction) => ({ faction, name: FACTIONS[faction].name })) })

export const run = (world: World, seconds: number): void => {
  for (let i = 0; i < seconds * TICK_RATE; i++) world.step()
}

export const workersOf = (world: World, player: number): Unit[] => world.units.filter((u) => u.owner === player && u.def.role === 'worker')

export const clearUnits = (world: World): void => {
  for (const u of world.units) u.dead = true
  world.step()
}

export const playMatch = (factions: FactionId[], map: MapId, difficulty: Difficulty, minutes: number): World => {
  const world = createWorld(factions, map)
  const bots = factions.map((_, i) => new AiController(world, i, difficulty, 11))
  while (world.winner === null && world.time < minutes * 60) {
    bots.forEach((b) => b.update())
    world.step()
  }
  return world
}

export const expectHealthyMatch = (world: World): void => {
  for (const p of world.players) {
    expect(p.stats.ironMined, p.faction).toBeGreaterThan(2000)
    expect(p.stats.unitsBuilt, p.faction).toBeGreaterThan(20)
    expect(p.stats.unitsLost, p.faction).toBeGreaterThan(0)
  }
  for (const u of world.units) {
    expect(Number.isFinite(u.x) && Number.isFinite(u.y) && Number.isFinite(u.hp)).toBe(true)
    expect(world.map.blocked[world.tile(u.x, u.y)] === 0 || u.def.air, `${u.def.id} inside rock`).toBe(true)
  }
}
