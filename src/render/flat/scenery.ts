import { dressSpillway } from './spillway'
import type { Tint } from '@render/flat/acting'
import type { Atlas } from '@render/flat/atlas'
import { castsShadow, litWindow, windows } from '@render/flat/lanterns'
import { Buildings } from '@render/flat/buildings'
import { AMBER, FACTION_LIGHT, JADE, SOOT, chance, near } from '@render/flat/canvas'
import { COS, SIN, LANDMARKS } from '@render/flat/field'
import { DISTRICTS, FLAT, GIANTS, habitatOf, PLACES, SKYLINE, SPILL, type Habitat } from '@render/flat/places'
import { LAYER, WHITE, type Figure } from '@render/flat/painter'
import type { FlatStage } from '@render/flat/stage'
import { BUILDINGS } from '@sim/factions'
import type { GameMap } from '@sim/map'
import { Rng, valueNoise } from '@sim/rng'
import type { BuildingId, EntityId, Unit } from '@sim/types'

export interface SiteGhost {
  id: BuildingId
  x: number
  y: number
  valid: boolean
}

const GREEN: Tint = [0.46, 1.3, 0.65]
const RED: Tint = [1.55, 0.31, 0.24]

export interface Prop {
  id: string
  x: number
  z: number
  scale: number
  radius: number
  opacity: number
  turn?: number
}

// Only the trunk needs solid ground. A masonry wall needs most of its width.
const SLIM: Readonly<Record<string, number>> = { palm: 0.16, lace: 0.16, bellwood: 0.18, fig: 0.24, cap: 0.24, spire: 0.24, bamboo: 0.24, podgrove: 0.24, starpillar: 0.24, glassfan: 0.24, signalmast: 0.27 }
const rootWidth = (id: string): number => SLIM[id] ?? (GIANTS.has(id) ? 0.39 : 0.32)
const RIM = 6

export const fitsObstacle = (map: GameMap, x: number, z: number, radius: number): boolean => {
  for (let j = Math.floor(z - radius); j <= Math.floor(z + radius); j++) {
    for (let i = Math.floor(x - radius); i <= Math.floor(x + radius); i++) {
      if (i >= 0 && i < map.size && j >= 0 && j < map.size && !map.blocked[j * map.size + i]) return false
    }
  }
  return true
}

export const behindScenery = (dx: number, dz: number, dy: number, radius: number, scale: number): boolean => {
  if (dz >= 0 || Math.abs(dx) > scale * 0.43 + radius * 0.6) return false
  const screenHeight = dy * COS - dz * SIN
  return screenHeight > -0.22 * scale && screenHeight < 0.78 * scale + radius * 0.4
}

// Neighbours share a few species, so growth and junk form recognisable groves.
const patchOf = (names: readonly string[], x: number, z: number, roll: number): string => {
  const zone = valueNoise(x * 0.07, z * 0.07, 57) * names.length * 1.6
  return names[Math.floor(zone + roll * 2.2) % names.length] as string
}

const widthIn = (map: GameMap, id: string): number => PLACES[map.id].giants[id] ?? PLACES[map.id].small[id] ?? 1

const propOf = (id: string, x: number, z: number, scale: number): Prop => ({ id, x, z, scale, radius: scale * rootWidth(id), opacity: 1 })

// Houses stand wall to wall in rows. Lamps, stalls and work gear line the pavement in front.
const buildBlocks = (map: GameMap): Prop[] =>
  map.blocks.flatMap(({ x, y, wide, deep, use }, n) => {
    const { tall, front } = DISTRICTS[use]
    const props: Prop[] = []
    const rows = Math.max(1, Math.round(deep / 3.6))
    let next = n >> 1
    for (let row = 0; row < rows; row++) {
      const lots = Math.max(1, Math.round(wide / 4))
      for (let lot = 0; lot < lots; lot++) {
        const id = tall[next++ % tall.length] as string
        const scale = Math.min(widthIn(map, id) * 1.06, (Math.min(wide, deep) - 0.05) / (2 * rootWidth(id)))
        const half = scale * rootWidth(id) + 0.02
        const across = lots === 1 ? 0 : (lot / (lots - 1) - 0.5) * (wide - 2 * half)
        const along = rows === 1 ? 0 : (row / (rows - 1) - 0.5) * (deep - 2 * half)
        props.push(propOf(id, x + across, y + along, scale))
      }
    }
    const step = 1.5
    for (let i = 0; front.length && i < Math.floor(wide / step); i++) {
      const id = front[(i + n) % front.length] as string
      const inset = widthIn(map, id) * rootWidth(id) + 0.02
      props.push(propOf(id, x - wide / 2 + Math.max(inset, Math.min(wide - inset, (i + 0.5) * step)), y + deep / 2 - inset, widthIn(map, id)))
    }
    return props
  })

