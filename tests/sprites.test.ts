import type { Drill } from '@app/proving/types'
import { existsSync, readFileSync } from 'node:fs'
import { DRILLS, drillWorld, grantUpgrades, LINE, pack, tendPowers, tower } from '@app/proving/drills'
import { collapse, mount, perform, ROLES, swivel, type Actor, type Role, type Shot } from '@render/flat/acting'
import { Bursts } from '@render/flat/bursts'
import { layDown, tumble } from '@render/flat/fallen'
import { openCrate, packCrate, PAGE_SIZE } from '@render/flat/crate'
import { preparePage, squeeze, unsqueeze } from '@render/flat/squeeze'
import type { Level, SheetInfo } from '@render/flat/types'
import { UNITS } from '@sim/factions'
import type { UnitId } from '@sim/types'
import { describe, expect, it } from 'vitest'

const PAGE = 2048
const ROSTER = Object.values(UNITS).filter((u) => u.role !== 'spawn').map((u) => u.id)
const UNIT_SHEETS = ROSTER.filter((id) => id !== 'lighthouse')
const sheet = (name: string): SheetInfo => JSON.parse(readFileSync(`public/art/sprites/${name}.json`, 'utf8')) as SheetInfo
const calm: Actor = { clock: 0, seed: 0, stride: 0, moving: 0, sinceStrike: 9, fighting: false, riding: false, unfolded: 0, flinch: 0, clubs: false, pushing: false }
const play = (name: UnitId, actor: Partial<Actor>): Shot => perform(sheet(name), ROLES[name] as Role, { ...calm, ...actor }, { clip: 'idle', frame: 0 })

const checkRows = (rows: readonly number[], pages: number): void => {
  for (let i = 0; i < rows.length; i += 7) {
    const [page, x, y, w, h] = rows.slice(i, i + 5) as [number, number, number, number, number]
    expect(page).toBeLessThan(pages)
    expect(w * h).toBeGreaterThan(0)
    expect(x + w).toBeLessThanOrEqual(PAGE)
    expect(y + h).toBeLessThanOrEqual(PAGE)
  }
}

describe.each(UNIT_SHEETS)('%s sheet', (name) => {
  const info = sheet(name)

  it('holds a body and a shadow for every direction of every moment', () => {
    const moments = Object.values(info.clips).reduce((sum, c) => sum + c.frames, 0)
    expect(info.figures).toHaveLength(moments * info.ways * 7)
    expect(info.shades).toHaveLength(moments * info.ways * 7)
    checkRows(info.figures, info.pages)
    checkRows(info.shades, info.pages)
  })

  it('ships every page it lists', () => {
    for (let p = 0; p < info.pages; p++) expect(existsSync(`public/art/sprites/${name}_${p}.page`)).toBe(true)
  })

  it('ties the run to distance covered, so feet stay planted at any speed', () => {
    const { stride, scale } = ROLES[name] as Role
    const frames = info.clips.run?.frames ?? 0
    expect(play(name, { moving: 1 }).clip).toBe('run')
    expect(play(name, { moving: 1, stride: (stride * scale) / 2 }).frame).toBeCloseTo(frames / 2)
    expect(play(name, { moving: 1, stride: stride * scale * 3.25 }).frame).toBeCloseTo(frames / 4)
  })

  it('finishes one attack before the next can start', () => {
    const { weapon } = UNITS[name]
    if (weapon) expect((ROLES[name] as Role).attackSpan).toBeLessThan(weapon.cooldown + weapon.windup)
  })

  it('stays down once dead', () => {
    const role = ROLES[name] as Role
    const last = (info.clips.death?.frames ?? 0) - 1
    expect(Math.floor(collapse(info, role, 0))).toBe(0)
    expect(Math.floor(collapse(info, role, role.deathSpan * 9))).toBe(last)
  })
})

