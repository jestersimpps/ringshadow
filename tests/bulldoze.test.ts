import { describe, expect, it } from 'vitest'
import { loadOf, packOf, PUSH_LIMIT, weightOf } from '@sim/bulldoze'
import { drillWorld } from '@app/proving/drills'
import type { Unit, UnitId } from '@sim/types'
import type { World } from '@sim/world'
import { run } from './helpers'

const X = 40
const Y = 86

const wall = (world: World, y = Y): Unit => {
  const u = world.spawnUnit('bulwark', 0, X, y, 0)
  u.hp = u.maxHp = 1e6
  return u
}

const enemy = (world: World, id: UnitId, x: number, y = Y): Unit => {
  const u = world.spawnUnit(id, 1, x, y, Math.PI)
  u.hp = u.maxHp = 1e6
  u.cooldown = 1e6
  u.hold = true
  return u
}

const order = (world: World, u: Unit, t: Unit): void => world.issue(u.owner, { kind: 'attack', units: [u.id], targetId: t.id, queue: false })

const pushed = (id: UnitId, count = 1, seconds = 3): number => {
  const world = drillWorld(3)
  const u = wall(world)
  const crowd = Array.from({ length: count }, (_, i) => enemy(world, id, X + 1.8 + Math.floor(i / 3) * 0.75, Y + ((i % 3) - (Math.min(count, 3) - 1) / 2) * 0.75))
  order(world, u, crowd[0]!)
  run(world, 0.8)
  const from = u.x
  run(world, seconds)
  return u.x - from
}

describe('the Bulwark pushes', () => {
  it('keeps moving forward and never backs off between hits', () => {
    const world = drillWorld(3)
    const u = wall(world)
    const t = enemy(world, 'linesman', X + 1.6)
    order(world, u, t)
    run(world, 0.5)
    let [hits, last] = [0, u.x]
    const seq = u.attackSeq
    for (let i = 0; i < 80; i++) {
      world.step()
      expect(u.x).toBeGreaterThanOrEqual(last - 1e-6)
      last = u.x
    }
    hits = u.attackSeq - seq
    expect(hits).toBeGreaterThan(3)
    expect(t.x - u.x).toBeGreaterThan(0.8)
    expect(u.x - X).toBeGreaterThan(4)
  })

  it('slows down as the load gets heavier', () => {
    const [light, heavy] = [pushed('linesman'), pushed('breaker')]
    expect(light).toBeGreaterThan(heavy * 1.8)
    expect(heavy).toBeGreaterThan(0.3)
  })

  it('slows down as more pile up in front, until it stops', () => {
    const [one, six] = [pushed('skitter'), pushed('skitter', 6)]
    expect(one).toBeGreaterThan(six * 1.25)
    const { length } = Array.from({ length: Math.ceil(PUSH_LIMIT / weightOf(enemy(drillWorld(3), 'skitter', X))) })
    expect(length).toBeGreaterThan(8)
    expect(length).toBeLessThan(18)
  })

  it.each(['hunger', 'lighthouse', 'huntmaster'] as const)('cannot move a %s', (id) => {
    expect(Math.abs(pushed(id))).toBeLessThan(0.15)
  })

  it('moves more with a second Bulwark beside it', () => {
    const world = drillWorld(3)
    const [a, b] = [wall(world, Y - 0.95), wall(world, Y + 0.95)]
    const t = enemy(world, 'breaker', X + 2.05)
    for (const u of [a, b]) order(world, u, t)
    run(world, 1)
    const alone = loadOf(world, { ...a, owner: 0, id: -1, action: 'idle' } as Unit, [t], t, true)
    expect(a.status.load).toBeGreaterThan(0)
    expect(a.status.load).toBeLessThanOrEqual(alone)
    expect(a.status.load).toBeLessThan(weightOf(t) / PUSH_LIMIT)
  })

  it('stops against another Bulwark that pushes back', () => {
    const world = drillWorld(3)
    const a = wall(world)
    const b = world.spawnUnit('bulwark', 1, X + 2.4, Y, Math.PI)
    b.hp = b.maxHp = 1e6
    order(world, a, b)
    order(world, b, a)
    run(world, 1.5)
    const at = a.x
    run(world, 3)
    expect(Math.abs(a.x - at)).toBeLessThan(0.15)
  })

  it('stays where it is on hold position, and leaves flyers and friends alone', () => {
    const world = drillWorld(3)
    const u = wall(world)
    const t = enemy(world, 'linesman', X + 1.6)
    enemy(world, 'shrike', X + 1.5, Y + 0.3)
    world.spawnUnit('linesman', 0, X + 1.4, Y - 0.6, 0)
    expect(packOf(world, u)).toEqual([])
    world.step()
    expect(packOf(world, u).map((p) => p.def.id)).toEqual(['linesman'])
    world.issue(0, { kind: 'hold', units: [u.id] })
    run(world, 2)
    expect(Math.abs(u.x - X)).toBeLessThan(0.2)
    expect(t.hp).toBeLessThan(1e6)
  })
})
