import type { Selection } from '@app/selection'
import type { EntityId, Player } from '@sim/types'
import type { World } from '@sim/world'
import type { CardContext } from '@ui/commandcard'
import type { PortraitSet } from '@ui/portraits'

export interface HudHooks {
  card: () => CardContext | null
  focus: (x: number, y: number) => void
  select: (ids: EntityId[]) => void
  inspect: (id: EntityId) => void
  recall: (slot: number, centre: boolean) => void
  cancelQueue: (building: EntityId, index: number) => void
  menu: () => void
  idleWorker: () => void
  army: () => void
}

export interface HudContext {
  world: World
  player: Player | null
  selection: Selection
  portraits: PortraitSet
  hooks: HudHooks
}

export type Shortage = 'iron' | 'phosphor' | 'roster'

export interface OrderPrompt {
  title: string
  detail: string
}
