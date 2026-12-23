import type { FactionId, SimEvent, UnitId, UpgradeId } from '@sim/types'
import type { World } from '@sim/world'

export type DrillId = 'siege' | 'ambush' | 'breach' | 'skyfall' | 'lastlight' | 'crossing' | 'duel' | 'hunt' | 'swarm' | 'flood' | 'turns' | 'gallop' | 'corners' | 'rest' | 'undertow' | 'single' | 'versus' | 'parade'

export interface FieldView {
  distance: number
  lookAt: (x: number, y: number) => void
  resize: (width: number, height: number, pixelRatio: number) => void
  groundPoint: (ndcX: number, ndcY: number) => { x: number; y: number }
  consume: (events: readonly SimEvent[]) => void
  update: (dt: number, alpha: number) => void
  render: () => void
  dispose: () => void
}

export interface Drill {
  id: DrillId
  name: string
  note: string
  sides: readonly [FactionId, FactionId]
  cast: readonly UnitId[]
  upgrades: readonly UpgradeId[]
  distance?: number
  focus?: number
  setup: (world: World) => void
  finished: (world: World) => boolean
}

export interface Rank {
  id: UnitId
  count: number
  ahead: number
  rows?: number
  gap?: number
}