// The port carries on behind its outer wall, in straight streets.
const buildSkyline = (map: GameMap): Prop[] => {
  const props: Prop[] = []
  const step = 4.3
  let next = 0
  const add = (x: number, z: number): void => {
    const id = SKYLINE[next++ % SKYLINE.length] as string
    const scale = Math.min(widthIn(map, id), 1.45 / rootWidth(id))
    if (fitsObstacle(map, x, z, scale * rootWidth(id))) props.push(propOf(id, x, z, scale))
  }
  for (const depth of [-6.4, -2.6, 1.5]) {
    for (let at = depth; at <= map.size - depth; at += step) {
      add(at, depth)
      add(at, map.size - depth)
      if (at > depth + 2 && at < map.size - depth - 2) {
        add(depth, at)
        add(map.size - depth, at)
      }
    }
  }
  return props
}

export const scatter = (map: GameMap): Prop[] => {
  const rng = new Rng(map.size * 31 + map.hue)
  const { giants, small, flat } = PLACES[map.id]
  const site = LANDMARKS[map.id]
  const planned = map.blocks.length > 0
  const props = planned ? [...buildBlocks(map), ...buildSkyline(map)] : []
  const outside = (x: number, z: number): boolean => x < 0 || z < 0 || x >= map.size || z >= map.size
  const solid = (x: number, z: number): boolean => outside(x, z) || map.blocked[Math.floor(z) * map.size + Math.floor(x)] === 1
  const clear = (x: number, z: number, r: number): boolean =>
    !map.nodes.some((n) => Math.hypot(n.x - x, n.y - z) < 1.1 + r) &&
    !map.vents.some((n) => Math.hypot(n.x - x, n.y - z) < 2 + r) &&
    !map.starts.some((n) => Math.hypot(n.x - x, n.y - z) < 4 + r)
  const crowded = (x: number, z: number, scale: number, share: number): boolean =>
    props.some((p) => p.radius > 0 && Math.hypot(p.x - x, p.z - z) < (scale + p.scale) * share)
  const suits = (id: string, x: number, z: number): boolean => habitatOf(id) !== 'relic' || Math.hypot(x - site.x, z - site.z) < site.width * 0.95
  const pick = (kind: Readonly<Record<string, number>>, x: number, z: number): string =>
    patchOf(Object.keys(kind).filter((id) => suits(id, x, z)), x, z, rng.next())

  if (!planned) {
    for (let z = 0.5 - RIM; z < map.size + RIM; z++)
      for (let x = 0.5 - RIM; x < map.size + RIM; x++) {
        if (!solid(x, z) || rng.next() > 0.5) continue
        const id = pick(giants, x, z)
        const scale = (giants[id] as number) * rng.range(0.82, 1.18)
        if (!fitsObstacle(map, x, z, scale * rootWidth(id)) || !clear(x, z, scale * 0.5) || crowded(x, z, scale, 0.35)) continue
        props.push(propOf(id, x, z, scale))
      }
    for (let i = 0; i < map.size ** 2 * 0.3; i++) {
      const x = rng.range(-2, map.size + 2)
      const z = rng.range(-2, map.size + 2)
      if (!solid(x, z)) continue
      const id = pick(small, x, z)
      const scale = (small[id] as number) * rng.range(0.72, 1.2)
      if (!clear(x, z, scale * 0.5) || !fitsObstacle(map, x, z, scale * rootWidth(id)) || crowded(x, z, scale, 0.22)) continue
      props.push(propOf(id, x, z, scale))
    }
  }

  const litter: Prop[] = []
  const nearWall = (x: number, z: number): boolean => [0, 1, 2, 3, 4, 5].some((k) => solid(x + 2.3 * Math.cos(k * 1.047), z + 2.3 * Math.sin(k * 1.047)))
  const habitatAt = (x: number, z: number): Habitat[] => [
    ...((map.heights[Math.floor(z) * map.size + Math.floor(x)] as number) < 0.5 ? (['low'] as const) : []),
    nearWall(x, z) ? 'wall' : 'open',
    ...(Math.hypot(x - site.x, z - site.z) < site.width * 0.95 ? (['relic'] as const) : []),
  ]
  for (let i = 0; i < map.size ** 2 * (planned ? 0.12 : 0.045); i++) {
    const x = rng.range(1, map.size - 1)
    const z = rng.range(1, map.size - 1)
    if (solid(x, z)) continue
    const here = habitatAt(x, z)
    const options = Object.keys(flat).filter((id) => here.includes(habitatOf(id)))
    if (!options.length || (!here.includes('wall') && valueNoise(x * 0.13, z * 0.13, 40) < 0.57)) continue
    const id = rng.pick(options)
    const scale = (flat[id] as number) * rng.range(0.7, 1.25)
    if (!clear(x, z, scale * 0.5) || litter.some((p) => Math.hypot(p.x - x, p.z - z) < (scale + p.scale) * 0.75)) continue
    litter.push({ id, x, z, scale, radius: 0, opacity: planned ? 1 : 0.8, turn: rng.int(4) })
  }
  if (map.id === 'spillway') return dressSpillway(map, [...props, ...litter], rootWidth)
  return [...props, ...litter].filter((p) => Math.abs(p.x - site.x) > site.width * 0.43 || Math.abs(p.z - site.z) > site.width * 0.29)
}

