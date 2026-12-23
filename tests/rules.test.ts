import { describe, expect, it } from 'vitest'
import { BUILDINGS, UNITS } from '@sim/factions'
import { PHOSPHOR_RATE } from '@sim/production'
import { rangeOf } from '@sim/units'
import type { Building } from '@sim/types'
import { clearUnits, createWorld, run, workersOf } from './helpers'

const hqOf = (world: ReturnType<typeof createWorld>, player: number): Building => world.buildings.find((b) => b.owner === player && b.def.role === 'hq') as Building

describe('economy', () => {
  it('earns skyiron from the opening workers', () => {
    const world = createWorld()
    run(world, 60)
    for (const p of world.players) expect(p.stats.ironMined).toBeGreaterThan(200)
  })

  it('charges for a unit and delivers it', () => {
    const world = createWorld()
    const hq = hqOf(world, 0)
    const before = world.player(0).iron
    world.issue(0, { kind: 'train', building: hq.id, unit: 'sapper' })
    world.step()
    expect(world.player(0).iron).toBeLessThanOrEqual(before - UNITS.sapper.cost.iron + 5)
    run(world, UNITS.sapper.buildTime + 1)
    expect(workersOf(world, 0)).toHaveLength(9)
    expect(world.player(0).rosterUsed).toBeCloseTo(9)
  })

  it('refunds a cancelled unit in full', () => {
    const world = createWorld()
    clearUnits(world)
    const hq = hqOf(world, 0)
    const before = world.player(0).iron
    world.issue(0, { kind: 'train', building: hq.id, unit: 'sapper' })
    world.step()
    world.issue(0, { kind: 'cancel', building: hq.id, index: 0 })
    world.step()
    expect(world.player(0).iron).toBe(before)
    expect(world.player(0).rosterUsed).toBe(0)
  })

  it('refuses what a player cannot afford', () => {
    const world = createWorld()
    world.player(0).iron = 0
    world.issue(0, { kind: 'train', building: hqOf(world, 0).id, unit: 'sapper' })
    world.step()
    expect(world.events).toContainEqual({ kind: 'denied', owner: 0, reason: 'iron' })
  })

  it('ignores orders given to somebody else’s units', () => {
    const world = createWorld()
    const enemy = workersOf(world, 1)[0]
    if (!enemy) throw new Error('missing worker')
    const orders = [...enemy.orders]
    world.issue(0, { kind: 'move', units: [enemy.id], x: 50, y: 50, queue: false })
    world.step()
    expect(enemy.orders[0]?.kind).toBe(orders[0]?.kind)
  })

  it('collects phosphor at the same steady rate for everyone', () => {
    const world = createWorld(['gloam', 'keth'])
    const [first, second] = world.vents
    if (!first || !second) throw new Error('missing blooms')
    world.spawnBuilding('glowroot', 0, first.x, first.y, true, first.id)
    world.spawnBuilding('still', 1, second.x, second.y, true, second.id)
    run(world, 60)
    for (const p of world.players) expect(p.stats.phosphorMined).toBeCloseTo(PHOSPHOR_RATE * 60, 0)
  })
})

describe('construction', () => {
  it('sends a worker to raise a building', () => {
    const world = createWorld()
    const p = world.player(0)
    p.iron = 1000
    p.explored.fill(1)
    const worker = workersOf(world, 0)[0]
    if (!worker) throw new Error('missing worker')
    const mid = world.map.size / 2
    const angle = Math.atan2(mid - p.startY, mid - p.startX)
    const x = p.startX + Math.cos(angle) * 8
    const y = p.startY + Math.sin(angle) * 8
    world.issue(0, { kind: 'place', units: [worker.id], building: 'billet', x, y, queue: false })
    run(world, BUILDINGS.billet.buildTime + 12)
    expect(p.built.get('billet')).toBe(1)
    expect(p.rosterCap).toBe(BUILDINGS.landing.roster + BUILDINGS.billet.roster)
  })
})

describe('faction traits', () => {
  const centre = (world: ReturnType<typeof createWorld>): number => world.map.size / 2

  it('hides a Keth that stands still and reveals one that moves', () => {
    const world = createWorld(['keth', 'lamplighter'])
    const mid = centre(world)
    const u = world.spawnUnit('glaive', 0, mid, mid)
    run(world, 4)
    expect(u.hidden).toBe(true)
    world.issue(0, { kind: 'move', units: [u.id], x: mid + 6, y: mid, queue: false })
    run(world, 0.6)
    expect(u.hidden).toBe(false)
  })

  it('hits harder with the first shot from hiding, and only that one', () => {
    const world = createWorld(['keth', 'gloam'])
    clearUnits(world)
    const mid = centre(world)
    const archer = world.spawnUnit('longbow', 0, mid, mid)
    run(world, 4)
    const prey = world.spawnUnit('breaker', 1, mid + 6, mid)
    world.issue(1, { kind: 'hold', units: [prey.id] })
    const losses: number[] = []
    let hp = prey.hp
    let ambushes = 0
    for (let i = 0; i < 100; i++) {
      world.step()
      ambushes += world.events.filter((e) => e.kind === 'ambush').length
      if (prey.hp < hp) losses.push(hp - prey.hp)
      hp = prey.hp
    }
    expect(archer.dead).toBe(false)
    expect(ambushes).toBe(1)
    expect(losses[0]).toBeGreaterThan((losses[1] as number) * 1.4)
  })

  it('exposes a hidden Keth to an enemy detector', () => {
    const world = createWorld(['keth', 'gloam'])
    const mid = centre(world)
    const u = world.spawnUnit('longbow', 0, mid, mid)
    run(world, 4)
    expect(u.hidden).toBe(true)
    world.spawnUnit('dirge', 1, mid + 5, mid)
    run(world, 0.5)
    expect(u.hidden).toBe(false)
  })

  it('hatches free skitters on a timer', () => {
    const world = createWorld(['gloam', 'keth'])
    run(world, 76)
    expect(world.units.filter((u) => u.def.id === 'skitter')).toHaveLength(2)
  })

  it('heals the Gloam out of combat and nobody else', () => {
    const world = createWorld(['gloam', 'keth'])
    const mid = centre(world)
    const beast = world.spawnUnit('breaker', 0, mid - 30, mid)
    const hunter = world.spawnUnit('glaive', 1, mid + 30, mid)
    beast.hp = hunter.hp = 50
    run(world, 10)
    expect(beast.hp).toBeGreaterThan(60)
    expect(hunter.hp).toBe(50)
  })

  it('extends the range of Linesmen with Long Barrels', () => {
    const world = createWorld()
    const u = world.spawnUnit('linesman', 0, centre(world), centre(world))
    const before = rangeOf(world, u)
    world.player(0).upgrades.add('longBarrels')
    expect(rangeOf(world, u)).toBe(before + 1)
  })
})

describe('combat', () => {
  it('ends with one side dead and credits the kills', () => {
    const world = createWorld(['lamplighter', 'gloam'])
    const mid = world.map.size / 2
    for (let i = 0; i < 6; i++) world.spawnUnit('linesman', 0, mid - 3, mid + i - 3)
    for (let i = 0; i < 4; i++) world.spawnUnit('skitter', 1, mid + 3, mid + i - 2)
    run(world, 20)
    expect(world.units.filter((u) => u.owner === 1 && u.def.id === 'skitter')).toHaveLength(0)
    expect(world.player(0).stats.unitsKilled).toBe(4)
  })

  it('declares a winner when the other side surrenders', () => {
    const world = createWorld()
    world.issue(1, { kind: 'surrender' })
    run(world, 1)
    expect(world.winner).toBe(0)
  })
})
