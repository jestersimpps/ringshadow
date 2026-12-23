import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { FACTION_IDS, UNITS } from '@sim/factions'
import { PERFORMANCES } from '@guide/effects'
import { ALL_UNITS, duelScore, findUnit, isPlayable, ROSTER } from '@guide/roster'
import { castOf, Scene } from '@guide/stage/scene'
import { framesOf, Sprite } from '@guide/stage/sprite'
import type { ActionId } from '@guide/types'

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

const STEP = 1 / 60
const PATIENCE = 20
const ACTIONS: ActionId[] = ['move', 'attack', 'special', 'fall']

describe('field guide animations', () => {
  it('has painted frames for every unit and everything it acts with', () => {
    for (const id of new Set(ALL_UNITS.flatMap((u) => castOf(u.id)))) {
      expect(framesOf(id), id).toBeDefined()
      expect(existsSync(`public/guide/act/${id}.webp`), id).toBe(true)
    }
  })

  it.each(ALL_UNITS.map((u) => u.id))('%s plays every action to its end', (id) => {
    const scene = new Scene(id, new Map(castOf(id).map((c) => [c, new Sprite(framesOf(c), {} as CanvasImageSource)])))
    for (const action of ACTIONS) {
      scene.start(action)
      let seconds = 0
      while (!scene.finished && seconds < PATIENCE) {
        scene.advance(STEP)
        seconds += STEP
        expect(scene.isSound, `${id} ${action} at ${seconds.toFixed(2)}`).toBe(true)
      }
      expect(scene.finished, `${id} ${action}`).toBe(true)
      if (action === 'attack' && !PERFORMANCES[id].helps && PERFORMANCES[id].target !== 'ore') expect(scene.targetDefeated, `${id} defeats its target`).toBe(true)
    }
  })
})