export class Scenery {
  private readonly props: Prop[]
  private readonly damage = new Map<EntityId, { hp: number; flash: number }>()
  readonly buildings: Buildings

  constructor(
    private readonly on: FlatStage,
    private readonly atlas: Atlas,
    private readonly tints: Tint[],
  ) {
    this.props = scatter(on.world.map)
    on.lamps.bake(on.world.map.id, this.props)
    this.buildings = new Buildings(on, atlas, tints)
  }

  private place(id: string, x: number, z: number, options: Partial<Figure>): void {
    const y = this.on.groundAt(x, z)
    const sheet = this.atlas.sheets.get(id)
    if (!sheet || !this.on.onScreen(x, y, z, 5)) return
    this.on.painter.figure({
      sheet,
      clip: 'idle',
      frame: 0,
      heading: 0,
      scale: 1,
      x,
      y,
      z,
      ground: y,
      order: z,
      tint: WHITE,
      flash: 0,
      glow: 0,
      tone: 1,
      fade: 1,
      spin: 0,
      shade: 1,
      ...options,
    })
  }

  private ring(x: number, z: number, scale: number, tint: Tint, fade: number): void {
    this.on.painter.effect({
      name: 'ring',
      frame: 0,
      order: LAYER.mark + z,
      x,
      y: this.on.groundAt(x, z),
      z,
      spin: 0,
      scale,
      tint,
      additive: 0.8,
      fade,
      lift: 0.15,
    })
  }

  private mark(id: EntityId, x: number, z: number, radius: number, owner?: number): void {
    const selected = this.on.selected.has(id)
    if (!selected && this.on.hovered !== id) return
    const tint = owner === undefined ? AMBER : this.on.viewer === null || this.on.viewer === owner ? GREEN : RED
    this.ring(x, z, radius, tint, selected ? 1 : 0.65)
  }

