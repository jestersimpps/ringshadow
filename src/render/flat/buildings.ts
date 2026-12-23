import type { Tint } from '@render/flat/acting'
import type { Atlas, Sheet } from '@render/flat/atlas'
import type { BurstSpec } from '@render/flat/bursts'
import { AMBER, BILE, HAZE, JADE, SOIL, SOOT, TAU, chance, near } from '@render/flat/canvas'
import { COS } from '@render/flat/field'
import { LAYER, WHITE, type Figure } from '@render/flat/painter'
import type { FlatStage } from '@render/flat/stage'
import type { Building, BuildingId, EntityId, FactionId, PlayerId } from '@sim/types'

type SiteClip = 'idle' | 'work' | 'build' | 'attack' | 'death'

interface Manner {
  idle: number
  work: number
  turn: number
}

interface Presence {
  hp: number
  flash: number
  heading: number
  struck: number
  shots: number
}

interface Ruin {
  id: BuildingId
  owner: PlayerId
  x: number
  z: number
  size: number
  age: number
}

const MANNERS: Record<FactionId, Manner> = {
  lamplighter: { idle: 6, work: 12, turn: 3.2 },
  gloam: { idle: 5, work: 10, turn: 4.5 },
  keth: { idle: 6, work: 11, turn: 6 },
}
interface Sign {
  across: number
  down: number
  often: number
  busy: boolean
  burst: Omit<BurstSpec, 'x' | 'y' | 'z'>
}

const WELD: Sign['burst'] = { name: 'spark', scale: 0.42, span: 0.3, additive: 1, tint: AMBER, drift: [0, 0.7, 0], gravity: 3, ahead: 1 }
const EXHAUST: Sign['burst'] = { name: 'smoke', scale: 0.7, span: 1.7, tint: HAZE, fade: 0.4, drift: [0.35, 0.8, 0], ahead: 1 }
const DRIP: Sign['burst'] = { name: 'glob', scale: 0.16, span: 0.6, tint: BILE, gravity: 4, ahead: 1 }
const CLASH: Sign['burst'] = { name: 'filing', scale: 0.32, span: 0.4, drift: [0, 0.5, 0], ahead: 1 }
const SIGNS: Partial<Record<BuildingId, readonly Sign[]>> = {
  motorshed: [{ across: 0.63, down: 0.59, often: 9, busy: true, burst: WELD }],
  workshop: [{ across: 0.37, down: 0.55, often: 6, busy: true, burst: WELD }],
  pump: [{ across: 0.46, down: 0.1, often: 0.9, busy: false, burst: EXHAUST }],
  hollow: [{ across: 0.5, down: 0.88, often: 0.7, busy: false, burst: DRIP }],
  glowroot: [{ across: 0.5, down: 0.92, often: 1.1, busy: false, burst: DRIP }],
  stalk: [{ across: 0.5, down: 0.55, often: 0.9, busy: false, burst: DRIP }],
  ring: [{ across: 0.52, down: 0.42, often: 5, busy: true, burst: CLASH }],
}
const PICTURE = 7
const HURT = 0.6
const DIRE = 0.3
const FALL = 1.1
const LIES = 14
const FADES = 4
const RECOIL = 0.45

export const clipOf = (b: Pick<Building, 'progress' | 'queue' | 'offUntil'>, time: number): SiteClip =>
  b.progress < 1 ? 'build' : b.queue.length > 0 && b.offUntil <= time ? 'work' : 'idle'

export const turned = (from: number, to: number, most: number): number => {
  const gap = ((((to - from + Math.PI) % TAU) + TAU) % TAU) - Math.PI
  return from + Math.max(-most, Math.min(most, gap))
}

export class Buildings {
  private readonly presences = new Map<EntityId, Presence>()
  private ruins: Ruin[] = []

  constructor(
    private readonly on: FlatStage,
    private readonly atlas: Atlas,
    private readonly tints: Tint[],
  ) {}

