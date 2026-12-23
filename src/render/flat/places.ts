import type { District, MapId } from '@sim/map'

export type Species = Readonly<Record<string, number>>

// Where an object belongs: relics stay near the painted landmark, low things lie on the
// deepest ground, wall things gather at the foot of cliffs and houses, open things do not.
export type Habitat = 'relic' | 'low' | 'wall' | 'open'

export interface Place {
  giants: Species
  small: Species
  flat: Species
}

export interface Row {
  tall: readonly string[]
  front: readonly string[]
}

// Every number is the usual width of the object in tiles. Neighbours in a list grow side by side on the map.
export const PLACES: Record<MapId, Place> = {
  longshadow: {
    giants: { lace: 3.6, bellwood: 4.2, coilroot: 3.8, shelfcap: 3, cap: 3.1, podgrove: 2.8, spire: 3, brokenlens: 3.2, starpillar: 2.9 },
    small: { fern: 1.1, lanternfruit: 1.1, mothwood: 1.3, sporecups: 0.9, plumfern: 1.1, violetreed: 1.1, thornvine: 1.2, slate: 1.2, brassarc: 1.3 },
    flat: { glowmoss: 1.3, stillpool: 1.8, orbitslab: 1.7 },
  },
  glasscanyon: {
    giants: { palm: 3.2, jungle: 3.3, bamboo: 3.1, fig: 4.3, fallentrunk: 4.2, crag: 3.6, springrock: 3.1, glassfan: 3.2, gatehouse: 3.7, arch: 3.2 },
    small: { flowers: 1.1, bigleaf: 1.3, orchids: 0.9, treefern: 1.4, pitcher: 1, mossrock: 1.1, glassbits: 0.9, valve: 1, chainlink: 1.4 },
    flat: { leafdrift: 1.5, redroots: 1.9, lilypool: 1.9, fusedsand: 2 },
  },
  trivium: {
    giants: { foundry: 4.4, factory: 4.2, gasholder: 4, viaduct: 4.6, tenement: 3.9, arcade: 4, glasshouse: 4.3, engine: 3.9, clocktower: 3.6 },
    small: { coalcart: 1.2, gearheap: 1.3, boiler: 1.4, pipes: 1.4, barrels: 1.1, railpile: 1.4, rubble: 1.3, handcart: 1.2, fence: 1.4, gaslamp: 1.1, statue: 1.5 },
    flat: { sootdrift: 1.8, brickscatter: 1.5, potholes: 1.5, ironcover: 0.9 },
  },
  spillway: {
    giants: { palm: 3.8, bamboo: 3.3, fig: 4.5, jungle: 3.9, glassfan: 3.3, crag: 3.6, fallentrunk: 3.8, springrock: 3.6 },
    small: { flowers: 1.15, mossrock: 1.3, bigleaf: 1.5, orchids: 1, pitcher: 1.1, treefern: 1.4, lanternfruit: 1.2 },
    flat: { leafdrift: 1.5, redroots: 1.8, oilstain: 1.1, pavecrack: 1.7 },
  },
  lowwater: {
    giants: { boxflats: 4.4, canalrow: 4.9, hulltower: 4.6, netloft: 4.2, bathhouse: 4.6, tramstop: 4.6, cranehomes: 4.2, ferrymarket: 5, cisterns: 4, pumphall: 5, signalmast: 3.4, bellshrine: 3.2 },
    small: {
      stall: 1.5, soupcart: 1.2, buoylamp: 1.1, tramcar: 2.1, cablepole: 1.6, anchorheap: 1.5, kiosks: 1.2, filterheap: 1.2, bollards: 1.2, rowboats: 1.5, barricade: 1.6,
      deadcar: 1.5, ropecoil: 0.8, crateshards: 1.1, papers: 0.8, floats: 0.8, brickspill: 1.1, plates: 1.2, weeds: 0.9,
    },
    flat: { oilstain: 1.7, wavecover: 0.8, siltdrift: 2.3, pavecrack: 2.1, tilespill: 1.5, fadedring: 1.7, cablesnake: 2.2, netscrap: 1.4, longgrate: 1.5, raindish: 1.6 },
  },
}

