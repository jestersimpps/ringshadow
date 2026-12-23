import type { Tint } from '@render/flat/acting'
import type { Bursts } from '@render/flat/bursts'
import type { Painter, Spot } from '@render/flat/painter'
import type { FactionId, Unit } from '@sim/types'
import type { World } from '@sim/world'

export const TAU = Math.PI * 2

export const DUST: Tint = [0.80, 0.62, 0.43]
export const SOIL: Tint = [0.46, 0.33, 0.22]
export const SOOT: Tint = [0.17, 0.15, 0.14]
export const HAZE: Tint = [0.42, 0.38, 0.35]
export const BILE: Tint = [0.72, 0.86, 0.20]
export const JADE: Tint = [0.52, 0.86, 0.76]
export const VOID: Tint = [0.52, 0.49, 0.60]
export const AMBER: Tint = [1, 0.70, 0.32]
export const STATIC: Tint = [0.66, 0.86, 0.96]
export const STEEL: Tint = [0.78, 0.74, 0.70]
export const BONE: Tint = [0.95, 0.88, 0.72]

export const FACTION_LIGHT: Record<FactionId, Tint> = { lamplighter: AMBER, gloam: BILE, keth: JADE }

export interface Canvas {
  readonly world: World
  readonly painter: Painter
  readonly bursts: Bursts
  readonly clock: number
  groundAt: (x: number, z: number) => number
  inView: (x: number, y: number, z: number) => boolean
  spotOf: (u: Unit) => Spot
  headingOf: (u: Unit) => number
}

export const chance = (perSecond: number, dt: number): boolean => Math.random() < perSecond * dt

export const near = (spread: number): number => (Math.random() - 0.5) * spread
