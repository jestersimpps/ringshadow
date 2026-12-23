import { MOVES, type Move } from '@render/clash/contact'
import { STEEL, type Canvas } from '@render/flat/canvas'
import type { Figure } from '@render/flat/painter'
import type { SheetInfo } from '@render/flat/types'
import { isUnitId } from '@sim/factions'
import type { Combatant, EntityId, SimEvent, Unit } from '@sim/types'

interface Contact {
  attacker: Unit['def']['id']
  born: number
  firstFrame?: number
  deflected: boolean
  target: EntityId
  move: Move
  x: number
  z: number
  side: number
  checked: boolean
}
const clamp = (k: number) => Math.max(0, Math.min(1, k))
const release = (age: number, m: Move) => clamp((age - m.hold) / m.recovery)
const REPLY = 0.55
const occupied = (u: Unit) => u.rides || u.status.lifted || u.status.stance === 'open' || u.status.stance === 'nest'
// Impacts are delivered before the render clock advances. Show the contact
// cell once even when a whole bite or cut fits between two frames.
const strikeAge = (h: Contact, now: number) => (h.firstFrame === now ? 0 : now - h.born)

export class Melee {
  private strikes = new Map<EntityId, Contact>()
  private reactions = new Map<EntityId, Contact>()
  constructor(private on: Canvas) {}
  impact(e: Extract<SimEvent, { kind: 'impact' }>, opponent?: Combatant | null) {
    if (!isUnitId(e.by)) return
    const m = MOVES[e.by]
    if (!m) return
    const { clock, world } = this.on
    const from = world.combatant(e.sourceId)
    const prev = this.strikes.get(e.targetId)
    const reply = prev?.target === e.sourceId && clock - prev.born < REPLY
    const checked = reply && clock - prev.born < 0.105
    const angle = Math.atan2(e.y - e.fromY, e.x - e.fromX)
    const side = reply ? -prev.side : ((from?.attackSeq ?? 0) + e.sourceId) % 2 ? 1 : -1
    const victim = opponent?.id === e.targetId ? opponent : world.combatant(e.targetId)
    const deflected = m.style === 'cut' && !!victim && (victim.kind === 'building' || victim.def.armorClass === 'heavy')
    const hit = { attacker: e.by, born: clock, target: e.targetId, move: m, x: Math.cos(angle), z: Math.sin(angle), side, checked, deflected }
    this.strikes.set(e.sourceId, hit)
    this.reactions.set(e.targetId, hit)
    if (checked) {
      prev.checked = true
      // A single meeting point for simultaneous blows. Both still do damage.
      const x = (e.x + e.fromX) / 2,
        z = (e.y + e.fromY) / 2,
        y = this.on.groundAt(x, z) + 0.74
      if (this.on.inView(x, y, z))
        this.on.bursts.add({ name: 'spark', x, y, z, span: 0.115, scale: 0.66, tint: STEEL, ahead: 1.6, additive: 0.9, priority: 'detail' })
    }
  }
  tick() {
    for (const [id, h] of this.strikes) {
      h.firstFrame ??= this.on.clock
      if (this.on.clock - h.born >= REPLY) this.strikes.delete(id)
    }
    for (const [id, h] of this.reactions) if (this.on.clock - h.born >= 0.26) this.reactions.delete(id)
  }
  // The simulation removes a killed target before we draw the hit. Keep its
  // last position for this swing only, yielding immediately to a new order.
  followThrough(u: Unit, fallen: Combatant): boolean {
    const h = this.strikes.get(u.id)
    if (h?.target !== fallen.id || u.windup > 0 || (u.target && u.target !== fallen.id)) return false
    return (u.action === 'attack' || u.action === 'idle') && this.on.clock - h.born < h.move.hold + h.move.recovery
  }
  // Align the pounce and the baked attack picture on the same simulation tick.
  elapsed(u: Unit, since: number, contact: number): number {
    const h = this.strikes.get(u.id)
    if (!h || u.windup > 0 || (u.target && h.target !== u.target)) return since
    const free = Math.max(0, strikeAge(h, this.on.clock) - h.move.hold)
    // A blade catches on plate. Take the weight back off the leading
    // foot as the edge comes free, before the heavier unit can answer.
    return contact + (h.deflected ? free * 1.6 + Math.min(0.05, free * 1.5) : free)
  }
  larva(u: Unit) {
    const h = this.strikes.get(u.id)
    const age = h ? this.on.clock - h.born : 1
    return h && age < 0.2 ? Math.sin(Math.PI * (0.2 + (0.8 * age) / 0.2)) * 0.25 : 0
  }
  pose(u: Unit, f: Omit<Figure, 'sheet'>, info: SheetInfo, since: number, clubs: boolean) {
    if (occupied(u)) return
    const id = u.def.id
    const m = MOVES[id]
    const { clock } = this.on
    if (m) {
      const h = this.strikes.get(u.id)
      const clip = id === 'linesman' ? 'special' : 'attack'
      const frames = info.clips[clip]?.frames ?? 0
      if (u.windup > 0 && (id !== 'linesman' || clubs) && frames) {
        const span = id === 'linesman' ? 0.2 : u.def.weapon!.windup
        const k = clamp(since / span)
        f.clip = clip
        f.frame = Math.min(m.frame - (m.style === 'burst' ? 0 : 1), Math.floor((m.frame + 1) * k))
      } else if (h && frames && clock - h.born < m.hold + m.recovery) {
        const age = strikeAge(h, clock),
          k = release(age, m)
        if (f.clip !== 'run' || age <= m.hold) {
          f.clip = clip
          f.frame = Math.min(frames - 1, m.frame + (frames - m.frame) * k)
          if (id !== 'hunger' && k < 0.28) f.heading = Math.atan2(h.z, h.x)
          if (h.checked && age < 0.19) f.y -= 0.055 * Math.sin((age * Math.PI) / 0.19)
        }
      } else if (h && f.clip === clip && frames && clock - h.born >= m.hold + m.recovery) {
        f.frame = frames - 1
      } else if (m.style === 'brood' && f.clip === 'attack' && frames) {
        f.frame = m.frame + (frames - m.frame) * release(since - (u.def.weapon?.windup ?? 0), m)
      }
    }
  }

