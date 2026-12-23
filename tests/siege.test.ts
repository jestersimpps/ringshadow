import { describe, expect, it } from 'vitest'
import { SEATS } from '@sim/climb'
import { LAMP } from '@sim/lamp'
import type { FactionId, Unit, UnitId, UpgradeId } from '@sim/types'
import type { World } from '@sim/world'
import { clearUnits, createWorld, run } from './helpers'

interface Field {
  world: World
  mid: number
}

const field = (factions: FactionId[], upgrades: Partial<Record<number, UpgradeId[]>> = {}): Field => {
  const world = createWorld(factions)
  clearUnits(world)
  for (const [owner, list] of Object.entries(upgrades)) list?.forEach((u) => world.player(Number(owner)).upgrades.add(u))
  return { world, mid: world.map.size / 2 }
}

const pack = (world: World, owner: number, count: number, x: number, y: number): Unit[] =>
  Array.from({ length: count }, (_, i) => world.spawnUnit('skitter', owner, x - Math.floor(i / 4), y + (i % 4) * 0.9 - 1.4))

const charge = (world: World, units: readonly Unit[], targetId: number): void =>
  world.issue(units[0]?.owner ?? 0, { kind: 'attack', units: units.map((u) => u.id), targetId, queue: false })

const riders = (units: readonly Unit[], host: Unit): Unit[] => units.filter((u) => !u.dead && u.rides === host.id)

const siege = (count: number, host: UnitId = 'lighthouse'): Field & { beast: Unit; swarm: Unit[] } => {
  const { world, mid } = field(['gloam', 'lamplighter'], { 0: ['hookedClaws'] })
  const beast = world.spawnUnit(host, 1, mid, mid)
  beast.hp = beast.maxHp = 1e6
  const swarm = pack(world, 0, count, mid - 4, mid)
  for (const u of swarm) u.hp = u.maxHp = 1e5
  charge(world, swarm, beast.id)
  return { world, mid, beast, swarm }
}

describe('climbing', () => {
  it('seats six Skitters on a Lighthouse and leaves the rest on the ground', () => {
    const { world, beast, swarm } = siege(10)
    run(world, 6)
    const up = riders(swarm, beast)
    expect(up).toHaveLength(SEATS)
    expect(new Set(up.map((u) => u.seat)).size).toBe(SEATS)
    for (const u of up) expect(Math.hypot(u.x - beast.x, u.y - beast.y)).toBeLessThan(beast.def.radius)
  })

  it('needs the upgrade', () => {
    const { world, beast, swarm } = siege(8)
    world.player(0).upgrades.clear()
    run(world, 5)
    expect(riders(swarm, beast)).toHaveLength(0)
  })

  it('never climbs infantry', () => {
    const { world, beast, swarm } = siege(4, 'linesman')
    run(world, 4)
    expect(riders(swarm, beast)).toHaveLength(0)
  })

  it('keeps riders safe from the guns they sit on, but not from Linesmen', () => {
    const { world, mid, beast, swarm } = siege(4)
    run(world, 5)
    const up = riders(swarm, beast)
    expect(up).toHaveLength(4)
    const before = up.map((u) => u.hp)
    run(world, 4)
    up.forEach((u, i) => expect(u.hp).toBeGreaterThanOrEqual(before[i] as number))
    expect(beast.hp).toBeLessThan(beast.maxHp)
    const healthy = up.map((u) => u.hp)
    for (let i = 0; i < 4; i++) world.spawnUnit('linesman', 1, mid + 4, mid + i - 2)
    run(world, 3)
    expect(up.some((u, i) => u.hp < (healthy[i] as number))).toBe(true)
  })

  it('carries riders along and lets them go on a move order', () => {
    const { world, mid, beast, swarm } = siege(3)
    run(world, 5)
    const rider = riders(swarm, beast)[0] as Unit
    world.issue(1, { kind: 'move', units: [beast.id], x: mid + 6, y: mid, queue: false })
    run(world, 2)
    expect(rider.rides).toBe(beast.id)
    expect(Math.hypot(rider.x - beast.x, rider.y - beast.y)).toBeLessThan(beast.def.radius)
    world.issue(0, { kind: 'move', units: [rider.id], x: mid - 8, y: mid, queue: false })
    run(world, 1)
    expect(rider.rides).toBe(0)
    expect(Math.hypot(rider.x - beast.x, rider.y - beast.y)).toBeGreaterThan(beast.def.radius)
  })

  it('drops every rider when the host dies', () => {
    const { world, beast, swarm } = siege(5)
    run(world, 5)
    beast.hp = 1
    run(world, 2)
    expect(beast.dead).toBe(true)
    for (const u of swarm) expect(u.rides).toBe(0)
  })
})

