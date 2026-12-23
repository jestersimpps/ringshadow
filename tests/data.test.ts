import { describe, expect, it } from 'vitest'
import { ABILITIES, BUILDINGS, FACTION_IDS, FACTIONS, UNITS, UPGRADES } from '@sim/factions'

describe.each(FACTION_IDS)('faction %s', (id) => {
  const f = FACTIONS[id]
  const buildings = Object.values(f.buildings).map((b) => BUILDINGS[b])

  it('can train every unit and research every upgrade it lists', () => {
    const trains = new Set(buildings.flatMap((b) => b.trains))
    const researches = new Set(buildings.flatMap((b) => b.researches))
    for (const u of Object.values(f.units)) expect(trains.has(u), u).toBe(true)
    for (const u of f.upgrades) expect(researches.has(u), u).toBe(true)
  })

  it('has a tech tree with no dead ends', () => {
    const owned = new Set([f.buildings.hq])
    for (let pass = 0; pass < 8; pass++) for (const b of buildings) if (b.requires.every((r) => owned.has(r))) owned.add(b.id)
    for (const b of buildings) expect(owned.has(b.id), b.id).toBe(true)
    for (const u of Object.values(f.units)) for (const r of UNITS[u].requires) expect(owned.has(r), `${u} needs ${r}`).toBe(true)
  })

  it('never needs more than twelve command slots', () => {
    for (const b of buildings) expect(b.trains.length + b.researches.length, b.id).toBeLessThanOrEqual(8)
  })
})

it('keeps abilities and upgrades wired to real owners', () => {
  for (const u of Object.values(UNITS)) if (u.ability) expect(ABILITIES[u.ability]).toBeDefined()
  for (const u of Object.values(UPGRADES)) if (u.requires) expect(UPGRADES[u.requires].faction).toBe(u.faction)
})