describe('acting', () => {
  it('lifts everything that flies off the ground, and nothing else', () => {
    for (const id of ROSTER) expect((ROLES[id] as Role).lift > 0, id).toBe(UNITS[id].air)
  })

  it('keeps healers busy while they work, and a Dustrunner rolling while it shoots', () => {
    for (const id of ['corpsman', 'dirge', 'caller'] as const) expect(play(id, { fighting: true }).clip, id).toBe('attack')
    expect(play('dustrunner', { moving: 1, sinceStrike: 0.05 }).clip).toBe('run')
    expect(play('dustrunner', { sinceStrike: 0.05 }).clip).toBe('attack')
  })

  it('recovers through upright frames and keeps metal out of the fall animation', () => {
    expect(play('linesman', { flinch: 0.15 })).toEqual({ clip: 'death', frame: 1 })
    expect(play('linesman', { flinch: 0.03 })).toEqual({ clip: 'death', frame: 0 })
    expect(play('linesman', { flinch: 0 }).clip).toBe('idle')
    expect(play('longlight', { flinch: 0.15 }).clip).toBe('idle')
  })

  it('unfolds a Bulwark step by step', () => {
    const last = (sheet('bulwark').clips.special?.frames ?? 0) - 1
    expect(play('bulwark', { unfolded: 0.01 }).clip).toBe('special')
    expect(Math.floor(play('bulwark', { unfolded: 1 }).frame)).toBe(last)
    expect(play('bulwark', {}).clip).toBe('idle')
  })

  it('keeps a Linesman on aim between shots, and lets a Skitter rest', () => {
    const steady = play('linesman', { fighting: true })
    expect(steady).toEqual({ clip: 'attack', frame: (sheet('linesman').clips.attack?.frames ?? 0) - 1 })
    expect(play('linesman', {}).clip).toBe('idle')
    expect(play('skitter', { fighting: true }).clip).toBe('idle')
  })

  it('breaks off a bite to chase', () => {
    expect(play('skitter', { moving: 1, sinceStrike: 0.4 }).clip).toBe('run')
  })
})

describe('texture compression', () => {
  const side = 32
  const smooth = new Uint8Array(side * side * 4)
  for (let i = 0; i < side * side; i++) smooth.set([40 + (i % side) * 5, 30 + Math.floor(i / side) * 4, 90, Math.min(255, (i % side) * 9)], i * 4)

  it('keeps colour and edges close to the original at a quarter of the size', () => {
    const packed = squeeze({ data: smooth, width: side, height: side }, true)
    expect(packed.data).toHaveLength(smooth.length / 4)
    const back = unsqueeze(packed, true).data
    const worst = smooth.reduce((most, v, i) => Math.max(most, Math.abs(v - (back[i] as number))), 0)
    expect(worst).toBeLessThan(16)
  })

  it('gets a stored page back exactly as it went in', () => {
    const noisy = new Uint8Array(PAGE_SIZE * PAGE_SIZE * 4).map((_, i) => (i * 2654435761) >>> 24)
    const level = { data: noisy, width: PAGE_SIZE, height: PAGE_SIZE }
    const page = preparePage(level, level, true)
    const back = openCrate(packCrate(page), true)
    const same = (a: Level[], b: Level[]): boolean => a.length === b.length && a.every((l, i) => l.width === b[i]?.width && Buffer.compare(l.data, b[i]?.data as Uint8Array) === 0)
    expect(same(page.colour, back.colour) && same(page.marks, back.marks)).toBe(true)
  })

  it('prepares three sizes of colour with transparency and half-size marks', () => {
    const mask = new Uint8Array(smooth.length).fill(200)
    const page = preparePage({ data: smooth, width: side, height: side }, { data: mask, width: side, height: side }, false)
    expect(page.colour.map((l) => l.width)).toEqual([32, 16, 8])
    expect(page.marks.map((l) => l.width)).toEqual([16, 8, 4])
    expect(page.colour[0]?.data[3]).toBe(200)
  })
})

