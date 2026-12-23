import { describe, expect, it, vi } from 'vitest'
import { Blood } from '@render/flat/blood'
import type { Canvas } from '@render/flat/canvas'
import { layDown } from '@render/flat/fallen'
import type { Painter } from '@render/flat/painter'
import { brokenBody, fallRate, settle, torsoOffset } from '@render/flat/settle'
import type { SheetInfo } from '@render/flat/types'
import type { Blow, UnitId } from '@sim/types'

const groundAt = () => 1
const at = { id: 'skitter', x: 5, y: 1, z: 5, ground: 1, seed: 0.4, facing: 0, aim: 0, tint: [1, 1, 1] } as const
const blast = { cause: 'shell', fromX: 4, fromY: 5 } as const
const death = (defId: UnitId, blow: Blow = blast) =>
  ({ kind: 'death', id: 1, isBuilding: false, defId, air: false, owner: 0, x: 5, y: 5, facing: 0, size: 0.4, blow }) as const
function scene() {
  const fluid = vi.fn<Painter['fluid']>()
  const blood = new Blood({ clock: 0, groundAt, inView: () => true, bursts: { add: vi.fn() }, painter: { fluid } } as unknown as Canvas)
  return { blood, fluid }
}

describe('wounds and ground contact', () => {
  it('uses the last pose to place blood under a fallen torso and follows its rotation', () => {
    const info: SheetInfo = {
      ways: 1,
      scale: 100,
      shadeScale: 1,
      pages: 1,
      clips: { death: { start: 0, frames: 2 } },
      figures: [0, 0, 0, 10, 30, 0, 0, 0, 0, 0, 100, 50, -1, -0.25],
      shades: [],
    }
    const offset = torsoOffset(info, 0, Math.PI, 1)
    const { blood, fluid } = scene()
    blood.contact(layDown(at, blast, false), offset)
    blood.draw(0.2)
    const [, pool] = fluid.mock.calls.find(([name, d]) => name === 'puddle' && d.stretch! < 2)!
    expect(pool.x).toBeCloseTo(at.x + 0.5)
    expect(pool.z).toBeCloseTo(at.z)
  })

  it('reserves broken bodies for severe impacts and varies the collapse timing', () => {
    const cut = layDown(at, blast, false, 'cleave')
    const char = layDown(at, blast, false, 'char')
    expect(brokenBody(cut)).toBe(true)
    expect(brokenBody(char)).toBe(false)
    expect(brokenBody(layDown(at, { ...blast, cause: 'slug' }, false))).toBe(false)
    expect(fallRate({ ...cut, seed: 0.8 })).not.toBe(fallRate(cut))
    expect(fallRate({ ...cut, fate: 'crush' })).toBeGreaterThan(fallRate({ ...cut, fate: 'drain' }))
  })

  it('drops trail detail before impact effects and clears it after a few seconds', () => {
    const { blood, fluid } = scene()
    const pigment = [0.5, 0.05, 0.04] as const
    for (let i = 0; i < 200; i++) blood.trail(pigment, 5, 1, 5, Math.PI / 2, 0.5)
    expect(blood.count).toBe(160)
    blood.draw(0.1)
    const [name, drop] = fluid.mock.calls[0]!
    expect(name).toBe('puddle')
    expect(drop.spin).toBeCloseTo(-Math.PI / 2)
    blood.draw(5)
    expect(blood.count).toBe(0)
  })

  it.each([12, 30, 60, 144])('stops at a blocked tile and lands once at %i fps', (fps) => {
    const body = layDown(at, blast, false)
    const nav = { isBlocked: (x: number) => x >= 6 }
    let landed = 0
    for (let i = 0; i < fps * 2; i++) {
      if (settle(body, 1 / fps, groundAt, nav)) landed++
      expect(body.x).toBeLessThan(6)
    }
    expect(landed).toBe(1)
    expect(body.y).toBe(body.ground)
    expect(body.airborne).toBe(false)
    expect(body.x).toBeGreaterThan(5)
  })

  it('lets a grounded unit fall before the stain grows at its landing spot', () => {
    const body = layDown(at, { ...blast, cause: 'slug' }, false)
    const nav = { isBlocked: () => false }
    const { blood, fluid } = scene()
    expect(settle(body, 0.025, groundAt, nav)).toBe(false)
    let impactX = 0
    for (let i = 0; i < 60; i++) {
      if (settle(body, 1 / 60, groundAt, nav)) {
        impactX = body.x
        blood.contact(body)
      }
    }
    blood.draw(0.05)
    expect(fluid).toHaveBeenCalledTimes(1)
    const [name, first] = fluid.mock.calls[0]!
    expect(name).toBe('puddle')
    expect(first.x).toBe(impactX)
    expect(first.x).toBeGreaterThan(at.x)
    blood.draw(2)
    const [, later] = fluid.mock.calls[1]!
    expect(later.x).toBe(impactX)
    expect(later.scale).toBeGreaterThan(first.scale)
    expect(later.tint[1]).toBeLessThan(first.tint[1])
  })

  it('sprays from the visible body in the direction of the incoming shot', () => {
    const { blood, fluid } = scene()
    blood.hit(death('linesman', { ...blast, cause: 'slug' }), [3, 2, 5])
    blood.draw(0)
    expect(fluid.mock.calls.every(([, d]) => d.x === 3 && d.y > 2)).toBe(true)
    fluid.mockClear()
    blood.draw(0.1)
    const forward = fluid.mock.calls.filter(([, d]) => d.x > 3)
    expect(forward.length).toBeGreaterThan(fluid.mock.calls.length / 2)
  })

  it('keeps red, yellow-green and turquoise distinct through flight and drying', () => {
    for (const id of ['linesman', 'skitter', 'glaive'] as const) {
      const { blood, fluid } = scene()
      blood.hit(death(id))
      for (const dt of [0.01, 2]) {
        fluid.mockClear()
        blood.draw(dt)
        const effect = fluid.mock.calls.find(([name]) => name === (dt < 1 ? 'drop' : 'puddle'))![1]
        expect(effect.y).toBeGreaterThanOrEqual(1)
        const [r, g, b] = effect.tint
        if (id === 'linesman') expect(r).toBeGreaterThan(3 * Math.max(g, b))
        if (id === 'skitter') expect(Math.min(g, r)).toBeGreaterThan(3 * b)
        if (id === 'glaive') expect(Math.min(g, b)).toBeGreaterThan(2 * r)
      }
    }
  })
  it('spares machinery, glass and burned units and limits particles during a siege', () => {
    const { blood } = scene()
    for (const fate of ['char', 'implode', 'zap', 'melt'] as const) {
      blood.hit(death('skitter'), undefined, fate)
      blood.contact(layDown(at, blast, false, fate))
    }
    blood.hit(death('longlight'))
    blood.hit(death('harrow'))
    blood.hit(death('linesman', { ...blast, cause: 'burn' }))
    expect(blood.count).toBe(0)
    for (let i = 0; i < 100; i++) blood.hit(death('skitter'))
    expect(blood.count).toBe(480)
    blood.draw(40)
    expect(blood.count).toBe(0)
  })
})
