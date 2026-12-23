import { BUILDINGS } from '@sim/factions'
import type { FactionId } from '@sim/types'
import duels from '@guide/duels.json'
import type { GuideId, GuideUnit } from '@guide/types'
import { GLOAM } from '@guide/units/gloam'
import { KETH } from '@guide/units/keth'
import { LAMPLIGHTERS } from '@guide/units/lamplighter'

export const ROSTER: Record<FactionId, GuideUnit[]> = { lamplighter: LAMPLIGHTERS, gloam: GLOAM, keth: KETH }
export const ALL_UNITS: GuideUnit[] = [...LAMPLIGHTERS, ...GLOAM, ...KETH]
export const DUEL_BUDGET = duels.budget

const byId = new Map(ALL_UNITS.map((u) => [u.id, u]))
const scores = duels.results as Partial<Record<GuideId, Partial<Record<GuideId, number>>>>

export const findUnit = (id: string): GuideUnit | undefined => byId.get(id as GuideId)

export const unitOf = (id: GuideId): GuideUnit => byId.get(id) as GuideUnit

const trained = new Set(Object.values(BUILDINGS).flatMap((b) => b.trains))

export const isPlayable = (id: GuideId): boolean => trained.has(id)

const MODE = import.meta.env?.MODE

export const GUIDE_ONLY = MODE === 'guide'
export const HAS_PROVING_GROUND = !GUIDE_ONLY && MODE !== 'site'

export const duelScore = (a: GuideId, b: GuideId): number | null => scores[a]?.[b] ?? null

export const duelists = (faction: FactionId): GuideUnit[] => ROSTER[faction].filter((u) => scores[u.id] !== undefined)

export const neighbours = (unit: GuideUnit): [GuideUnit, GuideUnit] => {
  const i = ALL_UNITS.indexOf(unit)
  const at = (n: number): GuideUnit => ALL_UNITS[(n + ALL_UNITS.length) % ALL_UNITS.length] as GuideUnit
  return [at(i - 1), at(i + 1)]
}
