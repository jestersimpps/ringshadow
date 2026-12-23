import { describe, expect, it } from 'vitest'
import { ROLES } from '@render/flat/acting'
import { overrun, paces, plant, standing, type Planted } from '@render/flat/gait'
import { crossing, onShell } from '@render/flat/magnetism'
import { fallsOf } from '@render/flat/tread'
import { UNITS } from '@sim/factions'
import type { UnitId } from '@sim/types'

const DT = 1 / 60
const out = (): Planted => ({ lift: 0, dragged: 0, stepped: false })
const walkers = (Object.keys(ROLES) as UnitId[]).filter((id) => ROLES[id]?.gait === 'walk')

describe('walking', () => {
  it('knows where the feet of every walking unit come down', () => {
    for (const id of walkers) expect(fallsOf(id).length, id).toBeGreaterThan(1)
  })

  it.each(walkers)('keeps the planted foot of a %s on one spot while a picture is shown', (id) => {
    const role = ROLES[id]!
    const [frames, stride, speed] = [12, role.stride * role.scale, UNITS[id].speed]
    const spots = new Map<number, number[]>()
    for (let t = 0; t < 1.5; t += DT) {
      const frame = (((speed * t) / stride) % 1) * frames
      const whole = Math.floor((speed * t) / stride) * frames + Math.floor(frame)
      const picture = speed * t - overrun(frame, frames, stride)
      const foot = picture - (stride / frames) * whole
      spots.set(whole, [...(spots.get(whole) ?? []), foot])
    }
    const all = [...spots.values()].flat()
    expect(Math.max(...all) - Math.min(...all)).toBeLessThan(1e-6)
  })

  it('walks backwards when it is moved backwards and does not march when it is pushed aside', () => {
    expect(paces({ dx: 0.1, dz: 0, facing: 0, marching: true })).toBeCloseTo(0.1)
    expect(paces({ dx: -0.1, dz: 0, facing: 0, marching: true })).toBeCloseTo(-0.1)
    expect(paces({ dx: 0, dz: 0.1, facing: 0, marching: true })).toBe(0)
    expect(paces({ dx: 0.02, dz: 0, facing: 0, marching: false })).toBe(0)
  })
})

describe('standing', () => {
  it('takes a small step when a heavy walker pivots through one sprite direction', () => {
    const feet = standing(0, 0, 0)
    plant(feet, 0, 0, Math.PI / 12, UNITS.breaker.radius, DT, out())
    expect(feet.left).toBeGreaterThan(0)
    expect([feet.x, feet.z]).toEqual([0, 0])
  })

  it('leans before it steps, then steps with the foot off the ground', () => {
    const [feet, planted] = [standing(0, 0, 0), out()]
    plant(feet, 0.08, 0, 0, 0.4, DT, planted)
    expect([feet.x, planted.lift]).toEqual([0, 0])
    let highest = 0
    for (let i = 0; i < 20; i++) {
      plant(feet, 0.16, 0, 0, 0.4, DT, planted)
      highest = Math.max(highest, planted.lift)
    }
    expect(highest).toBeGreaterThan(0.02)
    expect(feet.x).toBeCloseTo(0.16)
  })

  it('scrapes when it is thrown further than its legs reach', () => {
    const [feet, planted] = [standing(0, 0, 0), out()]
    plant(feet, 0.6, 0, 0, 0.4, DT, planted)
    expect(planted.dragged).toBeCloseTo(0.4)
  })

  it('takes its feet along when it is moved to another place', () => {
    const [feet, planted] = [standing(0, 0, 0), out()]
    plant(feet, 6, 2, 1, 0.4, DT, planted)
    expect([feet.x, feet.z, planted.dragged]).toEqual([6, 2, 0])
  })
})

describe('the dome', () => {
  const dome = { x: 0, y: 0, z: 0 }

  it('is met on its surface by a shot from outside', () => {
    const [from, to] = [{ x: -8, y: 1, z: 1 }, { x: 0.5, y: 0.5, z: 0 }]
    const k = crossing(dome, from, to)!
    const at = { x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k, z: from.z + (to.z - from.z) * k }
    const { x: wide } = onShell(0, 0)
    const { y: high } = onShell(0, Math.PI / 2)
    expect((at.x / wide) ** 2 + (at.y / high) ** 2 + (at.z / wide) ** 2).toBeCloseTo(1)
  })

  it('does not stop a shot fired from inside', () => {
    expect(crossing(dome, { x: 0, y: 1, z: 0 }, { x: 8, y: 1, z: 0 })).toBeNull()
  })
})
