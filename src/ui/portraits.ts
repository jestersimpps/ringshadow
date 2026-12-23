import { BUILDINGS, UNITS } from '@sim/factions'
import type { BuildingId, UnitId } from '@sim/types'

export type PortraitSet = Map<UnitId | BuildingId, string>

export const spritePortraits = (base: string): PortraitSet => {
  const portraits: PortraitSet = new Map()
  for (const id of Object.keys(UNITS) as UnitId[]) {
    if (id !== 'larva' && id !== 'door') portraits.set(id, `${base}guide/still/${id}.webp`)
  }
  for (const id of Object.keys(BUILDINGS) as BuildingId[]) portraits.set(id, `${base}art/portraits/${id}.png`)
  return portraits
}
