import { UNITS } from '@sim/factions'
import type { BuildingDef, UnitDef, UnitRole } from '@sim/types'

const MELEE_REACH = 1

export const ROLE_NAMES: Record<UnitRole, string> = {
  worker: 'Worker', line: 'Front line', shock: 'Shock', support: 'Support', siege: 'Siege', air: 'Air', capital: 'Heavyweight', spawn: 'Brood',
  scout: 'Scout', raider: 'Raider', skyguard: 'Anti-air', trick: 'Trickster', anchor: 'Anchor', bomber: 'Heavy flyer',
}

export const describeRole = (def: UnitDef | BuildingDef): string =>
  def.kind === 'building' ? 'Structure' : `${ROLE_NAMES[def.role]}, ${def.armorClass} armour`

export const rangeText = (range: number): string => (range < MELEE_REACH ? 'Melee' : String(Math.round(range * 10) / 10))

export const facts = (def: UnitDef | BuildingDef): Array<[string, string]> => {
  const list: Array<[string, string]> = [['Health', String(def.hp)]]
  if (def.weapon) list.push(['Damage', `${def.weapon.damage}`], ['Range', rangeText(def.weapon.range)])
  if (def.kind === 'unit') {
    if (def.heal) list.push(['Heals', `${def.heal}/s`])
    list.push(['Speed', String(def.speed)])
  } else {
    if (def.roster) list.push(['Roster', `+${def.roster}`])
    if (def.trains.length) list.push(['Trains', def.trains.map((id) => UNITS[id].name).join(', ')])
  }
  if (def.detect) list.push(['Detects', String(def.detect)])
  return list
}
