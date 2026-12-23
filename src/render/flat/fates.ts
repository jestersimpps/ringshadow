import type { Fate } from '@render/clash/types'
import { ROLES } from '@render/flat/acting'
import { AMBER, BILE, chance, DUST, HAZE, JADE, near, SOOT, STATIC, TAU, VOID, type Canvas } from '@render/flat/canvas'
import type { Corpse } from '@render/flat/fallen'
import { WHITE } from '@render/flat/painter'
import { UNITS } from '@sim/factions'

export interface Look {
  squash: number
  shrink: number
  tone: number
  shake: number
}

const FOLD_SECONDS = 0.42
const JOLT_SECONDS = 0.75
const BURN = { shortest: 0.7, spread: 1.7, licks: 8, crowd: 3, embers: 3.5 }
const QUIET: ReadonlySet<Fate> = new Set(['zap', 'melt', 'implode', 'drag', 'crush', 'cleave', 'pin', 'drain'])

const ease = (age: number, span: number): number => {
  const t = Math.max(0, Math.min(1, age / span))
  return t * t * (3 - 2 * t)
}

export const isQuiet = (fate: Fate | null): boolean => fate !== null && QUIET.has(fate)

export const isFolded = (c: Corpse): boolean => c.fate === 'implode' && c.age >= FOLD_SECONDS

export const lookOf = (c: Corpse): Look => {
  const look = { squash: 1, shrink: 1, tone: Math.max(0.72, 1 - c.age * 0.35), shake: 0 }
  switch (c.fate) {
    case 'melt': return { ...look, squash: 1 - 0.5 * ease(c.age, 1.6), tone: Math.max(0.6, 1 - c.age * 0.3) }
    case 'crush': return { ...look, squash: 1 - 0.34 * ease(c.age, 0.14) }
    case 'char': return { ...look, tone: Math.max(0.28, 1 - c.age * 1.6) }
    case 'drain': return { ...look, shrink: 1 - 0.1 * ease(c.age, 1), tone: 1.12 - 0.3 * ease(c.age, 2) }
    case 'zap': return { ...look, tone: Math.max(0.45, 1 - c.age * 0.8), shake: c.age < JOLT_SECONDS ? (1 - c.age / JOLT_SECONDS) * 0.16 : 0 }
    case 'implode': return { ...look, shrink: Math.max(0.02, 1 - ease(c.age, FOLD_SECONDS)), tone: 1 - 0.6 * ease(c.age, FOLD_SECONDS), shake: 0.12 }
    default: return look
  }
}

export class Fates {
  private alight = 0
  private kindled = 0

  constructor(private readonly on: Canvas) {}

  begin(c: Corpse): void {
    const { bursts, groundAt } = this.on
    const wide = UNITS[c.id].radius
    const at = { x: c.x, y: c.y + 0.4 + wide * 0.3, z: c.z }
    switch (c.fate) {
      case 'implode':
        bursts.add({ name: 'lens', ...at, span: FOLD_SECONDS + 0.06, scale: 1 + wide * 1.6, grow: 0.25, tint: VOID, fade: 0.9, ahead: 1 })
        return
      case 'cleave':
        bursts.add({ name: 'seam', ...at, span: 0.5, scale: 0.7 + wide * 1.05, spin: -0.5 + c.seed, tint: JADE, additive: 0.35, ahead: 1.2 })
        return
      case 'crush':
        for (let i = 0; i < 4; i++) bursts.add({ name: 'dust', x: c.x, y: groundAt(c.x, c.z) + 0.05, z: c.z, span: 0.7, scale: 0.8 + wide, tint: DUST, fade: 0.75, drift: [Math.cos(i * 1.6 + c.seed * 6) * 2, 0.1, Math.sin(i * 1.6 + c.seed * 6) * 1.5], ahead: 0.4, priority: 'detail' })
        return
      case 'shred':
        for (let i = 0; i < 5; i++) this.piece(c, wide, 1.2 + Math.random() * 2.2)
        return
      default:
    }
  }

