import type { EffectName } from '@render/flat/painter'
import type { UnitId } from '@sim/types'

export type Fighter = Exclude<UnitId, 'larva' | 'door'>
export type Frame = 'small' | 'beast' | 'machine' | 'flyer'
export type Tone = 'jade' | 'bile' | 'amber' | 'static' | 'void' | 'bone' | 'steel' | 'blood' | 'rust' | 'soot' | 'sand' | 'plain'
export type Way = 'back' | 'aside' | 'toward' | 'down' | 'up'
export type Sway = 'stagger' | 'tumble' | 'rock' | 'slide' | 'ripple' | 'dip' | 'chime' | 'stand'
export type Fate = 'fling' | 'cleave' | 'crush' | 'melt' | 'char' | 'pin' | 'shred' | 'implode' | 'drag' | 'drain' | 'zap'

export type BeatKind =
  | 'cut' | 'stab' | 'jaws' | 'rake' | 'rip' | 'slam' | 'sparks' | 'burn' | 'drip' | 'spray' | 'hook' | 'zap' | 'fold' | 'pierce'
  | 'stick' | 'skid' | 'wrap' | 'tramp' | 'blast' | 'punch' | 'glow' | 'drench' | 'chill'

export interface Beat {
  kind: BeatKind
  n: number
  size: number
  tone: Tone | null
  thing: EffectName | null
}

export interface Strike {
  does: string
  beats: readonly Beat[]
  way: Way
  end: Fate
  force: number
  leap: number
}

export type GiftStyle = 'spill' | 'spurt' | 'flutter' | 'jet' | 'puff' | 'flicker' | 'shed'

export interface Gift {
  thing: EffectName
  style: GiftStyle
  tone: Tone
  n: number
  size: number
}

export interface Answer {
  frame: Frame
  sway: Sway
  says: string
  last: string
  gives: readonly Gift[]
}

export interface Meeting {
  strike: Strike
  answer: Answer
  signature: string | null
}

export type Launch =
  | 'coil' | 'rail' | 'powder' | 'nailgun' | 'rocket' | 'winch' | 'drones' | 'release' | 'fuel' | 'spines' | 'spit' | 'mortar' | 'string' | 'rings' | 'shed' | 'crown' | 'splinter' | 'haul' | 'well'
export type Pace = 'even' | 'burn' | 'fall' | 'drag'
export type Trail = 'smoke' | 'drip' | 'light' | 'slag' | null

export interface Arm {
  launch: Launch
  thing: EffectName
  tone: Tone
  scale: number
  additive: number
  arc: number
  pace: Pace
  turns: number
  bend: number
  count: number
  gap: number
  stagger: number
  gleam: number
  trail: Trail
}
