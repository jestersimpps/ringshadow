import type { Building, FactionId, Unit, UnitId, UpgradeId } from '@sim/types'
import type { World } from '@sim/world'

export interface Extra {
  id: UnitId
  n?: number
  x: number
  y?: number
  gap?: number
  hp?: number
  hurt?: number
  hidden?: boolean
  still?: boolean
}

export interface Troop {
  world: World
  mine: Unit[]
  foes: Unit[]
  hero: Unit
  foe: Unit
  x: number
  y: number
  site: Building | null
}

export interface Take {
  mine: readonly Extra[]
  foes?: readonly Extra[]
  against?: FactionId
  upgrades?: readonly UpgradeId[]
  view: number
  dx?: number
  dy?: number
  follow?: boolean
  before?: number
  seconds: number
  start?: (t: Troop) => void
  each?: (t: Troop, time: number) => void
}
