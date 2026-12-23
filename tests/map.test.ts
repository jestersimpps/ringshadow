import { describe, expect, it } from 'vitest'
import { BUILDINGS, FACTIONS } from '@sim/factions'
import { MAP_INFO, type MapId } from '@sim/map'
import { canPlace } from '@sim/placement'
import type { World } from '@sim/world'
import { createWorld } from './helpers'

const lineup = (id: MapId): World => createWorld(MAP_INFO[id].players === 3 ? ['lamplighter', 'gloam', 'keth'] : ['lamplighter', 'keth'], id)

const reachable = (world: World, x: number, y: number): Uint8Array => {
  const { size } = world.map
  const seen = new Uint8Array(size * size)
  const start = world.nav.nearestFree(x, y) ?? { x, y }
  const stack = [world.tile(start.x, start.y)]
  seen[stack[0] as number] = 1
  while (stack.length) {
    const i = stack.pop() as number
    const tx = i % size
    for (const n of [tx > 0 ? i - 1 : -1, tx < size - 1 ? i + 1 : -1, i - size, i + size]) {
      if (n < 0 || n >= size * size || seen[n] || world.nav.blocked[n]) continue
      seen[n] = 1
      stack.push(n)
    }
  }
  return seen
}

describe.each(Object.keys(MAP_INFO) as MapId[])('map %s', (id) => {
  const world = lineup(id)
  const seen = reachable(world, world.player(0).startX, world.player(0).startY)
  const touches = (x: number, y: number, r: number): boolean => {
    const at = world.nav.nearestFree(x, y, r)
    return at !== null && seen[world.tile(at.x, at.y)] === 1
  }

  it('connects every base, ore and bloom by ground', () => {
    for (const b of world.map.bases) expect(touches(b.x, b.y, 5), `base ${b.x},${b.y}`).toBe(true)
    for (const n of world.nodes) expect(touches(n.x, n.y, 4), `ore ${n.x},${n.y}`).toBe(true)
    for (const v of world.vents) expect(touches(v.x, v.y, 3), `bloom ${v.x},${v.y}`).toBe(true)
  })

  it('has room for a headquarters at every open base', () => {
    const p = world.player(0)
    p.explored.fill(1)
    const hq = FACTIONS[p.faction].buildings.hq
    for (const b of world.map.bases.filter((s) => s.start < 0)) expect(canPlace(world, p, hq, b.x, b.y), `base ${b.x},${b.y}`).toBe(true)
  })

  it('accepts a collector on every bloom', () => {
    const p = world.player(0)
    p.explored.fill(1)
    const collector = FACTIONS[p.faction].buildings.collector
    expect(BUILDINGS[collector].onVent).toBe(true)
    for (const v of world.vents) expect(canPlace(world, p, collector, v.x, v.y), `bloom ${v.x},${v.y}`).toBe(true)
  })

  it('gives each player the same ore near home', () => {
    const ore = world.players.map((p) => world.nodes.filter((n) => Math.hypot(n.x - p.startX, n.y - p.startY) < 12).reduce((s, n) => s + n.amount, 0))
    expect(Math.max(...ore) - Math.min(...ore)).toBeLessThanOrEqual(Math.max(...ore) * 0.02)
  })
})
