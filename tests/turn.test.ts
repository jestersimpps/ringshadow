import { describe, expect, it } from 'vitest'
import { corner, difference, rollAround, settleCorner, stepAround, steer, steering, turnRate } from '@render/flat/turn'

describe('sprite turns', () => {
  it.each([15, 30, 60, 120])('turns the short way and settles without overshooting at %i fps', fps => {
    const s = steering()
    const rate = turnRate('roll', 0.6, false)
    let heading = Math.PI - 0.9
    for (let i = 0; i < fps; i++) {
      const next = steer(s, heading, -Math.PI + 0.9, rate, 1 / fps)
      expect(next - heading).toBeGreaterThanOrEqual(-1e-10)
      expect(next - heading).toBeLessThanOrEqual(rate / fps + 1e-10)
      expect(next).toBeLessThanOrEqual(Math.PI + 0.900001)
      heading = next
    }
    expect(heading).toBeCloseTo(Math.PI + 0.9)
    expect(s).toEqual({ speed: 0, lean: 0 })
  })

  it('commits to one shoulder when an about-face straddles the wrap', () => {
    const s = steering()
    let h = 0
    for (let i = 0; i < 10; i++) {
      const next = steer(s, h, (i % 2 ? -1 : 1) * (Math.PI - 0.02), 6, 1 / 120)
      expect(next).toBeGreaterThan(h)
      h = next
    }
    const paused = { ...s }
    expect(steer(s, h, 0, 6, 0)).toBe(h)
    expect(s).toEqual(paused)
  })

  it('turns around a planted foot and transfers support to the other side', () => {
    const feet = [[0, 0.25, 0.12, 0.3], [0.5, 0.25, -0.12, 0.3]] as const
    for (const [phase, , side] of feet) {
      const p = corner()
      const a = 0.18
      stepAround(p, 0, a, phase, feet, 1, 1, 0.4, 1 / 60)
      expect(p.x + Math.cos(a) * 0.25 + Math.sin(a) * side).toBeCloseTo(0.25, 6)
      expect(p.z + Math.sin(a) * 0.25 - Math.cos(a) * side).toBeCloseTo(-side, 6)
    }
  })

  it('rolls into mirrored arcs and stays inside the selection radius', () => {
    const left = corner(), right = corner()
    for (let i = 0; i < 30; i++) {
      const a = Math.PI * i / 30, b = Math.PI * (i + 1) / 30
      expect(rollAround(left, a, b, 0, 0, 0.85, 0.73, 1 / 60)).toBeGreaterThan(0)
      rollAround(right, -a, -b, 0, 0, 0.85, 0.73, 1 / 60)
      expect(right.z).toBeCloseTo(-left.z)
      expect(right.x).toBeCloseTo(left.x)
      expect(Math.hypot(left.x, left.z)).toBeLessThan(0.85)
      if (i === 10) expect(left.z).toBeGreaterThan(0.45)
    }
    for (let i = 0; i < 60; i++) settleCorner(left, 1 / 60, 7)
    expect(left).toEqual({ x: 0, z: 0 })
  })

  it('gets even heavy walkers on target in time for contact', () => {
    const s = steering()
    let heading = 0
    for (let i = 1; i <= 27; i++) {
      heading = steer(s, heading, Math.min(Math.PI, i * 11 / 60), turnRate('walk', 1, true), 1 / 60)
    }
    expect(difference(Math.PI, heading)).toBeCloseTo(0)
    expect(turnRate('walk', 1, false)).toBeLessThan(turnRate('walk', 0.3, false))
  })
})
