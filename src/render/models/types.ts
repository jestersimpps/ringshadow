export type Vec3 = readonly [number, number, number]

export type ChannelSource = 'idle' | 'walk' | 'strike' | 'work' | 'spin' | 'roll' | 'cargo'

export interface Channel {
  src: ChannelSource
  rot?: Vec3
  move?: Vec3
  speed?: number
  phase?: number
}

export interface Bone {
  name: string
  parent: number
  pivot: Vec3
  channels: readonly Channel[]
}

export interface Leg {
  upper: number
  phase: number
  lift: number
  stride: number
}

export interface ModelInfo {
  id: string
  height: number
  top: number
  reach: number
  vertices: number
  indices: number
  offset: number
  bones: readonly Bone[]
  legs: readonly Leg[]
}

export interface AnimContext {
  time: number
  stride: number
  moving: number
  strike: number
  work: number
  cargo: number
  seed: number
  power: number
  collapse: number
}
