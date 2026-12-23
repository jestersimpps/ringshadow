import type { ActionId, Clip, GuideBuilding, GuideUnit, SiteStage } from '@guide/types'
import { UNITS } from '@sim/factions'

const FOLDER = `${import.meta.env?.BASE_URL ?? '/'}guide/clip/`
const ACTIONS: readonly ActionId[] = ['move', 'attack', 'special', 'fall']
const KINDS: Record<ActionId, string> = { move: 'Move', attack: 'Main action', special: 'Trait', fall: 'Destroyed' }
const STAGES: readonly [SiteStage, string, string][] = [['rise', 'Goes up', 'Built'], ['work', 'At work', 'In use'], ['ruin', 'Comes down', 'Destroyed']]

const filmed = (name: string): Pick<Clip, 'source' | 'poster'> => ({ source: `${FOLDER}${name}.mp4`, poster: `${FOLDER}${name}.webp` })

const kindOf = (unit: GuideUnit, action: ActionId): string => {
  if (action !== 'special') return KINDS[action]
  if (unit.actions.special?.upgrade) return 'Upgrade'
  return UNITS[unit.id].ability ? 'Ability' : KINDS.special
}

export const unitClips = (unit: GuideUnit): Clip[] =>
  ACTIONS.flatMap((action) => {
    const note = unit.actions[action]
    return note ? [{ id: action, name: note.name, kind: kindOf(unit, action), text: note.text, ...filmed(`${unit.id}-${action}`) }] : []
  })

export const buildingClips = (building: GuideBuilding): Clip[] =>
  STAGES.map(([id, name, kind]) => ({ id, name, kind, text: building.stages[id], ...filmed(`${building.id}-${id}`) }))