describe('Lighthouse sprites', () => {
  const role = ROLES.lighthouse as Role

  it('ships a crawler and a separate top that can fire and fall together', () => {
    for (const name of ['lighthouse', 'lighthouse_top']) {
      const info = sheet(name)
      checkRows(info.figures, info.pages)
      checkRows(info.shades, info.pages)
      expect(info.clips.death?.frames).toBeGreaterThan(5)
      for (let p = 0; p < info.pages; p++) expect(existsSync(`public/art/sprites/${name}_${p}.page`)).toBe(true)
    }
    expect(sheet('lighthouse').clips.run?.frames).toBeGreaterThan(0)
    expect(sheet('lighthouse_top').clips.attack?.frames).toBeGreaterThan(0)
  })

  it('turns no faster than it should, and takes the short way round', () => {
    expect(swivel(0, 1, 0.2)).toBeCloseTo(0.2)
    expect(swivel(3, -3, 1)).toBeCloseTo(3 + (Math.PI * 2 - 6))
  })

  it('puts the two muzzles on either side of the barrel line', () => {
    const [left, right] = (role.works?.muzzles ?? []).map((m) => mount(m, 0, 1))
    expect(left?.x).toBeCloseTo(right?.x ?? 0)
    expect((left?.z ?? 0) * (right?.z ?? 0)).toBeLessThan(0)
  })
})

describe('battle effects', () => {
  const spot = { name: 'dust', x: 0, y: 0, z: 0, span: 1, scale: 1 } as const

  it('drops small detail before shots, hits and explosions when it gets busy', () => {
    const bursts = new Bursts()
    for (let i = 0; i < 400; i++) {
      bursts.add({ ...spot, priority: 'detail' })
      bursts.add(spot)
    }
    expect(bursts.count).toBe(bursts.detailLimit + 400)
  })

  it('throws bodies away from a blast, lands them, and leaves machines where they stood', () => {
    const at = { id: 'skitter', x: 5, y: 1, z: 5, facing: 0, aim: 0, tint: [1, 1, 1], seed: 0.4, ground: 1 } as const
    const blast = { cause: 'shell', fromX: 4, fromY: 5 } as const
    const body = layDown(at, blast, false)
    let landings = 0
    for (let i = 0; i < 120; i++) if (tumble(body, 1 / 60, () => 1)) landings++
    expect(landings).toBe(1)
    expect(body.x).toBeGreaterThan(5.5)
    expect(body.y).toBe(1)
    expect(layDown(at, blast, true).vy).toBe(0)
  })
})

describe('proving ground', () => {
  it('lets the lamp decide the siege', () => {
    const siege = DRILLS.find((d) => d.id === 'siege')
    const fight = (lamp: boolean): boolean => {
      const world = drillWorld(3)
      siege?.setup(world)
      grantUpgrades(world, siege as Drill, true)
      while (world.time < 40 && !siege?.finished(world)) {
        if (lamp) tendPowers(world)
        world.step()
      }
      return tower(world) !== null
    }
    expect(fight(true)).toBe(true)
    expect(fight(false)).toBe(false)
  })

  it.each(DRILLS)('runs the $name drill in the real simulation', (drill) => {
    const world = drillWorld(3, drill.sides)
    drill.setup(world)
    const start = pack(world).map((u) => ({ id: u.id, x: u.x, y: u.y, hp: u.hp }))
    for (let i = 0; i < 100; i++) world.step()
    expect(world.winner).toBeNull()
    const now = new Map(pack(world).map((u) => [u.id, u]))
    const changed = start.some((s) => {
      const u = now.get(s.id)
      return u && (drill.id === 'rest' ? u.hp > s.hp : Math.hypot(u.x - s.x, u.y - s.y) > 1)
    })
    expect(changed).toBe(true)
  })

  it('makes the hunt a real contest, with losses on both sides', () => {
    const world = drillWorld(3)
    const hunt = DRILLS.find((d) => d.id === 'hunt')
    hunt?.setup(world)
    const skitters = pack(world).length
    const line = (): number => world.units.filter((u) => u.owner === LINE && u.def.id === 'linesman' && !u.dead).length
    const linesmen = line()
    for (let i = 0; i < 400 && !hunt?.finished(world); i++) world.step()
    expect(pack(world).length).toBeLessThan(skitters)
    expect(line()).toBeLessThan(linesmen)
  })
})
