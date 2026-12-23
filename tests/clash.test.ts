import { ARMS } from '@render/clash/arms'
import { BODIES } from '@render/clash/bodies'
import { meet } from '@render/clash/meet'
import { SIGNATURES } from '@render/clash/signatures'
import { STRIKES } from '@render/clash/strikes'
import type { Fighter } from '@render/clash/types'
import { UNITS } from '@sim/factions'
import type { UnitDef } from '@sim/types'
import { describe, expect, it } from 'vitest'
import effects from '../art/packed/effects.json'

const FIGHTERS = Object.keys(BODIES) as Fighter[]
const PAIRS = FIGHTERS.flatMap((a) => FIGHTERS.map((b) => [a, b] as const))
const reaches = (a: UnitDef, b: UnitDef): boolean => [a.weapon, a.skyWeapon].some((w) => !!w && (b.air ? w.hitsAir : w.hitsGround))

describe('who meets whom', () => {
  it('knows all 39 units', () => {
    expect(FIGHTERS).toHaveLength(39)
    for (const id of FIGHTERS) expect(BODIES[id].frame === 'flyer', id).toBe(UNITS[id].air)
  })

  it('has a blow for every pair that can fight, and none for a pair that cannot', () => {
    const wrong = PAIRS.filter(([a, b]) => (meet(a, b) !== null) !== reaches(UNITS[a], UNITS[b])).map((p) => p.join('>'))
    expect(wrong).toEqual([])
  })

  it('gives every shooter its own weapon in flight', () => {
    const shooters = FIGHTERS.filter((id) => UNITS[id].weapon?.projectile)
    expect(shooters.filter((id) => !ARMS[id])).toEqual([])
    const looks = shooters.map((id) => `${ARMS[id]?.launch} ${ARMS[id]?.thing} ${ARMS[id]?.scale}`)
    expect(new Set(looks).size).toBe(shooters.length)
  })

  it('only draws pictures that exist', () => {
    const things = [
      ...Object.values(ARMS).map((a) => a.thing), ...Object.values(BODIES).flatMap((b) => b.gives.map((g) => g.thing)),
      ...[...Object.values(STRIKES).flatMap((s) => Object.values(s)), ...Object.values(SIGNATURES)].flatMap((s) => s.beats.flatMap((b) => (b.thing ? [b.thing] : []))),
    ]
    expect(things.filter((t) => !(t in effects.clips))).toEqual([])
  })

  it('never describes two blows or two bodies with the same words', () => {
    const lines = [...Object.values(STRIKES).flatMap((s) => Object.values(s).map((x) => x.does)), ...Object.values(BODIES).flatMap((b) => [b.says, b.last]), ...Object.values(SIGNATURES).map((s) => s.does)]
    expect(new Set(lines).size).toBe(lines.length)
    expect(lines.filter((l) => l.includes('—'))).toEqual([])
  })

  it('only gives special moments to pairs that can fight', () => {
    const impossible = Object.keys(SIGNATURES).filter((key) => {
      const [a, b] = key.split('>') as [Fighter, Fighter]
      return !reaches(UNITS[a], UNITS[b])
    })
    expect(impossible).toEqual([])
  })
})
