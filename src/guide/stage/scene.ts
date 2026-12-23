import { PERFORMANCES, type Effect, type Performance, type Place, type Shot, type Spray } from '@guide/effects'
import { findUnit } from '@guide/roster'
import { Particles, softDot } from '@guide/stage/particles'
import { framesOf, type Point, type Pose, type Sprite } from '@guide/stage/sprite'
import type { ActionId, GuideId } from '@guide/types'

export const VIEW = { width: 1100, height: 481 } as const

const FRAME = { stand: 1, ready: 4, strike: 5, special: 6, fallen: 7 } as const
const HOME: Point = { x: 690, y: 268 }
const FOE: Point = { x: 372, y: 372 }
const LIFT = 70
const PARTNER_WEIGHT = 0.9
const STRIKES = 3
const STRIKE_CYCLE = 1.6
const WINDUP_AT = 0.4
const FIRE_AT = 0.85
const RECOVER_AT = 1.2
const WALK_FPS = 7
const FADE = 0.35
const SPECIAL_ON = 0.5
const SPECIAL_OFF = 3.1

interface Body extends Pose {
  id: GuideId | 'ore'
  sprite: Sprite
  frame: number
  flying: boolean
  health: number
  shake: number
  falling: boolean
}

interface Flight {
  shot: Shot
  from: Point
  to: Point
  share: number
  onLand: (() => void) | null
}

interface Ring {
  color: string
  at: Point
  age: number
  reach: number
}

interface Beam {
  color: string
  width: number
  from: () => Point
  to: () => Point
  age: number
  life: number
}

export type Cast = ReadonlyMap<GuideId | 'ore', Sprite>

const APPROACH = 1.5
const JUMP = 0.28
const JUMP_HEIGHT = 46
const clamp = (v: number): number => Math.max(0, Math.min(1, v))
const ease = (v: number): number => 1 - (1 - clamp(v)) ** 3
const mix = (a: number, b: number, t: number): number => a + (b - a) * t

const seeded = (): (() => number) => {
  let state = 7
  return () => {
    state = (state * 16807) % 2147483647
    return state / 2147483647
  }
}

const enemyOf = (show: Performance, unit: GuideId): GuideId | 'ore' | null => show.target ?? findUnit(unit)?.beats[0]?.id ?? null
const partnerOf = (show: Performance, unit: GuideId, action: ActionId): GuideId | 'ore' | null => (action === 'attack' ? show.helps : undefined) ?? enemyOf(show, unit)

export const castOf = (unit: GuideId): (GuideId | 'ore')[] => {
  const show = PERFORMANCES[unit]
  return [...new Set([unit, partnerOf(show, unit, 'attack'), enemyOf(show, unit), show.attack.emerge?.id ?? null, show.special.emerge?.id ?? null].filter((id) => id !== null))]
}

const flies = (id: GuideId | 'ore'): boolean => id !== 'ore' && PERFORMANCES[id].flying === true

export class Scene {
  action: ActionId = 'move'
  finished = false
  private readonly show: Performance
  private readonly unit: GuideId
  private readonly random = seeded()
  private particles = new Particles(this.random)
  private actor!: Body
  private partner: Body | null = null
  private extras: Body[] = []
  private flights: Flight[] = []
  private rings: Ring[] = []
  private beams: Beam[] = []
  private clock = 0
  private before = 0
  private time = 0
  private glow = 0

  constructor(unit: GuideId, private readonly cast: Cast) {
    this.unit = unit
    this.show = PERFORMANCES[unit]
    this.start('move')
  }

  start(action: ActionId): void {
    this.action = action
    this.finished = false
    this.clock = this.before = 0
    this.glow = 0
    this.particles = new Particles(this.random)
    this.extras = []
    this.flights = []
    this.rings = []
    this.beams = []
    const { size } = framesOf(this.unit)
    const largest = Math.max(size, ...castOf(this.unit).filter((id) => id !== this.unit).map((id) => framesOf(id).size * PARTNER_WEIGHT))
    const zoom = Math.min((142 + size * 0.45) / size, (flies(this.unit) ? 215 : 250) / largest)
    const partner = partnerOf(this.show, this.unit, action)
    this.actor = this.body(this.unit, { x: HOME.x, y: HOME.y + (flies(this.unit) ? 44 : 0) }, zoom, false)
    this.partner = partner && this.needsPartner(action) ? this.body(partner, FOE, zoom, !this.helping) : null
    if (this.partner && this.helping) this.partner.health = 0.25
  }