  has(id: BuildingId): boolean {
    return Boolean(this.atlas.sheets.get(id)?.info.clips.build)
  }

  draw(b: Building, dt: number): void {
    const sheet = this.atlas.sheets.get(b.def.id)
    if (!sheet) return
    const presence = this.presenceOf(b, dt)
    const clip = clipOf(b, this.on.world.time)
    this.figure(sheet, clip, this.frameOf(b, sheet, clip), b, { flash: presence.flash, glow: this.glowOf(b) })
    this.top(b, presence, dt)
    if (clip === 'build') this.raise(b, dt)
    else {
      this.live(b, sheet, clip === 'work', dt)
      if (b.hp < b.maxHp * HURT) this.bleed(b, dt)
    }
  }

  fell(id: BuildingId, owner: PlayerId, x: number, z: number, size: number): void {
    this.ruins.push({ id, owner, x, z, size, age: 0 })
  }

  drawRuins(dt: number): void {
    for (const r of this.ruins) {
      r.age += dt
      const sheet = this.atlas.sheets.get(r.id)
      const frames = sheet?.info.clips.death?.frames
      if (!sheet || !frames) continue
      const fade = Math.min(1, (LIES + FADES - r.age) / FADES)
      const frame = Math.min(frames - 1, (r.age / FALL) * frames)
      const settled = r.age > FALL
      this.figure(sheet, 'death', frame, { ...r, y: r.z }, { fade, shade: fade, order: settled ? LAYER.corpse + r.z : r.z })
    }
    this.ruins = this.ruins.filter((r) => r.age < LIES + FADES)
  }

  forget(): void {
    for (const id of this.presences.keys()) if (!this.on.world.combatant(id)) this.presences.delete(id)
  }

  private presenceOf(b: Building, dt: number): Presence {
    const known = this.presences.get(b.id) ?? { hp: b.hp, flash: 0, heading: b.facing, struck: 0, shots: b.attackSeq }
    const target = this.on.world.combatant(b.target)
    const next: Presence = {
      hp: b.hp,
      flash: b.hp < known.hp - 3 ? 0.36 : Math.max(0, known.flash - dt * 4),
      heading: target ? turned(known.heading, Math.atan2(target.y - b.y, target.x - b.x), MANNERS[b.def.faction].turn * dt) : known.heading,
      struck: b.attackSeq > known.shots ? RECOIL : Math.max(0, known.struck - dt),
      shots: b.attackSeq,
    }
    this.presences.set(b.id, next)
    return next
  }

  private frameOf(b: Building, sheet: Sheet, clip: SiteClip): number {
    const frames = sheet.info.clips[clip]?.frames ?? 1
    if (clip === 'build') return b.progress * (frames - 1)
    if (b.offUntil > this.on.world.time) return 0
    const manner = MANNERS[b.def.faction]
    return (this.on.clock * (clip === 'work' ? manner.work : manner.idle) + b.id * 2.7) % frames
  }

  private glowOf(b: Building): number {
    if (b.offUntil > this.on.world.time) return 0
    return b.progress * (0.8 + (b.queue.length ? 0.25 : 0.1) * Math.sin(this.on.clock * (b.queue.length ? 5 : 2) + b.id))
  }

  private top(b: Building, presence: Presence, dt: number): void {
    const sheet = this.atlas.sheets.get(`${b.def.id}_top`)
    if (!sheet || b.progress < 1) return
    const firing = presence.struck > 0
    const frames = sheet.info.clips[firing ? 'attack' : 'idle']?.frames ?? 1
    const frame = firing ? (1 - presence.struck / RECOIL) * frames : (this.on.clock * 4 + b.id) % frames
    if (!b.target && chance(0.15, dt)) presence.heading += near(1.4)
    this.figure(sheet, firing ? 'attack' : 'idle', frame, b, { heading: presence.heading, flash: presence.flash, glow: this.glowOf(b), order: b.y + 0.01 })
  }

