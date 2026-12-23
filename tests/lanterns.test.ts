import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { UNITS } from '@sim/factions'
import { drillWorld } from '@app/proving/drills'
import type { SheetInfo } from '@render/flat/types'
import type { Card, CardBatch } from '@render/flat/cards'
import { Lanterns } from '@render/flat/lanterns'
import mounts from '@render/flat/lamp-mounts.json'
import { WHITE, type Figure } from '@render/flat/painter'

const sheet = (id: string): SheetInfo => JSON.parse(readFileSync('public/art/sprites/' + id + '.json', 'utf8'))
const linesman = sheet('linesman'), longlight = sheet('longlight')

function scene() {
  const lamps = new Lanterns(16)
  const cards: Card[] = []
  const batch = { add: (c: Card) => cards.push({ ...c }) } as unknown as CardBatch
  const pose: Omit<Figure, 'sheet'> = {
    x: 8, y: 1, z: 8, order: 8, ground: 1, scale: 1, heading: 0, spin: 0,
    fade: 1, flash: 0, shade: 1, tint: WHITE, glow: 0, tone: 1, clip: 'idle', frame: 0,
  }
  const { data, width } = lamps.texture.image
  const at = (x: number, z: number, channel = 0) => data![4 * (Math.floor(z * width / 16) * width + Math.floor(x * width / 16)) + channel]
  return { lamps, cards, batch, pose, at }
}

describe('Environment lighting', () => {
  it('restores the painted grove and contact shadows after a blast', () => {
    const { lamps, at } = scene()
    lamps.bake('longshadow', [{ id: 'cap', x: 8, z: 8, scale: 3 }])
    const violet = at(8, 8, 2)
    const shade = at(8, 8, 3)
    expect(violet).toBeGreaterThan(100)
    expect(shade).toBeGreaterThan(100)
    lamps.illuminate({ name: 'boom', frame: 0, order: 0, x: 8, z: 8, y: 0, spin: 0, scale: 1, tint: WHITE, additive: 1, fade: 1, lift: 0 })
    expect(at(8, 8)).toBeGreaterThan(200)
    lamps.begin()
    expect(at(8, 8)).toBe(0)
    expect(at(8, 8, 2)).toBe(violet)
    expect(at(8, 8, 3)).toBe(shade)
  })

  it('cuts the light but retains the footprint when a building loses power', () => {
    const { lamps, at } = scene()
    const landing = drillWorld(3).buildings.find(b => b.def.id === 'landing')!
    const building = { ...landing, x: 8, y: 8, progress: 1, offUntil: 0 }
    lamps.building(building, 1, 1)
    expect(at(8, 9)).toBeGreaterThan(0)
    lamps.begin()
    lamps.building({ ...building, offUntil: 2 }, 1, 1)
    expect(at(8, 9)).toBe(0)
    expect(at(8, 8, 3)).toBeGreaterThan(0)
  })
})

describe('Lamplighter lanterns', () => {
  it('matches every socket to a real frame of its unit', () => {
    const ids = Object.values(UNITS).filter(u => u.faction === 'lamplighter').map(u => u.id)
    expect(Object.keys(mounts).sort()).toEqual(ids.sort())
    for (const [id, paths] of Object.entries(mounts)) {
      const file = id === 'lighthouse' ? 'lighthouse_top' : id
      const { clips } = JSON.parse(readFileSync('public/art/sprites/' + file + '.json', 'utf8'))
      for (const [clip, path] of Object.entries(paths)) {
        expect(path.length, id + ' ' + clip).toBe(3 * clips[clip].frames)
        expect(path.every(Number.isFinite)).toBe(true)
      }
    }
  })

  it('adds only a soft light over the painted lamp and follows shared directions', () => {
    const { lamps, cards, batch, pose } = scene()
    for (const slot of [1, 2, -1, 0]) {
      pose.heading = slot * Math.PI / 12
      lamps.carry(batch, 'linesman', pose, linesman, 0, 0)
    }
    expect(cards).toHaveLength(4)
    expect(cards.every(c => c.additive === 1 && c.glow === 0)).toBe(true)
    expect(cards[0]).toEqual(cards[1])
    expect(cards[2]).toEqual(cards[3])
  })

  it('moves a headlight with the hull and clears its previous footprint', () => {
    const { lamps, cards, batch, pose, at } = scene()
    lamps.carry(batch, 'longlight', pose, longlight, 0, 0)
    expect(cards).toHaveLength(2)
    expect(cards[0].z).not.toBe(cards[1].z)
    expect(at(11, 8)).toBeGreaterThan(150)
    expect(at(5, 8)).toBe(0)
    lamps.begin()
    pose.heading = Math.PI
    lamps.carry(batch, 'longlight', pose, longlight, 0, 0)
    expect(at(11, 8)).toBe(0)
    expect(at(5, 8)).toBeGreaterThan(150)
    lamps.begin()
    expect(at(5, 8)).toBe(0)
  })

  it('keeps overlapping lights bounded, tracks the pack and skips hidden or dead poses', () => {
    const { lamps, cards, batch, pose, at } = scene()
    lamps.carry(batch, 'linesman', pose, linesman, 0, 0)
    const single = at(8, 8)
    expect(single).toBeGreaterThan(100)
    for (let i = 0; i < 130; i++) lamps.carry(batch, 'linesman', pose, linesman, 0, 0)
    expect(at(8, 8)).toEqual(single)
    lamps.carry(batch, 'linesman', { ...pose, clip: 'run' }, linesman, 0, 0)
    expect(cards.at(-1)?.x).not.toBe(cards[0].x)
    lamps.begin()
    lamps.carry(batch, 'linesman', { ...pose, clip: 'death' }, linesman, 0, 0)
    lamps.carry(batch, 'linesman', { ...pose, fade: 0 }, linesman, 0, 0)
    expect(at(8, 8)).toBe(0)
  })
})
