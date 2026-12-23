import { describe, expect, it } from 'vitest'
import { contactDuel, drillWorld, single, troops } from '@app/proving/drills'
import { ROLES } from '@render/flat/acting'
import { Bursts } from '@render/flat/bursts'
import { Magnetism } from '@render/flat/magnetism'
import { contactDrive } from '@render/flat/motion'
import { receive, releaseShot, yieldToHit } from '@render/flat/reaction'
import { WHITE, type Figure } from '@render/flat/painter'
import type { Canvas } from '@render/flat/canvas'
import { UNITS } from '@sim/factions'
import type { UnitId } from '@sim/types'

const pose = (): Omit<Figure, 'sheet'> => ({
  clip: 'idle', frame: 0, heading: 0, spin: 0, ground: 0, x: 2, y: 1.8, z: 3, scale: 1,
  tint: WHITE, flash: 0, fade: 1, tone: 1, order: 3, glow: 1, shade: 1,
})

describe('attack and response', () => {
  it('lets both weapons reach without driving the bodies into one another', () => {
    for (const gap of [-0.2, 0, 0.1, 0.25, 0.4, 0.7, 1]) {
      expect(contactDrive(0.9, gap, true) * 2).toBeLessThanOrEqual(Math.max(0, gap))
      expect(contactDrive(-0.1, gap, true)).toBe(-0.1)
    }
    expect(contactDrive(0.4, 0.5, false)).toBeGreaterThan(contactDrive(0.4, 0.5, true))
  })

  it('plays every projectile response across the roster without drifting or leaving a permanent pose', () => {
    const world = drillWorld(3)
    const rounds = new Set(Object.values(UNITS).map(u => u.weapon?.projectile ?? null))
    for (const id of Object.keys(ROLES) as UnitId[]) {
      const unit = world.spawnUnit(id, 0, 42, 86, 0)
      for (const kind of rounds) {
        const h = receive(undefined, 0, kind, 1, 0)
        for (const t of [1 / 60, 1 / 15, 0.15, 0.26, 0.5]) {
          const f = pose()
          yieldToHit(f, unit, ROLES[id]!, h, t)
          releaseShot(f, unit, t)
          if ((f.squash ?? 1) !== 1 || 'bendX' in f || 'bendZ' in f) throw Error('Distorted ' + id)
          if (![f.x, f.y, f.z, f.spin].every(Number.isFinite)) throw Error(id + ' ' + kind)
          if (f.x !== 2 || f.z !== 3 || (id === 'hunger' && f.spin !== 0)) throw Error(id)
          if (t === 0.5) expect(f).toEqual(pose())
        }
      }
    }
  })

  it('keeps the heavier hit when several rounds arrive on the same frame', () => {
    const load = receive(undefined, 1, 'shell', 1, 0)
    expect(receive(load, 1, 'nail', -1, 0).dx).toBe(1)
    expect(receive(load, 1.25, 'nail', -1, 0).dx).toBe(-1)
  })

  it('routes a blocked round to the open slab without striking the protected unit', () => {
    const world = drillWorld(3)
    const wall = world.spawnUnit('bulwark', 1, 43, 86, Math.PI)
    const target = world.spawnUnit('linesman', 1, 44, 86, 0)
    const source = world.spawnUnit('longbow', 0, 39, 86, 0)
    wall.status.stance = 'open'
    world.shelters = [wall]
    const bursts = new Bursts()
    const cover = new Magnetism({ world, bursts, groundAt: () => 0, inView: () => true } as unknown as Canvas)
    const hit = { kind: 'impact' as const, projectile: 'arrow' as const, by: source.def.id, targetId: target.id, sourceId: source.id,
      fromX: source.x, fromY: source.y, x: target.x, y: target.y, z: 0.5, splash: 0 }
    expect(cover.swallows(hit)).toBe(true)
    expect(bursts.count).toBe(2)
    expect(cover.swallows({ ...hit, projectile: 'shell' })).toBe(false)
    expect(cover.swallows({ ...hit, fromY: 94 })).toBe(false)
  })

  it('stages a genuine Tangle catch only in the optional close drill', () => {
    const measure = (factory: typeof single) => {
      const drill = factory('tangle', 'dustrunner')
      const world = drillWorld(3, drill.sides)
      drill.setup(world)
      const attacker = troops(world, 0)[0]!
      const target = troops(world, 1)[0]!
      for (let i = 0; i < 16; i++) {
        world.step()
        if (world.events.some(e => e.kind === 'impact' && e.sourceId === attacker.id && e.targetId === target.id)) return true
      }
      return false
    }
    expect(measure(single)).toBe(false)
    expect(measure(contactDuel)).toBe(true)
  })
})
