import type { Clip, Tint } from '@render/flat/acting'
import type { SheetInfo } from '@render/flat/types'
import type { Atlas, Sheet } from '@render/flat/atlas'
import type { Card, CardBatch } from '@render/flat/cards'

export type EffectName = 'flash' | 'tracer' | 'spark' | 'gore' | 'stain' | 'dust' | 'boom' | 'smoke' | 'flame' | 'scorch' | 'scrap' | 'dirt' | 'gleam'
  | 'glob' | 'splat' | 'quill' | 'dart' | 'disc' | 'cable' | 'ray' | 'arcs' | 'crackle' | 'drum' | 'ring' | 'ticks' | 'net' | 'pool' | 'fog' | 'mound' | 'slash' | 'mote' | 'shard' | 'larva' | 'gate'
  | 'rocket' | 'spear' | 'needle' | 'petal' | 'lance' | 'rod' | 'nail' | 'gob' | 'muzzle' | 'cone' | 'stream' | 'lens' | 'hole' | 'seam' | 'rag' | 'stone' | 'worm' | 'halo' | 'print' | 'filing' | 'veil' | 'ripple' | 'wave' | 'spikes'

export interface Figure {
  sheet: Sheet
  clip: Clip
  frame: number
  heading: number
  pivotHeight?: number
  cast?: boolean
  scale: number
  x: number
  y: number
  z: number
  order: number
  tint: Tint
  flash: number
  glow: number
  fade: number
  tone: number
  spin: number
  projected?: boolean
  progress?: number
  cropBottom?: number
  shade: number
  ground: number
  additive?: number
  squash?: number
}

export interface Effect {
  name: EffectName
  frame: number
  order: number
  x: number
  y: number
  z: number
  spin: number
  scale: number
  tint: Tint
  additive: number
  fade: number
  lift: number
  stretch?: number
  projected?: boolean
}

export type Spot = readonly [x: number, y: number, z: number]

export interface Line extends Pick<Effect, 'name' | 'tint' | 'additive' | 'fade' | 'order'> {
  frame?: number
  thick: number
  tile?: number
}

export const LAYER = { scorch: -5e5, stain: -4e5, mark: -3.5e5, shade: -3e5, corpse: -2e5, air: 1e5, shot: 2e5 }
export const WHITE: Tint = [1, 1, 1]
const TAU = Math.PI * 2
const SHADE_FADE = 0.52
// Some clips share adjacent slots. Choose the closest actual picture,
// so the angle does not jump early at a shared slot or at north.
export function viewSlot(info: SheetInfo, clip: Clip, heading: number): number {
  const turn = heading * info.ways / TAU
  const slot = Math.round(turn)
  if (clip === 'run' || !(slot & 1) || info.ways !== 24 || clip === 'death') return slot
  const { figures } = info
  const row = info.clips[clip].start * info.ways
  const way = ((slot % info.ways) + info.ways) % info.ways
  const a = 7 * (row + way), b = 7 * (row + (way + 1) % info.ways)
  return figures[a] === figures[b] && figures[a + 1] === figures[b + 1] && figures[a + 2] === figures[b + 2]
    ? 2 * Math.round(turn / 2) : slot
}

export class Painter {
  highlight = false
  private readonly card: Card = { order: 0, x: 0, y: 0, z: 0, spin: 0, left: 0, low: 0, wide: 0, tall: 0, page: 0, u: 0, v: 0, du: 0, dv: 0, tint: WHITE, flash: 0, glow: 0, fade: 1, additive: 0, tone: 1, lift: 0, bendX: 0, bendZ: 0, figure: false }

  constructor(private readonly cards: CardBatch, private readonly atlas: Atlas, private readonly squash: number, private readonly rise = Math.sqrt(1 - squash * squash)) {}