  go(c: Corpse, dt: number): void {
    const { bursts } = this.on
    const wide = UNITS[c.id].radius
    const [x, z] = [c.x + near(wide * 1.4), c.z + near(wide)]
    switch (c.fate) {
      case 'zap':
        if (c.age < 1.6 && chance(c.age < JOLT_SECONDS ? 20 : 5, dt)) bursts.add({ name: 'crackle', x, y: c.y + 0.3 + Math.random() * 0.4, z, span: 0.2, scale: 0.5 + wide * 0.7, spin: Math.random() * TAU, tint: STATIC, additive: 1, ahead: 1 })
        if (c.age < 3 && chance(4, dt)) bursts.add({ name: 'smoke', x, y: c.y + 0.4, z, span: 1.2, scale: 0.5, grow: 1.6, tint: HAZE, fade: 0.55, drift: [0.2, 0.8, 0], priority: 'detail' })
        return
      case 'melt': {
        const hot = c.hot
        if (c.age < 2 && chance(12, dt)) bursts.add({ name: 'glob', x, y: c.y + 0.35, z, span: 0.5, scale: 0.26, tint: hot ? AMBER : BILE, additive: hot ? 0.8 : 0, drift: [near(0.6), 0.3, near(0.4)], gravity: 5, ahead: 0.6, priority: 'detail' })
        if (c.age < 2.5 && chance(6, dt)) bursts.add({ name: 'smoke', x, y: c.y + 0.4, z, span: 1.1, scale: 0.55 + wide * 0.4, grow: 1.5, tint: hot ? SOOT : BILE, fade: 0.45, drift: [0.2, 0.8, 0], priority: 'detail' })
        return
      }
      case 'char':
        this.smoulder(c, dt, x, z, wide)
        if (c.age < 5 && chance(4, dt)) bursts.add({ name: 'smoke', x, y: c.y + 0.5, z, span: 1.6, scale: 0.6, grow: 1.7, tint: SOOT, fade: 0.6, drift: [0.35, 0.9, 0], priority: 'detail' })
        return
      case 'implode':
        if (c.age - dt < FOLD_SECONDS && c.age >= FOLD_SECONDS) this.spit(c, wide)
        return
      default:
    }
  }

  private smoulder(c: Corpse, dt: number, x: number, z: number, wide: number): void {
    const { bursts, groundAt } = this.on
    const burns = BURN.shortest + c.seed * BURN.spread
    const left = 1 - c.age / burns
    if (left > 0 && chance((BURN.licks * left) / Math.max(1, this.alight / BURN.crowd), dt)) bursts.add({ name: 'flame', x, y: groundAt(x, z) + 0.05 + Math.random() * 0.15, z, span: 0.45 + left * 0.35, scale: (0.3 + wide * 0.42) * (0.55 + 0.45 * left), additive: 0.35 + 0.35 * left, ahead: 0.5 })
    if (left > 0) this.kindled++
    if (c.age < burns + BURN.embers && chance(5, dt)) bursts.add({ name: 'mote', x, y: groundAt(x, z) + 0.12, z, span: 0.7, scale: 0.12 + Math.random() * 0.12, tint: AMBER, additive: 0.9, drift: [near(0.3), 0.35, 0], priority: 'detail' })
  }

  rest(): void {
    this.alight = this.kindled
    this.kindled = 0
  }

  private spit(c: Corpse, wide: number): void {
    const { bursts, groundAt } = this.on
    bursts.add({ name: 'halo', x: c.x, y: c.y + 0.5, z: c.z, span: 0.1, scale: 0.4 + wide * 0.4, tint: VOID, additive: 0.6, ahead: 1.5 })
    for (let i = 0; i < 6; i++) bursts.add({ name: 'dust', x: c.x, y: groundAt(c.x, c.z) + 0.05, z: c.z, span: 0.7, scale: 0.8 + wide * 0.6, tint: DUST, fade: 0.75, drift: [Math.cos(i * 1.05) * 3, 0.2, Math.sin(i * 1.05) * 2.3], ahead: 0.3, priority: 'detail' })
    for (let i = 0; i < 4 + wide * 5; i++) this.piece(c, wide, 0.8 + Math.random() * 1.4)
  }

  private piece(c: Corpse, wide: number, speed: number): void {
    const body = ROLES[c.id]?.body ?? 'flesh'
    const angle = Math.random() * TAU
    this.on.bursts.add({
      name: body === 'machine' ? 'scrap' : body === 'glass' ? 'shard' : 'rag', x: c.x, y: c.y + 0.5, z: c.z, span: 1.8, scale: 0.6 + Math.random() * (0.4 + wide * 0.5), spin: angle, tint: body === 'machine' ? WHITE : body === 'glass' ? JADE : (ROLES[c.id]?.blood ?? WHITE),
      drift: [Math.cos(angle) * speed + c.vx * 0.4, 1.6 + Math.random() * 1.8, Math.sin(angle) * speed * 0.8 + c.vz * 0.4], gravity: 8, whirl: near(16), ahead: 1, priority: 'detail',
    })
  }
}
