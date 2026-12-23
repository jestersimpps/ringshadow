import type { GameMap, MapBuilder } from '@sim/map'

// One bank, rotated through 180 degrees by MapBuilder. The west army leaves
// its hill facing a fork. Turning south covers its first mine but gives up
// the crest. Turning north cuts off the other player's approach to the ford.
export function spillway(b: MapBuilder): GameMap {
  b.ridge(5, 65, 5, 80, 14, 2, 0.6)
    .ridge(16, 69, 17, 74, 15, 2, 0.55)
    .terrace(25, 68, 14, 16, 2)
    .ramp(29, 68, 38, 68, 10, 2, 1)
    // Broken headland. A raiding party can slip behind the orchard outpost.
    .ridge(3, 49, 18, 45, 3.8)
    .ridge(28, 48, 34, 41, 3.4)
    .ridge(3, 10, 16, 8, 5.2)
    .ridge(23, 5, 25, 16, 3.1)
    .blob(24, 28, 2.4, 3.1, 0.5)
    // The intake shields the natural from a direct push down the bank.
    .ridge(46, 75, 43, 84, 3.1)
    .ridge(4, 97, 16, 109, 6)
    .ridge(16, 112, 36, 118, 7)
    .blob(47, 110, 4.7, 3.1)
    .ridge(6, 88, 14, 88, 2.9)
    // Cut a continuous river first. Only the two fords and the dam survive.
    .ridge(60, -3, 60, 59, 7, 0, 1.4)
    .ridge(62, 31, 57, 43, 9.5, 0, 1.4)
    .blob(60, 5, 10, 0, 1)
    .ridge(48, 20, 72, 20, 5, 1, 0.7)
    .terrace(60, 60, 38, 16, 2)
    .ramp(37, 60, 46, 60, 12, 1, 2)
    .terrace(60, 53, 14, 4, 3.1)
    .base(16.5, 71.5, Math.PI, { main: true, vents: 2, amount: 1300 })
    .base(33.5, 91.5, Math.PI * 0.43, { ventSide: 1 })
    .base(14.5, 31.5, Math.PI * 1.08)
    .base(40.5, 18.5, -Math.PI * 0.5, { vents: 2, amount: 1500 })

  const map = b.build()
  for (let i = 0; i < map.heights.length; i++) {
    if (map.heights[i] === 0) map.blocked[i] = 1
    // Keep all three crossings free of static walls.
    if (map.blocked[i] || Math.abs((i % map.size) + 0.5 - 60) < 10) map.buildable[i] = 0
  }
  return map
}
