import { describe, it, expect } from 'vitest'
import { isFlesh, ROLES } from '@render/flat/acting'
import { layDown } from '@render/flat/fallen'
import { carryThrough, deathTime, settle } from '@render/flat/settle'
import type { UnitId } from '@sim/types'

const flat = () => 1
const nav = { isBlocked: () => false }
const fatal = { cause: 'slug', fromX: 3, fromY: 6 } as const
const at = { x: 4, z: 6, ground: 1, facing: 0, aim: 0, tint: [1, 1, 1], seed: 0.6 } as const
describe('death clips and ground contact', () => {
  it.each([12, 30, 60, 144])('lands each body once and finishes its pose at %i fps', (fps) => {
    for (const id of Object.keys(ROLES) as UnitId[]) {
      const role = ROLES[id]!
      const c = layDown({ ...at, id, y: 1 + role.lift }, fatal, !isFlesh(role))
      carryThrough(c, role, 2, 0)
      let contacts = 0
      let previous = 0
      for (let i = 0; i < fps * 2.7; i++) {
        if (settle(c, 1 / fps, flat, nav)) contacts++
        const elapsed = deathTime(c, role)
        if (elapsed + 0.0001 < previous) throw Error(id + ' reversed at ' + c.age)
        if (!c.landed && elapsed >= role.deathSpan) throw Error(id + ' finished before contact')
        previous = elapsed
      }
      expect(contacts, id).toBe(1)
      expect(previous, id).toBeGreaterThan(role.deathSpan)
      expect(c.impactAge, id).toBeGreaterThan(0.1)
      expect(c.y, id).toBe(1)
    }
  })
  it('carries forward an engine failure and arrests a skid against terrain', () => {
    const fly = layDown({ ...at, id: 'kestrel', y: 2.7 }, fatal, true)
    carryThrough(fly, ROLES.kestrel!, 4, 0)
    expect(settle(fly, 0.3, flat, nav)).toBe(false)
    expect(fly.x).toBeGreaterThan(4.8)
    expect(settle(fly, 0.3, flat, nav)).toBe(true)
    expect(fly.impactAge).toBeCloseTo(Math.sqrt(3.4 / 15), 1)
    const car = layDown({ ...at, id: 'dustrunner', y: 1 }, fatal, true)
    carryThrough(car, ROLES.dustrunner!, 7, 0)
    expect(settle(car, 0.1, flat, { isBlocked: (x) => x >= 4.4 })).toBe(false)
    expect(car.x).toBeLessThan(4.4)
    expect(car.vx).toBeLessThanOrEqual(0)
  })
})