  advance(dt: number): void {
    this.time += dt
    this.before = this.clock
    this.clock += dt
    this.settle(dt)
    if (this.action === 'move') this.move()
    else if (this.action === 'attack') this.attack(dt)
    else if (this.action === 'special') this.special(dt)
    else this.fall(dt)
    this.advanceEffects(dt)
  }

  draw(ctx: CanvasRenderingContext2D, field: CanvasImageSource): void {
    ctx.drawImage(field, 0, 0, VIEW.width, VIEW.height)
    const bodies = [this.actor, ...(this.partner ? [this.partner] : []), ...this.extras].sort((a, b) => Number(a.lift > 8) - Number(b.lift > 8) || a.y - b.y)
    for (const b of bodies) b.sprite.shadow(ctx, b.frame, b)
    this.drawLight(ctx)
    this.drawRings(ctx)
    for (const b of bodies) b.sprite.draw(ctx, b.frame, { ...b, x: b.x + (b.shake > 0 ? Math.sin(this.time * 70) * b.shake * 5 : 0), lift: b.lift + this.hover(b) })
    this.particles.draw(ctx, true)
    this.particles.draw(ctx, false)
    this.drawBeams(ctx)
    this.drawFlights(ctx)
    if (this.partner && this.partner.id !== 'ore') this.drawHealth(ctx, this.partner)
  }

  private get helping(): boolean {
    return this.show.helps !== undefined && this.action === 'attack'
  }

  get targetDefeated(): boolean {
    return this.partner?.falling === true
  }

  get isSound(): boolean {
    return [this.actor, ...(this.partner ? [this.partner] : []), ...this.extras].every((b) => [b.x, b.y, b.lift, b.alpha, b.health].every(Number.isFinite) && b.lift > -1 && b.alpha >= 0 && b.alpha <= 1)
  }

  private needsPartner(action: ActionId): boolean {
    const { special } = this.show
    if (action === 'attack') return true
    if (action !== 'special') return false
    return Boolean(special.shot ?? special.beam ?? special.pull ?? special.dash) || special.ring?.at === 'foe' || special.steady?.at === 'foe' || (special.sprays ?? []).some((s) => s.at === 'foe') || special.emerge !== undefined
  }

  private body(id: GuideId | 'ore', at: Point, zoom: number, mirrored: boolean): Body {
    const flying = flies(id)
    return { id, sprite: this.cast.get(id) as Sprite, x: at.x, y: at.y, height: framesOf(id).size * zoom, lift: flying ? LIFT : 0, mirrored, alpha: 1, swell: 1, tilt: 0, flash: 0, frame: id === 'ore' ? 0 : FRAME.stand, flying, health: 1, shake: 0, falling: false }
  }

  private cue(at: number): boolean {
    return this.before < at && this.clock >= at
  }

  private hover(b: Body): number {
    return b.flying && !b.falling ? Math.sin(this.time * 2.4 + b.x) * 4 : 0
  }

  private stride(b: Body, pace = 1): void {
    const step = this.time * WALK_FPS * pace
    b.frame = Math.floor(step) % 4
    b.lift = (b.flying ? LIFT : 0) + (b.flying ? 0 : Math.abs(Math.sin((step * Math.PI) / 2)) * b.height * 0.025)
  }

  private get reach(): number {
    const width = (b: Body): number => (b.height * (framesOf(b.id).still[0] ?? 1)) / (framesOf(b.id).still[1] ?? 1)
    return this.partner ? width(this.actor) * 0.42 + width(this.partner) * 0.36 : 120
  }

  private move(): void {
    const speed = this.actor.height > 200 ? 92 : 150
    const travelled = this.clock * speed
    this.actor.x = 860 - travelled * 0.92
    this.actor.y = (this.actor.flying ? 262 : 214 + Math.max(0, this.actor.height - 170) * 0.8) + travelled * 0.27
    this.stride(this.actor, speed / 150)
    if (!this.actor.flying && Math.floor(this.time * 6) !== Math.floor((this.time - 1 / 60) * 6)) this.spray({ color: '#d8c3a0', at: 'self', count: 1, speed: 26, rise: 12, size: 15, life: 0.7, solid: true }, this.actor, 2)
    this.actor.alpha = clamp(this.clock / FADE) * clamp((this.actor.x - 60) / 90)
    if (this.actor.x < 62) this.finished = true
  }

