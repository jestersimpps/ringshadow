import type { GameMap } from '@sim/map'
import type { Prop } from './scenery'

// Let the jungle grow around the works. Leave open water and both roads
// clear. The buildings sit on actual impassable piers and rocky outcrops.
export function dressSpillway(map: GameMap, growth: Prop[], rootWidth: (id: string) => number): Prop[] {
  const scenery: Prop[] = []
  function put(id: string, x: number, z: number, scale: number) {
    scenery.push({ id, x, z, scale, radius: scale * rootWidth(id), opacity: 1 })
  }
  for (const bank of [0, 1]) {
    const place = (id: string, x: number, z: number, scale: number) => put(id, bank ? 120 - x : x, bank ? 120 - z : z, scale)
    // Keep the downstream lip low enough to see attackers on the deck.
    place('pumphall', 56.4, 53, 4.7)
    place('cisterns', 60.6, 53, 3.8)
    place('boiler', 63, 54, 1.3)
    place('pipes', 58.8, 54.2, 1.7)
    place('buoylamp', 66, 53.8, 1.45)
    // A stranded launch below the two signal lights at each crossing.
    place('rowboats', 56, 27.5, 2.4)
    place('buoylamp', 55.5, 26, 1.35)
    place('buoylamp', 64, 13.4, 1.35)
    place('springrock', 65, 27.8, 3.3)
    // Waterworks, orchard ruins and an abandoned railhead. Architecture
    // differs between banks, while all collision masks remain identical.
    place(bank ? 'glasshouse' : 'gatehouse', 12, 47, 4.5)
    place('fig', 8.4, 48.5, 4.8)
    place('bellshrine', 24, 28, 3.6)
    place(bank ? 'signalmast' : 'clocktower', 31, 45, 3.9)
    place('boiler', 29.5, 46.6, 1.25)
    place('engine', 44, 81, 4.1)
    place('boiler', 45.7, 79, 1.6)
    place('cablepole', 46, 76, 2.2)
    place('gaslamp', 43.1, 83, 1.3)
    place('tramcar', 12, 88, 2.9)
    place('railpile', 10, 88.8, 1.7)
    place(bank ? 'cranehomes' : 'tramstop', 16, 109, 5.2)
    place('filterheap', 18.4, 110, 1.9)
    place('bellwood', 47, 110, 5.2)
    place('lanternfruit', 48, 112, 1.75)
  }
  return scenery.concat(
    growth.filter((p) => {
      const side = Math.abs(p.x - 60),
        along = Math.abs(p.z - 60)
      if (side < 23 && along < 8) return false
      if (side < 15 && Math.abs(along - 40) < 7) return false
      if (side < 14 && p.z >= 0 && p.z < map.size && map.heights[Math.floor(p.z) * map.size + Math.floor(p.x)] === 0) return false
      return !scenery.some((s) => Math.hypot(s.x - p.x, s.z - p.z) < (p.scale + s.scale) * 0.41)
    }),
  )
}