  private figure(sheet: Sheet, clip: SiteClip, frame: number, at: { x: number; y: number; owner: PlayerId }, options: Partial<Figure>): void {
    const ground = this.on.groundAt(at.x, at.y)
    this.on.painter.figure({
      sheet, clip: sheet.info.clips[clip] ? clip : 'idle', frame, heading: 0, scale: 1, x: at.x, y: ground, z: at.y, ground, order: at.y,
      tint: this.tints[at.owner] ?? WHITE, flash: 0, glow: 0.8, tone: 1, fade: 1, spin: 0, shade: 1, ...options,
    })
  }

  private live(b: Building, sheet: Sheet, busy: boolean, dt: number): void {
    if (b.offUntil > this.on.world.time || !this.on.inView(b.x, this.on.groundAt(b.x, b.y), b.y)) return
    for (const sign of SIGNS[b.def.id] ?? []) {
      if ((sign.busy && !busy) || !chance(sign.often, dt)) continue
      const at = (sheet.info.clips.idle?.start ?? 0) * PICTURE
      const [w = 0, h = 0, left = 0, low = 0] = sheet.info.figures.slice(at + 3, at + PICTURE)
      const { scale } = sheet.info
      this.on.bursts.add({ ...sign.burst, x: b.x + left + (sign.across * w) / scale, y: this.on.groundAt(b.x, b.y) + (low + ((1 - sign.down) * h) / scale) / COS, z: b.y, priority: 'detail' })
    }
  }

  private somewhere(b: Building, high: number): Pick<BurstSpec, 'x' | 'y' | 'z'> {
    return { x: b.x + near(b.def.size * 0.6), y: this.on.groundAt(b.x, b.y) + b.def.height * high, z: b.y + near(b.def.size * 0.3) }
  }

  private raise(b: Building, dt: number): void {
    if (!chance(9, dt)) return
    const { bursts } = this.on
    const at = this.somewhere(b, b.progress * 0.8)
    if (b.def.faction === 'lamplighter') bursts.add({ ...at, name: 'spark', scale: 0.35, span: 0.4, additive: 1, tint: AMBER, ahead: 1 })
    else if (b.def.faction === 'gloam') bursts.add({ ...at, y: at.y * 0.2, name: 'dirt', scale: 0.6, span: 0.6, tint: SOIL, ahead: 1 })
    else bursts.add({ ...at, name: 'filing', scale: 0.3, span: 0.7, drift: [0, 0.8, 0], ahead: 1 })
  }

  private bleed(b: Building, dt: number): void {
    const dire = b.hp < b.maxHp * DIRE
    if (!chance(dire ? 11 : 5, dt)) return
    const { bursts } = this.on
    const at = this.somewhere(b, 0.55)
    if (b.def.faction === 'gloam') {
      bursts.add({ ...at, name: 'glob', scale: dire ? 0.42 : 0.28, span: 0.7, tint: BILE, drift: [near(1.6), 1.4, 0], gravity: 5, ahead: 1 })
      return
    }
    if (b.def.faction === 'keth') {
      bursts.add({ ...at, name: 'filing', scale: 0.4, span: 0.8, drift: [near(1), -0.9, 0], ahead: 1 })
      if (dire) bursts.add({ ...at, name: 'crackle', scale: 0.7, span: 0.16, additive: 0.7, tint: JADE, ahead: 1 })
      return
    }
    bursts.add({ ...at, name: 'smoke', scale: 1.6, span: 1.9, drift: [0.5, 1.1, 0], tint: dire ? SOOT : HAZE, ahead: 1 })
    if (dire) bursts.add({ ...at, name: 'flame', scale: 0.8, span: 0.5, additive: 0.8, drift: [0.1, 0.5, 0], ahead: 1.1 })
  }
}