  private attack(dt: number): void {
    const { attack, melee } = this.show
    const partner = this.partner as Body
    const approach = melee ? APPROACH : 0.3
    if (this.clock < approach) {
      if (melee) this.closeIn(this.clock / approach)
      this.actor.alpha = clamp(this.clock / FADE)
      partner.alpha = this.actor.alpha
      return
    }
    const strikes = this.show.suicide ? 1 : STRIKES
    const since = this.clock - approach
    const round = Math.floor(since / STRIKE_CYCLE)
    const end = approach + strikes * STRIKE_CYCLE
    if (round < strikes) this.strike(attack, since - round * STRIKE_CYCLE, approach + round * STRIKE_CYCLE, 1 / strikes, dt)
    else if (!attack.ride) this.actor.frame = FRAME.stand
    if (this.clock > end + 1.5) this.leave(end + 1.5)
  }

  private closeIn(share: number): void {
    const partner = this.partner as Body
    this.actor.x = mix(HOME.x + 60, partner.x + this.reach, ease(share))
    this.actor.y = mix(HOME.y - 24, partner.y - 8, ease(share)) + (this.actor.flying ? 30 : 0)
    if (share < 0.85) this.stride(this.actor)
    else this.rest()
  }

  private rest(): void {
    this.actor.frame = FRAME.stand
    this.actor.lift = this.actor.flying ? LIFT : 0
  }

  private strike(effect: Effect, t: number, base: number, damage: number, dt: number): void {
    const actor = this.actor
    if (this.show.suicide) actor.swell = 1 + 0.22 * clamp((t - WINDUP_AT) / (FIRE_AT - WINDUP_AT)) * Number(t < FIRE_AT)
    actor.frame = t < WINDUP_AT ? FRAME.stand : t < FIRE_AT ? FRAME.ready : t < RECOVER_AT ? FRAME.strike : FRAME.stand
    if (effect.leap) actor.lift = t > FIRE_AT - 0.2 && t < RECOVER_AT ? Math.sin((Math.PI * (t - FIRE_AT + 0.2)) / (RECOVER_AT - FIRE_AT + 0.2)) * 34 : 0
    if (this.show.suicide && t > RECOVER_AT) actor.alpha = 0
    if (effect.steady && t > FIRE_AT) this.pour(effect.steady, dt)
    if (effect.cone && t > FIRE_AT && t < RECOVER_AT) this.particles.flame(actor.sprite.muzzle(actor), this.centre(this.partner as Body), effect.cone.inner, effect.cone.outer)
    if (effect.ride) this.ride(this.clock - this.latchAt)
    if (this.cue(base + FIRE_AT)) this.release(effect, damage)
  }

  private get latchAt(): number {
    return APPROACH + FIRE_AT
  }

  private ride(since: number): void {
    const { actor, partner } = this
    if (!partner || since < -JUMP) return
    const share = clamp(1 + since / JUMP)
    actor.x = mix(partner.x + this.reach, partner.x, share)
    actor.y = mix(partner.y - 8, partner.y + 1, share)
    actor.lift = Math.sin(Math.PI * share) * JUMP_HEIGHT
    actor.mirrored = share >= 1
    actor.frame = share < 1 ? FRAME.ready : FRAME.strike
    if (share >= 1) actor.x += partner.shake > 0 ? Math.sin(this.time * 70) * partner.shake * 5 : 0
  }

  private release(effect: Effect, damage: number): void {
    const partner = this.partner
    const land = (): void => {
      if (!partner) return
      for (const s of effect.sprays ?? []) this.spray(s, s.at === 'foe' ? partner : this.actor)
      if (effect.ring?.at === 'foe') this.ring(effect.ring.color, partner)
      this.affect(partner, damage, effect)
    }
    if (effect.ring?.at === 'self') this.ring(effect.ring.color, this.actor)
    if (effect.beam && partner) this.beams.push({ ...effect.beam, from: () => (effect.beam?.from === 'self' ? this.centre(this.actor) : this.actor.sprite.muzzle(this.actor)), to: () => this.centre(partner), age: 0, life: effect.pull ? 1.1 : 0.32 })
    if (effect.emerge) this.emerge(effect.emerge.id, effect.emerge.scale, damage)
    if (effect.shot && partner) this.launch(effect.shot, partner, land)
    else if (!effect.emerge) land()
    else for (const s of effect.sprays ?? []) this.spray(s, s.at === 'foe' && partner ? partner : this.actor)
  }