describe('Full Beam', () => {
  const shine = (factions: FactionId[], prey: UnitId): Field & { tower: Unit; ahead: Unit; behind: Unit } => {
    const { world, mid } = field(factions)
    const tower = world.spawnUnit('lighthouse', 0, mid, mid)
    tower.def = { ...tower.def, weapon: null, detect: 0 }
    const [ahead, behind] = [world.spawnUnit(prey, 1, mid + 6, mid), world.spawnUnit(prey, 1, mid - 6, mid)]
    for (const u of [ahead, behind]) u.def = { ...u.def, weapon: null }
    world.issue(0, { kind: 'cast', units: [tower.id], ability: 'fullBeam', x: mid + 30, y: mid, queue: false })
    return { world, mid, tower, ahead, behind }
  }

  it('warns first, then burns Gloam inside the arc only', () => {
    const { world, mid, tower, ahead, behind } = shine(['lamplighter', 'gloam'], 'breaker')
    run(world, LAMP.warning)
    expect(ahead.hp).toBe(ahead.maxHp)
    run(world, LAMP.sweep + 1)
    expect(ahead.hp).toBeLessThan(ahead.maxHp - 12)
    expect(behind.hp).toBe(behind.maxHp)
    expect(tower.x).toBeCloseTo(mid, 0)
  })

  it('stops a Keth from vanishing for ten seconds without hurting it', () => {
    const { world, ahead, behind } = shine(['lamplighter', 'keth'], 'longbow')
    run(world, 6)
    expect(ahead.hidden).toBe(false)
    expect(behind.hidden).toBe(true)
    expect(ahead.hp).toBe(ahead.maxHp)
    run(world, LAMP.exposed + 2)
    expect(ahead.hidden).toBe(true)
  })
})

describe('Through-Shot', () => {
  it('sends every fourth slug on into the enemy behind', () => {
    const wounds = (upgrades: UpgradeId[]): number => {
      const { world, mid } = field(['lamplighter', 'gloam'], { 0: upgrades })
      const gun = world.spawnUnit('linesman', 0, mid, mid)
      const [front, back] = [world.spawnUnit('breaker', 1, mid + 3.5, mid), world.spawnUnit('breaker', 1, mid + 5.6, mid)]
      for (const u of [front, back]) {
        u.def = { ...u.def, weapon: null }
        u.hp = u.maxHp = 1e5
      }
      charge(world, [gun], front.id)
      run(world, 9)
      expect(front.hp).toBeLessThan(front.maxHp)
      return back.maxHp - back.hp
    }
    expect(wounds([])).toBe(0)
    expect(wounds(['throughShot'])).toBeGreaterThan(3)
  })
})

it('says what killed a unit and from where', () => {
  const { world, mid } = field(['lamplighter', 'gloam'])
  const gun = world.spawnUnit('linesman', 0, mid, mid)
  world.spawnUnit('skitter', 1, mid + 4, mid).hp = 1
  charge(world, [gun], world.units.at(-1)?.id ?? 0)
  const blows = []
  for (let i = 0; i < 60; i++) {
    world.step()
    for (const e of world.events) if (e.kind === 'death') blows.push(e.blow)
  }
  expect(blows).toHaveLength(1)
  expect(blows[0]?.cause).toBe('slug')
  expect(blows[0]?.fromX).toBeLessThan(mid + 1)
})
