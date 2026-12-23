import type { GameMap, MapBuilder } from '@sim/map'

// One bank of the port, turned through 180 degrees for the other player.
// Main Street runs from the base gate to the signal tower. Two avenues cross it
// and lead straight down the slipways into the dry canal.
export const lowwater = (b: MapBuilder): GameMap =>
  b
    // The walled harbour terrace, the canal, its two dead-end docks and the turning basin.
    .terrace(19, 89, 30, 30, 2)
    .terrace(21, 54, 40, 12, 0)
    .terrace(14, 54, 24, 20, 0)
    .blob(54, 54, 17, 0, 0)
    .ramp(33, 84, 43, 84, 8, 2, 1)
    .ramp(33, 67, 33, 58, 8, 1, 0)
    .ramp(62, 77, 62, 67, 8, 1, 0)
    .ramp(84, 67, 84, 60, 8, 1, 0)
    // Between the canal and Main Street: working blocks with a quay road in front.
    .block(15, 69, 22, 4, 'warehouses')
    .block(51, 77, 12, 6, 'quay')
    .block(73, 75, 12, 10, 'works')
    .block(96, 75, 14, 10, 'homes')
    .block(74, 64, 4, 2, 'crane')
    .block(43, 73, 2, 2, 'shrine')
    // South of Main Street: the market row, an alley, then the bathhouse and flats.
    .block(72, 91, 16, 6, 'market')
    .block(72, 101, 16, 6, 'homes')
    .block(37, 97, 4, 14, 'homes')
    .block(102, 85, 2, 2, 'signal')
    // Boats left where the water never came.
    .block(30, 50, 4, 2, 'boats')
    .block(20, 61, 4, 2, 'boats')
    .base(18, 90, Math.PI * 0.75, { main: true, vents: 2, amount: 1300 })
    .base(51, 94, Math.PI * 0.5)
    .base(13, 54, Math.PI)
    .base(92, 95, Math.PI * 0.25)
    .base(54.5, 54.5, 0, { center: true, amount: 700 })
    .build()