  private launch(shot: Shot, partner: Body, land: () => void): void {
    const count = shot.count ?? 1
    const from = shot.from === 'self' ? this.centre(this.actor) : this.actor.sprite.muzzle(this.actor)
    const to = this.centre(partner)
    const spread = shot.spread ?? 0
    for (let i = 0; i < count; i++) {
      const off = count > 1 ? i / (count - 1) - 0.5 : 0
      this.flights.push({ shot, from: { x: from.x + off * spread * 0.4, y: from.y + off * spread * 0.3 }, to: { x: to.x + off * spread, y: to.y - off * spread * 0.5 }, share: -i * 0.05, onLand: i === 0 ? land : null })
    }
  }

  private emerge(id: GuideId, scale: number, damage: number): void {
    const sprite = this.cast.get(id)
    if (!sprite) return
    const count = scale < 0.7 ? 3 : 1
    const zoom = (this.actor.height / framesOf(this.unit).size) * scale
    for (let i = 0; i < count; i++) {
      const b = this.body(id, { x: this.actor.x - 26 + i * 20, y: this.actor.y + 6 + i * 9 }, zoom, false)
      b.health = damage
      b.alpha = 0
      this.extras.push(b)
    }
  }

  private affect(partner: Body, damage: number, effect: Effect): void {
    if (this.helping) {
      partner.health = Math.min(1, partner.health + damage * 0.8)
      partner.flash = 0.5
      return
    }
    partner.flash = 0.5
    if (partner.id === 'ore') return
    partner.shake = effect.hold ? 1.4 : 0.35
    partner.health = Math.max(0, partner.health - damage * 1.01)
    if (partner.health <= 0.02) this.topple(partner)
  }

  private topple(b: Body): void {
    if (b.falling) return
    b.falling = true
    b.health = 0
    b.frame = FRAME.fallen
    this.spray({ color: '#cbb596', at: 'self', count: 10, speed: 70, rise: 24, size: 20, life: 0.9, solid: true }, b, 4)
  }

  private leave(from: number): void {
    const share = clamp((this.clock - from) / FADE)
    this.actor.alpha = Math.min(this.actor.alpha, 1 - share)
    if (this.partner) this.partner.alpha = 1 - share
    for (const b of this.extras) b.alpha = Math.min(b.alpha, 1 - share)
    if (share >= 1) this.finished = true
  }

  private special(dt: number): void {
    const { special } = this.show
    const actor = this.actor
    const t = this.clock
    const on = t > SPECIAL_ON && t < SPECIAL_OFF
    actor.alpha = clamp(t / FADE)
    if (this.partner) this.partner.alpha = actor.alpha
    this.rest()
    if (on) actor.frame = FRAME.special
    this.glow = special.light ? clamp((t - SPECIAL_ON) * 2) * clamp((SPECIAL_OFF - t) * 3) : 0
    if (special.hide) actor.alpha *= 1 - 0.86 * clamp((t - SPECIAL_ON - 0.3) * 1.4) * clamp((SPECIAL_OFF - t) * 4)
    if (special.dash) this.dash(special, (t - SPECIAL_ON) / 1.1)
    if (on && special.steady) this.pour(special.steady, dt)
    if (this.cue(SPECIAL_ON + 0.25)) this.release(special, 0.2)
    if (this.cue(SPECIAL_ON + 1.45) && !special.dash && !special.pull) this.release({ ...special, sprays: [] }, 0.1)
    if (special.pull && this.partner) this.drag(this.partner, clamp((t - SPECIAL_ON - 0.25) / 1.2))
    if (t > SPECIAL_OFF + 0.4) this.leave(SPECIAL_OFF + 0.4)
  }

