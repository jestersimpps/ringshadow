import type { FactionId, UnitId } from '@sim/types'

export type GuideId = Exclude<UnitId, 'larva' | 'door'>
export type ActionId = 'move' | 'attack' | 'special' | 'fall'

export interface Matchup {
  id: GuideId
  why: string
}

export interface ActionNote {
  name: string
  text: string
}

export interface GuideUnit {
  id: GuideId
  name: string
  faction: FactionId
  job: string
  summary: string
  purpose: string
  story: string
  beats: Matchup[]
  losesTo: Matchup[]
  actions: Record<ActionId, ActionNote>
}

export interface GuideFaction {
  id: FactionId
  name: string
  people: string
  survival: string
  history: string
  playstyle: string
}
