import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { clipOf, turned } from '@render/flat/buildings'
import { muzzleOf } from '@render/flat/turrets'
import { BUILDINGS } from '@sim/factions'
import type { Building, BuildingId } from '@sim/types'

const SHEETS = 'public/art/sprites'
const book = JSON.parse(readFileSync(`${SHEETS}/sites.json`, 'utf8')) as { pages: number; sheets: Record<string, { figures: number[]; shades: number[]; scale: number; clips: Record<string, { start: number; frames: number }> }> }
const STRIDE = 7
const ids = Object.keys(BUILDINGS) as BuildingId[]
const site = (over: Partial<Building>): Building => ({ progress: 1, queue: [], offUntil: 0, ...over }) as Building

describe('building sprites', () => {
  it.each(ids)('%s can be built, stands, works and falls', (id) => {
    const sheet = book.sheets[id]
    expect(sheet, id).toBeDefined()
    for (const clip of ['idle', 'work', 'build', 'death']) expect(sheet!.clips[clip]?.frames, `${id} ${clip}`).toBeGreaterThan(5)
    const frames = Math.max(...Object.values(sheet!.clips).map((c) => c.start + c.frames))
    expect(sheet!.figures).toHaveLength(frames * STRIDE)
    expect(sheet!.shades).toHaveLength(frames * STRIDE)
  })

  it.each(ids)('%s stays close to the ground it occupies', (id) => {
    const sheet = book.sheets[id]!
    const [, , , w, , left, low] = sheet.figures.slice(sheet.clips.idle!.start * STRIDE)
    const { size } = BUILDINGS[id]
    expect(w! / sheet.scale, id).toBeLessThan(size * 1.25)
    expect(Math.abs(left! + w! / sheet.scale / 2), id).toBeLessThan(size * 0.12)
    expect(low!, id).toBeGreaterThan(-size * 0.55)
    expect(low!, id).toBeLessThan(0)
  })

  it('has every page it refers to', () => {
    for (let page = 0; page < book.pages; page++) expect(existsSync(`${SHEETS}/sites_${page}.page`), String(page)).toBe(true)
  })
})

describe('what a building shows', () => {
  it('rises, rests, works, and stops working when it is shut down', () => {
    const job = [{}] as Building['queue']
    expect(clipOf(site({ progress: 0.4, queue: job }), 5)).toBe('build')
    expect(clipOf(site({}), 5)).toBe('idle')
    expect(clipOf(site({ queue: job }), 5)).toBe('work')
    expect(clipOf(site({ queue: job, offUntil: 9 }), 5)).toBe('idle')
  })

  it('turns a gun the short way round and never too fast', () => {
    expect(turned(3, -3, 0.1)).toBeCloseTo(3.1)
    expect(turned(-3, 3, 0.1)).toBeCloseTo(-3.1)
    expect(turned(0, 0.05, 0.1)).toBeCloseTo(0.05)
  })
})

describe('turrets', () => {
  const turrets = ids.filter((id) => BUILDINGS[id].weapon)

  it.each(turrets)('%s has a head for eight directions that can fire', (id) => {
    const head = book.sheets[`${id}_top`]
    expect(head, id).toBeDefined()
    expect(head!.clips.idle?.frames, id).toBeGreaterThan(0)
    expect(head!.clips.attack?.frames, id).toBeGreaterThan(1)
  })

  it.each(turrets)('%s fires from the side that faces its target', (id) => {
    const right = muzzleOf(id, 10, 0, 10, 0)!
    const left = muzzleOf(id, 10, 0, 10, Math.PI)!
    expect(right[0], id).toBeGreaterThan(left[0])
    expect(right[1], id).toBeGreaterThan(1)
    expect(right[1], id).toBeCloseTo(left[1])
  })
})
