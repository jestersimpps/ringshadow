import { CRUNCH } from '@render/clash/contact'
import { isFlesh, ROLES, type Tint } from '@render/flat/acting'
import type { Atlas } from '@render/flat/atlas'
import { BILE, SOIL, STEEL, type Canvas } from '@render/flat/canvas'
import { SIN } from '@render/flat/field'
import { LAYER, WHITE, viewSlot, type Figure } from '@render/flat/painter'
import type { EntityId, SimEvent, Unit } from '@sim/types'

type Prey = Extract<SimEvent, { kind: 'swallowed' }>
interface Bite {
  born: number
  x: number
  z: number
  prey: Prey[]
  bitten: number
  heading?: number
}
const ease = (t: number) => {
  const k = Math.max(0, Math.min(1, t))
  return k * k * (3 - 2 * k)
}
const slots = [0.76, 0.22, -0.28, -0.77]
const turns = [-0.96, 0.68, -0.52, 1.14]
const delays = [0, 0.1, 0.2, 0.3]
const RESCUE = 0.32
// Track the sprites after simulation removal. One mouth owns the whole group,
// including when two Old Hungers surface on the same tick.
export class Undertow {
  private bites = new Map<EntityId, Bite>()
  private freed = new Map<EntityId, { x: number; y: number; born: number }>()
  constructor(
    private on: Canvas,
    private atlas: Atlas,
    private tints: Tint[],
  ) {}
  open(e: Extract<SimEvent, { kind: 'lands' }>) {
    const { clock, groundAt, bursts } = this.on
    this.bites.set(e.sourceId, { x: e.x, z: e.y, born: clock, prey: [], bitten: 0 })
    const y = groundAt(e.x, e.y)
    if (!this.on.inView(e.x, y, e.y)) return
    // Falling grit closes over the open pit as the last legs come down.
    for (let i = 0; i < 6; i++) {
      const dx = Math.cos(i * 2.4),
        dz = Math.sin(i * 2.4)
      bursts.add({
        name: 'dust',
        x: e.x + dx * 1.74,
        y,
        z: e.y + dz * 1.14,
        scale: 1.04,
        span: 0.51,
        delay: 0.42 + 0.056 * i,
        tint: SOIL,
        fade: 0.68,
        drift: [-dx * 1.63, 0.24, -dz * 1.02],
        ahead: 0.13,
        priority: 'detail',
      })
    }
    for (let i = 0; i < 13; i++) {
      const a = i * 2.4,
        dx = Math.cos(a),
        dz = Math.sin(a),
        v = 1.6 + (i % 4) * 0.55
      bursts.add({
        name: 'stone',
        x: e.x + dx,
        y: y + 0.08,
        z: e.y + dz * 0.74,
        span: 0.46 + (i % 3) * 0.09,
        scale: 0.27 + (i % 4) * 0.085,
        tint: SOIL,
        drift: [dx * v, 4 + (i % 5) * 0.8, dz * v],
        gravity: 16,
        whirl: 4 * dx,
        priority: 'detail',
      })
    }
  }
  catch(e: Prey) {
    this.bites.get(e.sourceId)?.prey.push(e)
  }
  rescue(id: EntityId, from: { x: number; y: number }) {
    this.freed.set(id, { ...from, born: this.on.clock })
  }
  tick() {
    for (const [id, b] of this.bites) if (this.on.clock - b.born >= 1.32 || !this.on.world.combatant(id)) this.bites.delete(id)
    for (const [id, r] of this.freed) if (this.on.clock - r.born >= RESCUE) this.freed.delete(id)
  }
  dive(u: Unit, x: number, z: number, alpha: number, heading: number) {
    const age = this.on.world.time - u.status.stanceFrom + alpha / 20
    const sheet = this.atlas.sheets.get('hunger')
    if (!sheet || age >= 0.32) return
    const k = ease(age / 0.32)
    const ground = this.on.groundAt(x, z)
    this.on.painter.figure({
      sheet,
      x,
      y: ground - 1.82 * k,
      z,
      heading,
      order: z,
      clip: 'attack',
      frame: Math.floor(4 * k),
      cropBottom: -1.64 + 2.94 * k,
      scale: 1,
      shade: 1 - k,
      ground,
      spin: 0,
      flash: 0,
      glow: 0,
      fade: 1 - ease((k - 0.76) / 0.24),
      tone: 1 - 0.42 * k,
      tint: this.tints[u.owner],
    })
  }
  draw(u: Unit, f: Figure): boolean {
    if (this.freed.size) {
      const r = this.freed.get(u.id)
      if (r) {
        const k = (this.on.clock - r.born) / RESCUE
        f.x += (r.x - f.x) * (1 - ease(k))
        f.z += (r.y - f.z) * (1 - ease(k))
        f.y += (1 - k) * (1.3 + 3 * k)
        f.order += 2 * (1 - k)
        f.spin += Math.cos(f.heading) * 0.34 * (1 - k)
      }
    }
    if (u.def.id !== 'hunger') return false
    const b = this.bites.get(u.id)
    if (!b) return false
    const { painter, clock, groundAt } = this.on
    const age = clock - b.born
    b.heading ??= f.heading
    const yaw = f.heading - b.heading
    f.heading = b.heading + Math.atan2(Math.sin(yaw), Math.cos(yaw)) * ease((age - 0.69) / 0.39)
    const up = ease(age / 0.19),
      close = ease((age - CRUNCH + 0.06) / 0.115)
    const chew = b.prey.length ? 0.4 * Math.sin(Math.PI * ease((age - 0.68) / 0.16)) + 0.23 * Math.sin(Math.PI * ease((age - 0.87) / 0.15)) : 0
    const mouth = ease(age / 0.21) * (1 - close) + chew
    const settle = ease((age - 0.76) / 0.32)
    // Keep the carapace rigid. Only the thrust, recoil and baked attack
    // frames change the silhouette. No camera movement or random offsets.
    if (age < 0.99) {
      f.clip = 'attack'
      f.frame = Math.min(9, Math.floor(3.9 * up + close * 2 + settle * 4))
    } else if (f.clip === 'idle' && age < 1.24) {
      f.clip = 'run'
      f.frame = 2 + Math.floor((age - 0.99) * 15)
    }
    f.spin = 0
    const rise = 0.33 * up * (1 - ease((age - 0.19) / 0.17)) - 1.83 * (1 - up)
    f.y += rise
    f.fade *= ease(age / 0.055)
    f.shade *= up
    const ground = groundAt(b.x, b.z)
    const hole = this.atlas.sheets.get('sinkhole')
    if (hole)
      painter.figure({
        ...f,
        sheet: hole,
        x: b.x,
        y: ground,
        z: b.z,
        heading: 0,
        clip: 'idle',
        frame: 0,
        scale: 2.8 + 1.5 * up - 1.12 * ease((age - 0.42) / 0.62),
        squash: 1.55,
        order: LAYER.corpse + b.z,
        shade: 0,
        fade: (1 - settle) * (1 - 0.48 * ease((age - 0.38) / 0.46)),
        tint: WHITE,
        flash: 0,
        glow: 0,
      })
    if (age < 0.31) {
      painter.figure({ ...f, cropBottom: -0.16 - 1.78 * ease((age - 0.11) / 0.2) - rise * 0.57 })
      const lip = this.atlas.sheets.get('sinkhole_lip')
      if (lip)
        painter.figure({
          ...f,
          sheet: lip,
          x: b.x,
          y: ground,
          z: b.z,
          heading: 0,
          clip: 'idle',
          frame: 0,
          scale: 2.8 + 1.5 * up,
          squash: 1.55,
          order: f.order + 0.01,
          shade: 0,
          fade: 1 - ease((age - 0.17) / 0.14),
          tint: WHITE,
          flash: 0,
          glow: 0,
        })
    } else painter.figure(f)
    if (age > 0.82 && b.prey.some((t) => t.defId === 'linesman' || t.defId === 'sapper')) {
      const helmet = this.atlas.sheets.get('lost_helm')
      const flight = Math.min(1, (age - 0.82) / 0.43)
      if (helmet)
        painter.figure({
          ...f,
          sheet: helmet,
          clip: 'idle',
          frame: 0,
          heading: 0,
          scale: 0.39,
          x: b.x + 2.06 * flight,
          z: b.z + 0.9 * flight,
          y: ground + (1 - flight) * (1.4 + 5.4 * flight),
          shade: 0,
          spin: -flight * 7.2,
          order: f.order + 1.5,
          tint: WHITE,
          glow: 0,
          flash: 0,
          fade: 1 - ease((age - 1.21) / 0.1),
        })
    }
    if (age > 1.03) return true
    const way = (2 * Math.PI) / f.sheet.info.ways
    const heading = viewSlot(f.sheet.info, f.clip, f.heading) * way
    const a = Math.atan2(-SIN * Math.sin(heading), Math.cos(heading))
    const c = Math.cos(a),
      s = Math.sin(a)
    const shift = f.frame >= 5 ? 0.28 : f.frame >= 3 ? -0.23 : -0.07
    const x = f.x + shift * Math.cos(heading),
      z = f.z + shift * Math.sin(heading)
    const y = f.y + 1.27
    const fade = up * (1 - ease((age - 0.61) / 0.075)) + chew * 1.6
    const layer = (key: string, offset: number, order: number, squash: number) => {
      const sheet = this.atlas.sheets.get(key)
      if (sheet)
        painter.figure({
          ...f,
          sheet,
          clip: 'idle',
          frame: 0,
          heading: 0,
          x: x - s * offset,
          y,
          z: z - (c * offset) / SIN,
          order: f.order + order,
          scale: 2.04 * f.scale,
          squash,
          spin: a,
          shade: 0,
          tint: WHITE,
          flash: 0,
          glow: 0,
          fade,
        })
    }
    layer('gullet_inside', 0, 0.02, 0.28 + 0.86 * mouth)
    layer('fang_far', 0.03 + 0.23 * mouth, 0.04, 1)
    for (const t of b.prey) {
      const offset = slots[t.slot] ?? 0
      const delay = delays[t.slot] ?? 0
      const k = ease((age - delay * 0.5) / 0.37)
      const sink = ease((age - 0.327 - delay * 0.68) / 0.154)
      const along = offset * (1 - 0.48 * sink)
      const tx = x + c * along,
        tz = z - (s * along) / SIN
      const role = ROLES[t.defId]
      if (age >= CRUNCH + delay * 0.3 && !(b.bitten & (1 << t.slot))) {
        b.bitten |= 1 << t.slot
        const flesh = !role || isFlesh(role)
        const tint = flesh ? (role?.blood ?? BILE) : STEEL
        for (let j = 0; j < 4; j++)
          this.on.bursts.add({
            name: flesh ? (j === 0 ? 'gore' : 'glob') : 'spark',
            x: tx,
            y,
            z: tz,
            span: 0.29 + j * 0.045,
            scale: j === 0 ? 0.63 : 0.24 + 0.056 * j,
            tint,
            drift: [offset * (2 + j), 1.2 + j * 0.64, (j % 2 ? 1 : -1) * 1.3],
            gravity: 13,
            additive: flesh ? 0 : 0.75,
            ahead: 1.4,
          })
      }
      if (sink >= 1) continue
      const px = t.x + (tx - t.x) * k,
        pz = t.y + (tz - t.y) * k
      const base = groundAt(t.x, t.y)
      // Offset the apex by a tenth per captive, with a shorter fall for the last.
      const flight = Math.max(0, Math.min(1, (age - delay * 0.74) / (0.3 + delay * 0.52)))
      const py = base + (y - base) * k + 4 * flight * (1 - flight) * (0.94 + 0.32 * ((t.slot + 1) % 3)) - 0.31 * sink
      const sheet = this.atlas.sheets.get(t.defId)
      const order = f.order + (k < 0.6 ? 0.18 : 0.07) + t.slot * 0.01
      if (sheet && role) {
        painter.figure({
          ...f,
          sheet,
          clip: k < 0.06 ? 'idle' : 'death',
          frame: Math.floor(3.2 * Math.sqrt(k) + sink),
          heading: t.facing,
          x: px,
          y: py,
          z: pz,
          order,
          scale: role.scale * (1 - 0.55 * sink),
          ground: base,
          spin: (turns[t.slot] ?? 0.5) * Math.sin(flight * 1.95) * (1 - 0.6 * sink),
          shade: 1 - k,
          fade: 1 - sink ** 3,
          tone: 1 - 0.6 * sink,
          tint: this.tints[t.owner],
          flash: 0,
          glow: 0,
        })
      } else if (t.defId === 'larva') {
        painter.effect({
          name: 'larva',
          x: px,
          y: py,
          z: pz,
          order,
          scale: 0.8,
          spin: 0,
          frame: 0,
          fade: 1 - sink,
          tint: WHITE,
          lift: 0.3,
          additive: 0,
        })
      }
    }
    layer('fang_near', -0.02 - 0.19 * mouth, 0.15, 1.24)
    return true
  }
}