  figure(f: Figure): void {
    const { info } = f.sheet
    const span = info.clips[f.clip]
    if (!span?.frames) return
    const facing = viewSlot(info, f.clip, f.heading)
    const way = ((facing % info.ways) + info.ways) % info.ways
    // Rotate low profiles around the axle. Only the projected shadow
    // needs foreshortening. Keep the painted silhouette rigid.
    const yaw = f.pivotHeight ? f.heading - (facing * TAU) / info.ways : 0
    const cell = (span.start + Math.max(0, Math.min(span.frames - 1, Math.floor(f.frame)))) * info.ways + way
    const c = this.card
    c.x = f.x
    c.z = f.z
    c.additive = 0
    if (f.shade > 0) {
      c.figure = false
      if (f.cast) {
        // Lay the painted silhouette along the same azimuth as the unit
        // shadows. The contact patch is already in the terrain light map.
        this.frame(f.sheet, info.figures, cell, f.scale / info.scale, 1)
        c.low *= 0.53
        c.tall *= 0.53
      } else this.frame(f.sheet, info.shades, cell, f.scale / info.shadeScale, this.squash)
      c.y = f.ground
      let shadowYaw = yaw
      if (f.clip === 'run' && info.runShadeWays && (way & 1)) {
        shadowYaw -= TAU / info.ways
      }
      c.spin = f.clip === 'death' ? f.spin : -shadowYaw * this.squash
      c.bendX = f.cast ? 1.65 : shadowYaw * (1 / this.squash - this.squash)
      c.order = LAYER.shade + f.z
      c.lift = 0.12 + Math.max(0, -c.low) * 0.72
      c.tint = WHITE
      c.flash = 0
      c.glow = 0
      c.fade = f.fade * SHADE_FADE * f.shade
      c.tone = f.cast ? -1 : 1
      this.cards.add(c)
      c.bendX = 0
    }
    this.frame(f.sheet, info.figures, cell, f.scale / info.scale, 1)
    if (f.squash) {
      c.tall *= f.squash
      c.low *= f.squash
    }
    if (f.progress !== undefined && f.progress < 1) {
      c.v += c.dv * (1 - f.progress)
      c.dv *= f.progress
      c.tall *= f.progress
    }
    // Cut off submerged feet without scaling the exposed part of the body.
    if (f.cropBottom !== undefined && f.cropBottom > c.low) {
      const cut = f.cropBottom - c.low
      if (cut >= c.tall) return
      c.dv *= 1 - cut / c.tall
      c.tall -= cut
      c.low += cut
    }
    c.projected = f.projected ?? false
    c.figure = !c.projected
    c.highlight = this.highlight
    c.y = f.y
    c.spin = f.spin - yaw
    if (f.pivotHeight) c.x -= yaw * f.pivotHeight * this.rise
    c.order = f.order
    c.lift = 0.2 + Math.max(0, -c.low) * 0.72
    c.tint = f.tint
    c.flash = f.flash
    c.glow = f.glow
    c.fade = f.fade
    c.tone = f.tone
    c.additive = f.additive ?? 0
    this.cards.add(c)
    c.projected = false
    c.bendX = 0
    c.bendZ = 0
  }

  fluid(name: 'drop' | 'fragment' | 'puddle', effect: Omit<Effect, 'name' | 'additive' | 'lift'>): void {
    const sheet = this.atlas.sheets.get(name)
    if (!sheet) return
    const c = this.card
    this.frame(sheet, sheet.info.figures, effect.frame, effect.scale / sheet.info.scale, 1)
    c.figure = false
    c.projected = false
    c.left *= effect.stretch ?? 1
    c.wide *= effect.stretch ?? 1
    c.x = effect.x
    c.y = effect.y
    c.z = effect.z
    c.spin = effect.spin
    c.tint = effect.tint
    c.fade = effect.fade
    c.order = effect.order
    c.lift = c.additive = c.flash = c.glow = 0
    c.tone = 1
    this.cards.add(c)
  }

  frames(name: EffectName): number {
    return this.effects.info.clips[name]?.frames ?? 1
  }

  effect(e: Effect): void {
    this.cards.lamps.illuminate(e)
    const { effects, card: c } = this
    c.figure = false
    this.frame(effects, effects.info.figures, (effects.info.clips[e.name]?.start ?? 0) + e.frame, e.scale / effects.info.scale, 1)
    if (e.stretch) {
      c.wide *= e.stretch
      c.left *= e.stretch
    }
    if (e.name === 'flash') c.left = -0.15 * e.scale
    if (e.name === 'flame') c.low = -0.06 * e.scale
    c.order = e.order
    c.x = e.x
    c.y = e.y
    c.z = e.z
    c.spin = e.spin
    c.tint = e.tint
    c.flash = 0
    c.glow = 0
    c.fade = e.fade
    c.additive = e.additive
    c.tone = 1
    c.lift = e.lift + Math.max(0, -c.low) * 0.72
    c.projected = e.projected ?? false
    this.cards.add(c)
    c.projected = false
  }

  line(from: Spot, to: Spot, l: Line): void {
    const [dx, dy] = [to[0] - from[0], (to[1] - from[1]) * this.rise - (to[2] - from[2]) * this.squash]
    const long = Math.hypot(dx, dy)
    const pieces = l.tile ? Math.max(1, Math.round(long / l.tile)) : 1
    for (let i = 0; i < pieces; i++) {
      const k = (i + 0.5) / pieces
      this.effect({
        name: l.name, frame: l.frame ?? 0, order: l.order, x: from[0] + dx * k, y: from[1] + (to[1] - from[1]) * k, z: from[2] + (to[2] - from[2]) * k,
        spin: Math.atan2(dy, dx), scale: l.thick, stretch: long / pieces / l.thick, tint: l.tint, additive: l.additive, fade: l.fade, lift: 0.8,
      })
    }
  }

  private get effects(): Sheet {
    return this.atlas.sheets.get('effects') as Sheet
  }

  private frame(sheet: Sheet, rows: readonly number[], cell: number, scale: number, squash: number): void {
    const c = this.card
    const at = cell * 7
    c.page = sheet.firstPage + (rows[at] as number)
    c.u = rows[at + 1] as number
    c.v = rows[at + 2] as number
    c.du = rows[at + 3] as number
    c.dv = rows[at + 4] as number
    c.wide = c.du * scale
    c.tall = c.dv * scale * squash
    const unit = scale * (squash === 1 ? sheet.info.scale : sheet.info.shadeScale)
    c.left = (rows[at + 5] as number) * unit
    c.low = (squash === 1 ? (rows[at + 6] as number) : -(rows[at + 6] as number) * squash) * unit
  }
}