  private dash(effect: Effect, share: number): void {
    const s = ease(share)
    this.actor.x = mix(HOME.x + 70, FOE.x + this.reach * 0.95, s)
    this.actor.y = mix(HOME.y - 30, FOE.y - 6, s)
    if (effect.leap) this.actor.lift = Math.sin(Math.PI * clamp(share)) * 90
  }

  private drag(partner: Body, share: number): void {
    partner.lift = partner.flying ? mix(LIFT, 14, ease(share)) : mix(0, 64, ease(share))
    partner.tilt = Math.sin(this.time * 9) * 0.06 * share
  }

  private fall(dt: number): void {
    const actor = this.actor
    const t = this.clock
    actor.alpha = clamp(t / FADE)
    if (t < 1) {
      this.rest()
      if (this.cue(0.6)) {
        actor.flash = 0.9
        actor.shake = 0.5
        this.spray({ color: '#ffe9b0', at: 'self', count: 12, speed: 200, rise: 70, size: 3, life: 0.4 }, actor)
      }
      return
    }
    actor.frame = FRAME.fallen
    actor.falling = true
    if (actor.flying) actor.lift = LIFT * (1 - clamp((t - 1) / 0.55) ** 2)
    const landed = actor.flying ? 1.55 : 1.05
    if (this.cue(landed)) this.spray({ color: '#cbb596', at: 'self', count: 18, speed: 110, rise: 26, size: 24, life: 1.1, solid: true }, actor, 4)
    if (t > 3.6) this.leave(3.6)
    if (dt > 0 && t < landed) actor.tilt = 0
  }

  private settle(dt: number): void {
    for (const b of [this.actor, ...(this.partner ? [this.partner] : [])]) {
      b.flash = Math.max(0, b.flash - dt * 3.4)
      b.shake = Math.max(0, b.shake - dt)
      if (b !== this.actor && b.falling && b.lift > 0) b.lift = Math.max(0, b.lift - dt * 190)
    }
    for (const b of this.extras) this.march(b, dt)
  }

  private march(b: Body, dt: number): void {
    const goal = this.partner && !this.helping ? { x: this.partner.x + 46, y: this.partner.y + 8 } : { x: FOE.x - 60, y: FOE.y + 40 }
    const away = Math.hypot(goal.x - b.x, goal.y - b.y)
    b.alpha = Math.min(1, b.alpha + dt * 4)
    if (away > 8) {
      b.x += ((goal.x - b.x) / away) * dt * 210
      b.y += ((goal.y - b.y) / away) * dt * 210
      this.stride(b, 1.6)
      return
    }
    b.frame = Math.floor(this.time * 4) % 2 ? FRAME.strike : FRAME.ready
    b.lift = 0
    if (b.health > 0 && this.partner && !this.helping) {
      this.affect(this.partner, b.health / 3, {})
      b.health = 0
    } else if (!this.partner || this.helping) b.frame = FRAME.stand
  }

  private centre(b: Body): Point {
    return { x: b.x, y: b.y - b.lift - b.height * (b.falling ? 0.2 : 0.45) }
  }

  private spray(spray: Spray, b: Body, height = b.lift + b.height * 0.42): void {
    this.particles.emit(spray, { x: b.x, y: b.y }, height, b.height / 120)
  }

  private pour(spray: Spray, dt: number): void {
    if (this.random() > dt * 22) return
    const place: Record<Place, () => void> = {
      self: () => this.spray(spray, this.actor),
      foe: () => this.spray(spray, this.partner ?? this.actor, spray.solid ? 16 : undefined),
      muzzle: () => this.particles.emit(spray, this.actor.sprite.muzzle(this.actor), 0, 0.3),
    }
    place[spray.at]()
  }

  private ring(color: string, b: Body): void {
    this.rings.push({ color, at: { x: b.x, y: b.y }, age: 0, reach: 90 + b.height * 0.7 })
  }

