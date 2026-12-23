import { describe, expect, it } from 'vitest'
import { loadMap } from '@sim/map'
import { NavGrid } from '@sim/nav'

const map = loadMap('spillway')
const crossings = [20, 60, 100]

describe('The Spillway', () => {
  it('mirrors cliffs, water and construction space across the two banks', () => {
    for (const tiles of [map.heights, map.blocked, map.buildable]) {
      expect(tiles.every((value, i) => value === tiles[tiles.length - i - 1])).toBe(true)
    }
    for (const node of map.nodes) {
      expect(map.nodes.some((n) => n.x === map.size - node.x && n.y === map.size - node.y && n.amount === node.amount)).toBe(true)
    }
  })

  it.each([false, true])('preserves three independent crossings (large units %s)', (wide) => {
    const [west, east] = map.starts
    const length = (open: number) => {
      const nav = new NavGrid(map)
      for (const z of crossings) if (open !== z) nav.setRect(60, z, 18, 1)
      const route = nav.field(east.x, east.y, 0, wide)
      return nav.reachable(route, west.x, west.y) ? nav.distance(route, west.x, west.y) : Infinity
    }
    expect(length(0)).toBe(Infinity)
    expect(length(20)).toBeLessThan(Infinity)
    expect(length(20)).toBe(length(100))
    expect(length(60)).toBeLessThan(length(20))
  })
})
