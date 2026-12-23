import type { BuildingId, FactionId, UnitId, UpgradeId } from '@sim/types'

export type GuideId = Exclude<UnitId, 'larva' | 'door'>
export type ActionId = 'move' | 'attack' | 'special' | 'fall'

export interface Matchup {
  id: GuideId
  why: string
}

export interface ActionNote {
  name: string
  text: string
  upgrade?: UpgradeId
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
  actions: Record<'move' | 'fall', ActionNote> & Partial<Record<'attack' | 'special', ActionNote>>
}

export type SiteStage = 'rise' | 'work' | 'ruin'

export interface GuideBuilding {
  id: BuildingId
  purpose: string
  stages: Record<SiteStage, string>
}

export interface Clip {
  id: string
  name: string
  kind: string
  text: string
  source: string
  poster: string
}

export interface GuideFaction {
  id: FactionId
  name: string
  people: string
  survival: string
  history: string
  playstyle: string
}
