import { describe, expect, it } from 'vitest'
import { ROLES } from '@render/flat/acting'
import type { Blood } from '@render/flat/blood'
import type { Canvas } from '@render/flat/canvas'
import type { Effect } from '@render/flat/painter'
import { Tread, type Tracks } from '@render/flat/tread'
import { UNITS } from '@sim/factions'
import type { Unit, UnitId } from '@sim/types'

const VEHICLES = (Object.keys(ROLES) as UnitId[]).filter((id) => ROLES[id]?.gait === 'roll')
const BAR = 0.64

const driven = (id: UnitId, seconds: number): Effect[] => {
  const laid: Effect[] = []
  const scene = { clock: 0, world: { units: [], time: 0 }, painter: { effect: (e: Effect) => laid.push({ ...e }) }, bursts: { add: () => undefined }, inView: () => true }
  const tread = new Tread(scene as unknown as Canvas, {} as Blood)
  const tracks: Tracks = { phase: -1, rolled: 0, beat: 0 }
  const step = UNITS[id].speed / 60
  for (let i = 0; i * step < 12; i++) {
    const turn = Math.min(Math.PI / 2, (i * step) / 5)
    tread.roll({ def: UNITS[id] } as unknown as Unit, ROLES[id]!, tracks, step, { x: 5 * Math.sin(turn), y: 0, z: 5 - 5 * Math.cos(turn) + Math.max(0, i * step - 5 * (Math.PI / 2)), heading: turn })
  }
  scene.clock = seconds
  tread.draw()
  return laid
}

describe('vehicle tracks', () => {
  it('covers every vehicle that rolls', () => {
    expect([...VEHICLES].sort()).toEqual(['bulwark', 'dustrunner', 'lighthouse', 'longlight'])
  })

  it.each(VEHICLES)('%s leaves an unbroken trail through a turn', (id) => {
    const ruts = driven(id, 1)
    const reach = (e: Effect): number => (BAR * e.scale * (e.stretch ?? 1)) / 2
    expect(ruts.length).toBeGreaterThan(20)
    for (const rut of ruts) {
      const joined = ruts.filter((other) => other !== rut && Math.hypot(other.x - rut.x, other.z - rut.z) <= reach(rut) + reach(other) + 0.02)
      expect(joined.length, `${id} at ${rut.x.toFixed(1)}, ${rut.z.toFixed(1)}`).toBeGreaterThan(0)
    }
  })

  it('stays visible for a while and is gone in the end', () => {
    expect(driven('lighthouse', 12).every((e) => e.fade > 0.9)).toBe(true)
    expect(driven('lighthouse', 30)).toHaveLength(0)
  })
})
