import { BODIES } from '@render/clash/bodies'
import { SIGNATURES, type PairKey, type Signature } from '@render/clash/signatures'
import { STRIKES } from '@render/clash/strikes'
import type { Fighter, Frame, Meeting, Strike } from '@render/clash/types'
import type { BuildingId, ProjectileKind, UnitId } from '@sim/types'

const TURRET: Partial<Record<ProjectileKind, Fighter>> = { slug: 'linesman', spit: 'duskwing', beam: 'huntmaster' }

export const isFighter = (id: UnitId | BuildingId): id is Fighter => id in BODIES

export const armOf = (id: UnitId | BuildingId, kind: ProjectileKind | null): Fighter | null => (isFighter(id) ? id : ((kind && TURRET[kind]) ?? null))

export const strikeOn = (attacker: Fighter, frame: Frame): Strike | null => {
  const known = STRIKES[attacker]
  return known?.[frame] ?? (frame === 'flyer' ? (known?.small ?? null) : null)
}

export const signatureOf = (attacker: Fighter, target: Fighter): Signature | null => SIGNATURES[`${attacker}>${target}` satisfies PairKey] ?? null

export const meet = (attacker: Fighter, target: Fighter): Meeting | null => {
  const answer = BODIES[target]
  const strike = STRIKES[attacker]?.[answer.frame]
  if (!strike) return null
  const special = signatureOf(attacker, target)
  if (!special) return { strike, answer, signature: null }
  return { strike: { ...strike, beats: [...strike.beats, ...special.beats], end: special.end ?? strike.end }, answer, signature: special.does }
}
