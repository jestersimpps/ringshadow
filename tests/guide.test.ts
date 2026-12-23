import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { GUIDE_BUILDINGS } from '@guide/buildings'
import { buildingClips, unitClips } from '@guide/clips'
import { FIELDS } from '@guide/fields'
import { ALL_UNITS, duelScore, findUnit, isPlayable, ROSTER } from '@guide/roster'
import { stillUrl } from '@guide/stills'
import { BUILDINGS, FACTION_IDS, UNITS, UPGRADES } from '@sim/factions'
import { MAP_INFO } from '@sim/map'

describe('field guide', () => {
  it('covers every playable unit once, under the name the game uses', () => {
    expect(new Set(ALL_UNITS.map((u) => u.id)).size).toBe(ALL_UNITS.length)
    for (const def of Object.values(UNITS).filter((u) => u.role !== 'spawn')) {
      const entry = findUnit(def.id)
      expect(entry?.name, def.id).toBe(def.name)
      expect(entry?.faction, def.id).toBe(def.faction)
    }
    for (const id of FACTION_IDS) expect(ROSTER[id]).toHaveLength(13)
  })

  it('only claims counters that the measured fights support', () => {
    for (const u of ALL_UNITS) {
      for (const m of u.beats) if (duelScore(u.id, m.id) !== null) expect(duelScore(u.id, m.id), `${u.id} beats ${m.id}`).toBeGreaterThan(20)
      for (const m of u.losesTo) if (duelScore(u.id, m.id) !== null) expect(duelScore(u.id, m.id), `${u.id} loses to ${m.id}`).toBeLessThan(0)
    }
  })

  it('never contradicts itself', () => {
    for (const u of ALL_UNITS) {
      for (const m of [...u.beats, ...u.losesTo]) expect(findUnit(m.id)?.faction, `${u.id} and ${m.id}`).not.toBe(u.faction)
      for (const m of u.beats) {
        expect(findUnit(m.id)?.beats.map((x) => x.id), `${u.id} and ${m.id}`).not.toContain(u.id)
        expect(u.losesTo.map((x) => x.id), u.id).not.toContain(m.id)
      }
      expect(u.losesTo.length, u.id).toBeGreaterThan(1)
      expect(u.beats.length > 1 || (isPlayable(u.id) && u.job === 'Worker'), u.id).toBe(true)
    }
  })
})

describe('field guide clips', () => {
  const file = (source: string): string => `public${source}`

  it.each(ALL_UNITS)('$id has every scene it describes', (unit) => {
    const clips = unitClips(unit)
    expect(clips.map((c) => c.id)).toEqual(expect.arrayContaining(['move', 'fall']))
    for (const path of clips.flatMap((c) => [c.source, c.poster])) expect(existsSync(file(path)), path).toBe(true)
  })

  it.each(GUIDE_BUILDINGS)('$id goes up, works and falls', (building) => {
    const clips = buildingClips(building)
    expect(clips).toHaveLength(3)
    for (const path of clips.flatMap((c) => [c.source, c.poster])) expect(existsSync(file(path)), path).toBe(true)
  })

  it('has a picture for every unit and every map', () => {
    for (const { id } of ALL_UNITS) expect(existsSync(file(stillUrl(id))), id).toBe(true)
    for (const id of Object.keys(MAP_INFO)) for (const name of [id, `${id}-plan`]) expect(existsSync(`public/guide/map/${name}.webp`), name).toBe(true)
  })
})

describe('field guide buildings', () => {
  it('covers every building once', () => {
    expect(GUIDE_BUILDINGS.map((b) => b.id).sort()).toEqual(Object.keys(BUILDINGS).sort())
  })

  it('lists every upgrade under the building that researches it', () => {
    const listed = GUIDE_BUILDINGS.flatMap((b) => BUILDINGS[b.id].researches)
    expect([...new Set(listed)].sort()).toEqual(Object.keys(UPGRADES).sort())
  })

  it('has a story and advice for every map', () => {
    expect(Object.keys(FIELDS).sort()).toEqual(Object.keys(MAP_INFO).sort())
  })
})