  unit(u: Unit): void {
    if (!u.cargo && !this.on.selected.has(u.id) && this.on.hovered !== u.id) return
    const [x, y, z] = this.on.spotOf(u)
    if (!this.on.onScreen(x, y, z)) return
    this.mark(u.id, x, z, u.def.radius * 1.35 + 0.1, u.owner)
    if (u.cargo) this.place('iron', x, z, { y: y + u.def.height * 0.75, scale: 0.26, shade: 0, order: z + 0.1, glow: 0.65 })
  }

  draw(dt: number): void {
    const { world, viewer, site, bursts, clock } = this.on
    const player = viewer === null ? null : world.player(viewer)
    const light = (x: number, z: number): number => {
      if (!player) return 1
      const tile = world.tile(x, z)
      return player.visible[tile] ? 1 : player.explored[tile] ? 0.4 : 0
    }
    const troops = world.units.filter((u) => !u.dead && (!u.def.air || u.status.grounded) && this.on.sees(u) && this.on.onScreen(u.x, 0, u.y, 7))
    for (const prop of this.props) {
      const { id, x, z, scale, radius } = prop
      if (!this.on.onScreen(x, 0, z, 6)) continue
      const tone = light(x, z)
      if (!tone) continue
      // Draw the canopy in depth order. Fade it only when a visible soldier
      // actually crosses behind it. Hidden enemies cannot give away their position.
      let opacity = 1
      if (radius && scale > 1) {
        const y = this.on.groundAt(x, z)
        for (const u of troops) {
          const [ux, uy, uz] = this.on.spotOf(u)
          if (!behindScenery(ux - x, uz - z, uy + u.def.height * 0.35 - y, u.def.radius, scale)) continue
          opacity = Math.min(opacity, this.on.selected.has(u.id) || this.on.hovered === u.id ? 0.34 : 0.61)
        }
      }
      prop.opacity += (opacity - prop.opacity) * (1 - Math.exp(-dt * 17))
      const spill = SPILL[id]
      const alive = world.map.id === 'longshadow' && !spill ? 0.21 : spill ? (spill[0] === 'warm' ? 0.5 : 0.34) : 0
      const glow = tone * alive * (1 + (spill?.[0] === 'warm' ? 0.12 * Math.sin(clock * 9 + x * 3) * Math.sin(clock * 2.3 + z) : 0.5 * Math.sin(clock * 1.8 + x + z)))
      this.place(id, x, z, {
        scale,
        tone: tone * (radius ? 0.78 : 0.68),
        order: radius ? z : LAYER.stain + z,
        fade: prop.opacity,
        shade: FLAT.has(id) ? 0 : 1,
        heading: ((prop.turn ?? 0) * Math.PI) / 2,
        cast: castsShadow(id),
        spin: id === 'fern' || id === 'flowers' ? 0.034 * Math.sin(clock * 1.4 + x) : 0,
        glow,
      })
      const window = windows[id]
      if (tone === 1 && window && litWindow(id, x, z)) {
        const clockFace = id === 'clocktower'
        const flicker = clockFace ? 0 : .08 * Math.sin(11 * clock + x) + .05 * Math.sin(19 * clock + z)
        this.on.painter.effect({
          name: 'gleam', frame: 0, order: z + .01, x: x + scale * window.x, z,
          y: this.on.groundAt(x, z) + scale * window.up / COS,
          spin: 0, scale: scale * (clockFace ? .19 : .25), tint: [1, .49, .12],
          additive: 1, fade: prop.opacity * ((clockFace ? .4 : .74) + flicker), lift: .1,
        })
      }
      if (tone === 1 && scale > 2 && (id === 'factory' || id === 'lace') && chance(1.7, dt)) {
        const steam = id === 'factory'
        bursts.add({
          name: steam ? 'smoke' : 'mote',
          x: x + near(scale * 0.48),
          y: this.on.groundAt(x, z) + scale * 0.85,
          z,
          span: 2.1,
          scale: steam ? 0.9 : 0.2,
          tint: steam ? SOOT : JADE,
          additive: steam ? 0 : 1,
          fade: 0.65,
          drift: [0.34, 0.64, 0],
          priority: 'detail',
        })
      }
    }
    for (const n of world.nodes) {
      const tone = light(n.x, n.y)
      if (!tone || n.dead) continue
      this.place('iron', n.x, n.y, {
        spin: (n.variant - 1.5) * 0.11,
        scale: 0.81 + 0.95 * (n.amount / n.total),
        tone: tone * 1.15,
        glow: tone * 0.7,
      })
      this.mark(n.id, n.x, n.y, 0.85)
    }
    for (const v of world.vents) {
      const tone = light(v.x, v.y)
      if (!tone || v.buildingId) continue
      if (tone === 1 && this.on.onScreen(v.x, 0, v.y, 5)) this.on.lamps.vent(v.x, v.y, Math.sin(clock * 2 + v.id))
      this.place('vent', v.x, v.y, { scale: 2.56, tone, glow: tone * (0.45 + 0.18 * Math.sin(clock * 2 + v.id)) })
      this.mark(v.id, v.x, v.y, 1.8)
    }
    for (const g of player?.ghosts.values() ?? []) {
      const live = world.combatant(g.id)
      if (live && this.on.sees(live)) continue
      this.place(g.def.id, g.x, g.y, { heading: g.facing, tint: this.tints[g.owner]!, tone: 0.42, fade: 0.9 })
    }
    for (const b of world.buildings) {
      const { x, y: z, def, owner, id, progress, hp } = b
      const y = this.on.groundAt(x, z)
      if (b.dead || !this.on.sees(b) || !this.on.onScreen(x, y, z, 5)) continue
      if (this.buildings.has(def.id)) {
        this.buildings.draw(b, dt)
        this.mark(id, x, z, def.size * 0.68, owner)
        continue
      }
      const state = this.damage.get(id) ?? { hp, flash: 0 }
      const flash = hp < state.hp - 3 ? 0.36 : Math.max(0, state.flash - dt * 4)
      this.damage.set(id, { hp, flash })
      if (progress < 1)
        this.place(def.id, x, z, {
          heading: b.facing,
          tint: this.tints[owner]!,
          fade: 0.23,
          tone: 0.84,
          shade: 0,
          order: z - 0.01,
        })
      this.place(def.id, x, z, {
        heading: b.facing,
        tint: this.tints[owner]!,
        flash,
        glow: progress * (0.42 + 0.08 * Math.sin(clock * 3 + id)),
        progress: Math.max(0.12, progress),
        shade: progress,
      })
      this.mark(id, x, z, def.size * 0.68, owner)
      if (progress < 1 && chance(11, dt))
        bursts.add({
          name: 'spark',
          x: x + near(def.size * 0.75),
          y: y + def.height * progress,
          z,
          scale: 0.35,
          span: 0.45,
          additive: 1,
          tint: FACTION_LIGHT[def.faction],
          ahead: 1,
        })
      else if (progress >= 1 && hp < b.maxHp * 0.6 && chance(6, dt))
        bursts.add({
          name: 'smoke',
          x: x + near(def.size * 0.5),
          y: y + def.height * 0.6,
          z,
          scale: 1.6,
          span: 1.9,
          drift: [0.5, 1.1, 0],
          tint: SOOT,
          ahead: 1,
        })
    }
    for (const id of this.damage.keys()) if (!world.combatant(id)) this.damage.delete(id)
    this.buildings.drawRuins(dt)
    this.buildings.forget()
    if (!site || !player) return
    const { id, x, y: z, valid } = site
    const def = BUILDINGS[id],
      h = def.size / 2
    const tint = valid ? GREEN : RED
    this.place(id, x, z, { tint, fade: 0.65, shade: 0, order: LAYER.shot })
    const y = this.on.groundAt(x, z) + 0.1
    for (const side of [-h, h]) {
      const beam = { name: 'ray' as const, order: LAYER.shot, tint, additive: 0.9, fade: 1, thick: 0.11 }
      this.on.painter.line([x - h, y, z + side], [x + h, y, z + side], beam)
      this.on.painter.line([x + side, y, z - h], [x + side, y, z + h], beam)
    }
    if (def.detect) this.ring(x, z, h + def.detect, JADE, 0.5)
    if (def.weapon) this.ring(x, z, h + def.weapon.range, RED, 0.55)
  }
}