  private advanceEffects(dt: number): void {
    this.particles.advance(dt)
    for (const f of this.flights) {
      const length = Math.hypot(f.to.x - f.from.x, f.to.y - f.from.y)
      const was = f.share
      f.share += (dt * (f.shot.speed ?? 900)) / Math.max(60, length)
      if (f.shot.trail && f.share > 0) {
        const at = this.along(f, f.share)
        this.particles.emit({ color: f.shot.trail === 'smoke' ? '#8a7f78' : f.shot.color, at: 'muzzle', count: 1, speed: 12, rise: 8, size: f.shot.trail === 'smoke' ? 13 : 7, life: 0.4, solid: f.shot.trail === 'smoke' }, at, 0, 0.1)
      }
      if (was < 1 && f.share >= 1) f.onLand?.()
    }
    this.flights = this.flights.filter((f) => f.share < 1)
    for (const r of this.rings) r.age += dt
    this.rings = this.rings.filter((r) => r.age < 0.8)
    for (const b of this.beams) b.age += dt
    this.beams = this.beams.filter((b) => b.age < b.life)
  }

  private along(f: Flight, share: number): Point {
    const s = clamp(share)
    return { x: mix(f.from.x, f.to.x, s), y: mix(f.from.y, f.to.y, s) - Math.sin(Math.PI * s) * (f.shot.arc ?? 0) }
  }

  private drawFlights(ctx: CanvasRenderingContext2D): void {
    ctx.save()
    ctx.lineCap = 'round'
    for (const f of this.flights) {
      if (f.share <= 0) continue
      const head = this.along(f, f.share)
      const tail = this.along(f, f.share - 0.09)
      const size = f.shot.size ?? 4
      if (f.shot.trail || f.shot.color !== '#3a2e33') ctx.drawImage(softDot(f.shot.color), head.x - size * 4, head.y - size * 4, size * 8, size * 8)
      ctx.strokeStyle = f.shot.color
      ctx.lineWidth = size
      ctx.beginPath()
      ctx.moveTo(tail.x, tail.y)
      ctx.lineTo(head.x, head.y)
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawBeams(ctx: CanvasRenderingContext2D): void {
    ctx.save()
    ctx.lineCap = 'round'
    for (const b of this.beams) {
      const from = b.from()
      const to = b.to()
      const fade = 1 - b.age / b.life
      const strokes: [number, string, number][] = b.width > 2 ? [[b.width * 3, b.color, 0.22], [b.width * 1.4, b.color, 0.6], [b.width * 0.5, '#ffffff', 0.95]] : [[b.width, b.color, 1]]
      for (const [width, color, alpha] of strokes) {
        ctx.globalAlpha = alpha * Math.min(1, fade * 2)
        ctx.strokeStyle = color
        ctx.lineWidth = width
        ctx.beginPath()
        ctx.moveTo(from.x, from.y)
        ctx.lineTo(to.x, to.y)
        ctx.stroke()
      }
    }
    ctx.restore()
  }

  private drawRings(ctx: CanvasRenderingContext2D): void {
    ctx.save()
    for (const r of this.rings) {
      const share = r.age / 0.8
      ctx.globalAlpha = (1 - share) * 0.85
      ctx.strokeStyle = r.color
      ctx.lineWidth = 7 * (1 - share) + 1
      ctx.beginPath()
      ctx.ellipse(r.at.x, r.at.y, r.reach * ease(share), r.reach * 0.48 * ease(share), 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    ctx.restore()
  }

  private drawLight(ctx: CanvasRenderingContext2D): void {
    const { light } = this.show.special
    if (!light || this.glow <= 0) return
    const down = light.shape === 'down'
    const reach = down ? 105 : 250
    const at = down ? { x: this.actor.x - 60, y: this.actor.y + 16 } : { x: this.actor.x, y: this.actor.y }
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = this.glow * 0.62
    ctx.drawImage(softDot(light.color), at.x - reach, at.y - reach * 0.5, reach * 2, reach)
    ctx.restore()
  }

  private drawHealth(ctx: CanvasRenderingContext2D, b: Body): void {
    if (b.alpha < 0.05 || b.falling) return
    const width = Math.max(44, Math.min(110, b.height * 0.5))
    const top = b.y - b.lift - b.height - 14
    ctx.save()
    ctx.globalAlpha = b.alpha
    ctx.fillStyle = '#16111a'
    ctx.fillRect(b.x - width / 2 - 1.5, top - 1.5, width + 3, 8)
    ctx.fillStyle = this.helping ? '#6fe39a' : '#ff7a5c'
    ctx.fillRect(b.x - width / 2, top, width * b.health, 5)
    ctx.restore()
  }
}