  recover(u: Unit, f: Omit<Figure, 'sheet'>) {
    const h = this.strikes.get(u.id)
    if (!h || occupied(u) || u.windup > 0) return
    const age = strikeAge(h, this.on.clock)
    const k = release(age, h.move)
    if (k >= 1 || f.clip === 'run') return
    if (u.def.id === 'skitter') {
      // The leading legs catch the outside of the shield. Keep them on
      // the near side until the insect has sprung clear.
      const kick = Math.sin(Math.PI * Math.sqrt(k))
      f.x -= h.x * kick * 0.24
      f.z -= h.z * kick * 0.24
      f.y += kick * 0.085
      f.order += 0.12 * (1 - k)
      f.spin += h.x * kick * 0.11
    }
    if (h.checked) return
    const free = Math.sin(k * Math.PI)
    const brace = Math.sin(Math.PI * clamp(age / (h.move.hold + 0.12)))
    // Follow the painted recovery with a short step or a turn of the
    // shoulders. The Bulwark keeps pushing through contact.
    const id = u.def.id
    if (id === 'bulwark' || id === 'skitter') return
    if (id === 'gnaw' || id === 'wirehound' || id === 'tangle') {
      f.x -= h.x * free * 0.055
      f.z -= h.z * free * 0.055
      f.spin += h.side * brace * 0.025
    } else if (id === 'sapper' || id === 'linesman' || id === 'bearer' || id === 'echo') {
      f.spin += h.x * (0.035 * free - 0.018 * brace)
      f.y += 0.025 * free
    }
  }

  react(u: Unit, f: Figure) {
    if (!this.reactions.size) return
    const h = this.reactions.get(u.id)
    const id = u.def.id
    if (!h || id === 'hunger' || u.def.machine || occupied(u)) return
    const k = clamp((this.on.clock - h.born) / 0.26)
    const force = Math.min(1, 0.48 / u.def.radius) * (h.checked ? 0.48 : 1)
    const beat = Math.sin(Math.PI * Math.sqrt(k)) * force
    const kind = h.move.style
    if (h.attacker === 'hunger') {
      f.spin += h.x * beat * 0.055
      f.y -= 0.065 * beat
    } else if (kind === 'slam' || kind === 'drive') {
      f.y -= beat * (kind === 'slam' ? 0.055 : 0.025)
      f.spin -= h.x * beat * 0.04
    } else if (kind === 'cut') {
      if (id === 'breaker') {
        // Drop the plate under the blade and brace for the counter.
        const dip = Math.sin(Math.PI * Math.min(1, k * 1.6)) * (h.checked ? 0.5 : 1)
        f.spin += h.x * 0.045 * dip
        f.y -= 0.055 * dip
      } else f.spin += h.side * h.z * beat * 0.045
    } else if (kind === 'bite' || kind === 'hook') {
      const pull = kind === 'hook' ? 0.065 : 0.035
      const twist = h.side * (h.attacker === 'wirehound' ? 0.048 : 0.02)
      f.spin += (h.x * pull + h.z * twist) * beat
    }
  }
}
