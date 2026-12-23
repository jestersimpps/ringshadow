import { describe, expect, it } from 'vitest'
import { atRest, blowOf, hitPause, knock, KICKBACK, lungeOf, settleBody, weigh, type Body } from '@render/flat/motion'
import { strikeOn } from '@render/clash/meet'
import { BODIES } from '@render/clash/bodies'
import type { Fighter, Frame } from '@render/clash/types'
import { UNITS } from '@sim/factions'
import { rhythm } from '@sim/footwork'
import type { Unit, UnitId } from '@sim/types'
import { World } from '@sim/world'
import { clearUnits, createWorld, run } from './helpers'

const massOf = (id: UnitId): number => weigh(UNITS[id].radius, UNITS[id].machine)

const furthest = (b: Body, seconds: number): number => {
  let most = 0
  for (let t = 0; t < seconds; t += 1 / 60) {
    settleBody(b, 1 / 60, false)
    most = Math.max(most, Math.hypot(b.x, b.z))
  }
  return most
}

const struck = (by: UnitId, target: UnitId): Body => {
  const b = atRest()
  knock(b, { dx: 1, dz: 0, force: blowOf(massOf(by)) }, massOf(target))
  return b
}

describe('weight', () => {
  it('moves a small body far more than a big one', () => {
    expect(furthest(struck('breaker', 'linesman'), 1)).toBeGreaterThan(4 * furthest(struck('breaker', 'hunger'), 1))
    expect(furthest(struck('skitter', 'breaker'), 1)).toBeLessThan(0.03)
  })

  it('always brings the body back to where the simulation has it, upright', () => {
    const b = struck('hunger', 'skitter')
    furthest(b, 2)
    expect(Math.hypot(b.x, b.z)).toBeLessThan(0.005)
    expect(Math.abs(b.lean)).toBeLessThan(0.01)
    expect(b.rise).toBe(0)
  })

  it('leans away from the blow and keeps every offset within reason', () => {
    const b = struck('breaker', 'linesman')
    settleBody(b, 0.05, false)
    expect(b.lean).toBeLessThan(0)
    expect(furthest(struck('hunger', 'skitter'), 1)).toBeLessThan(0.6)
  })
})

describe('hit pause', () => {
  it('freezes the body briefly, then rests before it can freeze again', () => {
    const b = atRest()
    hitPause(b, 5, 1)
    expect(b.pause).toBeGreaterThan(0.05)
    const before = b.clock
    settleBody(b, 0.03, false)
    expect(b.clock).toBe(before)
    settleBody(b, 0.2, false)
    hitPause(b, 5, 1.2)
    expect(b.pause).toBe(0)
    hitPause(b, 5, 1.5)
    expect(b.pause).toBeGreaterThan(0)
  })
})

describe('lunge', () => {
  const swing = { contact: 0.16, span: 0.48, gap: 0.6, radius: 0.45 }

  it('coils back, closes the gap on contact and returns', () => {
    expect(lungeOf({ ...swing, since: 0.08 })).toBeLessThan(0)
    expect(lungeOf({ ...swing, since: 0.16 })).toBeGreaterThan(0.3)
    expect(Math.abs(lungeOf({ ...swing, since: 0.47 }))).toBeLessThan(0.02)
    expect(lungeOf({ ...swing, since: 0.6 })).toBe(0)
  })
})

const surround = (count: number): { world: World; pack: Unit[]; prey: Unit } => {
  const world = createWorld(['gloam', 'keth'])
  clearUnits(world)
  const prey = world.spawnUnit('huntmaster', 1, 48, 48, 0)
  prey.hp = prey.maxHp = 1e6
  const pack = Array.from({ length: count }, (_, i) => world.spawnUnit('skitter', 0, 44 - (i % 2) * 0.5, 47.2 + i * 0.32, 0))
  world.issue(0, { kind: 'attack', units: pack.map((u) => u.id), targetId: prey.id, queue: false })
  return { world, pack, prey }
}

describe('footwork', () => {
  it('spreads a pack around its prey instead of heaping up on one side', () => {
    const { world, pack, prey } = surround(6)
    pack.forEach((u) => (u.hp = u.maxHp = 1e6))
    run(world, 6)
    const angles = pack.map((u) => Math.atan2(u.y - prey.y, u.x - prey.x)).sort((a, b) => a - b)
    const gaps = angles.map((a, i) => (i ? a - (angles[i - 1] as number) : a - (angles.at(-1) as number) + Math.PI * 2))
    expect(Math.PI * 2 - Math.max(...gaps)).toBeGreaterThan(1.9)
    pack.forEach((u) => expect(Math.hypot(u.x - prey.x, u.y - prey.y) - u.def.radius - prey.def.radius).toBeLessThan(0.45))
  })

  it('breaks up the beat without changing how fast a unit attacks overall', () => {
    const beats = Array.from({ length: 400 }, (_, i) => rhythm({ id: 7, attackSeq: i } as Unit))
    expect(Math.max(...beats) - Math.min(...beats)).toBeGreaterThan(0.15)
    expect(beats.reduce((a, b) => a + b, 0) / beats.length).toBeCloseTo(1, 2)
  })
})

describe('elbow room', () => {
  const squad = (hold: boolean): Unit[] => {
    const world = createWorld()
    clearUnits(world)
    const at = world.player(0)
    const units = Array.from({ length: 12 }, (_, i) => world.spawnUnit('linesman', 0, at.startX + 9 + (i % 4) * 0.2, at.startY + 9 + Math.floor(i / 4) * 0.2, 0))
    for (const u of units) u.hold = hold
    run(world, 14)
    return units
  }
  const closest = (units: Unit[]): number => Math.min(...units.flatMap((a, i) => units.slice(i + 1).map((b) => Math.hypot(a.x - b.x, a.y - b.y) / (a.def.radius + b.def.radius))))

  it('lets a resting squad spread out until every soldier can be seen', () => {
    expect(closest(squad(false))).toBeGreaterThan(1.2)
  })

  it('keeps a squad tight when it is told to hold', () => {
    expect(closest(squad(true))).toBeLessThan(1)
  })
})

describe('shooting from the air', () => {
  const FRAMES: readonly Frame[] = ['small', 'beast', 'machine', 'flyer']
  const shooters = (Object.keys(BODIES) as Fighter[]).filter((id) => UNITS[id].air && UNITS[id].weapon?.projectile)

  it('never carries a flyer towards its target', () => {
    expect(shooters.length).toBeGreaterThan(3)
    for (const id of shooters) for (const frame of FRAMES) expect(strikeOn(id, frame)?.leap ?? 0, `${id} against ${frame}`).toBe(0)
  })

  it('pushes a flyer that throws or spits slightly back, and it returns', () => {
    for (const id of ['duskwing', 'shrike', 'kestrel'] as const) {
      const b = atRest()
      knock(b, { dx: -1, dz: 0, force: KICKBACK[UNITS[id].weapon!.projectile!]! }, massOf(id), 'dip')
      settleBody(b, 1 / 60, false)
      expect(b.x, id).toBeLessThan(0)
      expect(furthest(b, 2), id).toBeLessThan(0.35)
      expect(Math.abs(b.x), id).toBeLessThan(0.01)
    }
  })
})