const HABITATS: Readonly<Record<string, Habitat>> = {
  brokenlens: 'relic', starpillar: 'relic', brassarc: 'relic', orbitslab: 'relic', gatehouse: 'relic', arch: 'relic', valve: 'relic', chainlink: 'relic', engine: 'relic', clocktower: 'relic', statue: 'relic',
  stillpool: 'low', lilypool: 'low', fusedsand: 'low', potholes: 'low', siltdrift: 'low', netscrap: 'low',
  redroots: 'wall', glowmoss: 'wall', leafdrift: 'wall', sootdrift: 'wall', brickscatter: 'wall', oilstain: 'wall', tilespill: 'wall', cablesnake: 'wall', longgrate: 'wall',
}
export const habitatOf = (id: string): Habitat => HABITATS[id] ?? 'open'

// Every district is built for its work. Tall things fill the block from west to east; the front row faces the street.
export const DISTRICTS: Record<District, Row> = {
  warehouses: { tall: ['netloft', 'boxflats', 'netloft', 'cisterns', 'netloft', 'boxflats'], front: ['bollards', 'crateshards', 'buoylamp', 'plates', 'ropecoil', 'deadcar', 'buoylamp', 'anchorheap'] },
  quay: { tall: ['netloft', 'bathhouse', 'canalrow', 'boxflats'], front: ['buoylamp', 'bollards', 'floats', 'soupcart', 'ropecoil', 'buoylamp', 'anchorheap', 'crateshards'] },
  works: { tall: ['cisterns', 'pumphall', 'cisterns', 'boxflats', 'pumphall', 'netloft', 'cisterns', 'boxflats'], front: ['filterheap', 'buoylamp', 'plates', 'cablepole', 'barricade', 'buoylamp', 'deadcar', 'brickspill'] },
  homes: { tall: ['hulltower', 'boxflats', 'canalrow', 'bathhouse', 'boxflats', 'canalrow', 'hulltower', 'boxflats'], front: ['buoylamp', 'papers', 'kiosks', 'weeds', 'deadcar', 'buoylamp', 'brickspill', 'cablepole'] },
  market: { tall: ['canalrow', 'boxflats', 'canalrow', 'canalrow', 'ferrymarket', 'tramstop', 'canalrow'], front: ['stall', 'buoylamp', 'soupcart', 'stall', 'kiosks', 'stall', 'buoylamp', 'stall'] },
  crane: { tall: ['cranehomes'], front: [] },
  shrine: { tall: ['bellshrine'], front: [] },
  signal: { tall: ['signalmast'], front: [] },
  boats: { tall: ['rowboats', 'anchorheap'], front: [] },
}
export const SKYLINE = ['boxflats', 'canalrow', 'hulltower', 'canalrow', 'netloft', 'boxflats', 'cisterns', 'canalrow']

export const FLAT = new Set(Object.values(PLACES).flatMap((p) => Object.keys(p.flat)))
export const GIANTS = new Set(Object.values(PLACES).flatMap((p) => Object.keys(p.giants)))

export type Spill = 'warm' | 'cool' | 'violet'

export const SPILL: Readonly<Record<string, readonly [Spill, number]>> = {
  hulltower: ['warm', 120], canalrow: ['warm', 140], bathhouse: ['warm', 120], cranehomes: ['warm', 120], ferrymarket: ['warm', 170], cisterns: ['cool', 40],
  boxflats: ['warm', 120], signalmast: ['warm', 170], pumphall: ['warm', 80], bellshrine: ['warm', 180], tramstop: ['warm', 90], netloft: ['warm', 110],
  stall: ['warm', 150], soupcart: ['warm', 150], buoylamp: ['warm', 214], kiosks: ['warm', 120],
  bellwood: ['cool', 158], shelfcap: ['violet', 128], brokenlens: ['cool', 122], podgrove: ['cool', 136], lanternfruit: ['cool', 112], sporecups: ['cool', 74],
  glassfan: ['warm', 84], springrock: ['cool', 66],
  gaslamp: ['warm', 208], foundry: ['warm', 222], engine: ['warm', 148], arcade: ['warm', 96], glasshouse: ['cool', 58],
}
