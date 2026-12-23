import { inflict } from '@sim/combat'
import { ABILITIES } from '@sim/factions'
import type { Combatant, ProjectileKind, Unit } from '@sim/types'
import type { World } from '@sim/world'

export const WALL = { ahead: 0.95, half: 2.05 }
export const DOME_HEALTH = 300
const THICK = 0.6
const OVERHEAD: ReadonlySet<ProjectileKind> = new Set(['shell', 'lob', 'barrel'])
const STOPPED_BY_THICK_DOORS: ReadonlySet<ProjectileKind> = new Set(['spit', 'bolt', 'arrow'])

interface Incoming {
  kind: ProjectileKind | null
  owner: number
  sourceId: number
  sx: number
  sy: number
}

const inDome = (dome: Unit, x: number, y: number): boolean => Math.hypot(x - dome.x, y - dome.y) < ABILITIES.dome.radius

const crossesWall = (wall: Unit, x0: number, y0: number, x1: number, y1: number): boolean => {
  const [c, s] = [Math.cos(wall.facing), Math.sin(wall.facing)]
  const ahead = (x: number, y: number): number => (x - wall.x) * c + (y - wall.y) * s - WALL.ahead
  const aside = (x: number, y: number): number => (y - wall.y) * c - (x - wall.x) * s
  const [a, b] = [ahead(x0, y0), ahead(x1, y1)]
  if (a <= 0 || b >= 0) return false
  const k = a / (a - b)
  return Math.abs(aside(x0, y0) * (1 - k) + aside(x1, y1) * k) < WALL.half
}

export const coverFor = (world: World, target: Combatant, shot: Incoming): Unit | null => {
  if (!shot.kind || !world.shelters.length) return null
  const source = world.combatant(shot.sourceId)
  const above = source?.kind === 'unit' && source.def.air
  for (const u of world.shelters) {
    if (u.dead || u.owner !== target.owner) continue
    if (u.status.stance === 'dome') {
      if (inDome(u, target.x, target.y) && !inDome(u, shot.sx, shot.sy)) return u
    } else if (u !== target && !above && !OVERHEAD.has(shot.kind) && crossesWall(u, shot.sx, shot.sy, target.x, target.y)) return u
  }
  return null
}

export const absorb = (world: World, cover: Unit, amount: number, shot: Incoming): void => {
  if (cover.status.stance === 'dome') {
    cover.status.shell -= amount
    return
  }
  const thick = shot.kind && STOPPED_BY_THICK_DOORS.has(shot.kind) && world.player(cover.owner).upgrades.has('thickDoors') ? THICK : 1
  inflict(world, cover, Math.max(0.5, amount * thick - cover.def.armor), shot.owner, shot.sourceId, { cause: shot.kind, fromX: shot.sx, fromY: shot.sy })
}
