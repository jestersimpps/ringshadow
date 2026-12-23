import type { Combatant, Status, Unit } from '@sim/types'
import type { World } from '@sim/world'

const RECALL = 10
const SHRUGS_AFTER = 2
const CAPITAL_SHARE = 0.5
const SHOVE_REST = 5
const SHOVE_MOST = 1
const SHOVE_STEP = 0.2
const TOO_BIG_TO_SHOVE = 0.9
const MOST_CORROSION = 3
const CORROSION_SECONDS = 6

export const freshStatus = (): Status => ({
  offUntil: 0, gunsUntil: 0, holds: 0, holdEnd: -99, shovedAt: -99, drive: 0, load: 0, pressedUntil: 0, pressedFrom: 0, slowTo: 1, corrosion: 0, corrosionUntil: 0, quilledUntil: 0,
  groundUntil: 0, grounded: false, deafUntil: 0, namedUntil: 0, namedBy: -1, grip: 0, gripUntil: 0, gripHp: 0, grippedBy: 0, lifted: false,
  stance: 'none', stanceFrom: 0, stanceUntil: 0, shell: 0, leapUntil: 0, rammed: false, pulseAt: 0, focus: 0, focusId: 0,
  fadesAt: 0, faint: false, free: false, split: false, veiled: false, link: 0, passed: 0, meal: [], mealUntil: 0,
})

export const isSmall = (u: Unit): boolean => u.def.radius <= 0.62 && u.def.role !== 'capital' && u.def.speed > 0

export const isOff = (world: World, u: Unit): boolean => u.status.offUntil > world.time

export const areGunsOff = (world: World, u: Unit): boolean => u.status.gunsUntil > world.time || isOff(world, u)

export const corrosionOf = (world: World, e: Combatant): number => (e.kind === 'unit' && e.status.corrosionUntil > world.time ? e.status.corrosion : 0)

export const subdue = (world: World, u: Unit, kind: 'held' | 'off', seconds: number): number => {
  const s = u.status
  if (world.time - s.holdEnd > RECALL) s.holds = 0
  if (s.holds >= SHRUGS_AFTER) return 0
  const granted = seconds * (s.holds ? 0.5 : 1) * (u.def.role === 'capital' ? CAPITAL_SHARE : 1)
  const until = world.time + granted
  s.holds++
  s.holdEnd = Math.max(s.holdEnd, until)
  if (kind === 'held') u.rootUntil = Math.max(u.rootUntil, until)
  else s.offUntil = Math.max(s.offUntil, until)
  return granted
}

export const bringDown = (world: World, u: Unit, seconds: number): boolean => {
  const granted = subdue(world, u, 'held', seconds)
  if (!granted) return false
  u.status.groundUntil = world.time + granted
  u.status.grounded = true
  return true
}

export const slowDown = (world: World, u: Unit, to: number, seconds: number): void => {
  const running = u.slowUntil > world.time
  u.status.slowTo = running ? Math.min(u.status.slowTo, to) : to
  u.slowUntil = Math.max(u.slowUntil, world.time + seconds)
}

export const corrode = (world: World, u: Unit, layers: number, lasting: boolean): void => {
  const s = u.status
  s.corrosion = Math.min(MOST_CORROSION, (s.corrosionUntil > world.time ? s.corrosion : 0) + layers)
  s.corrosionUntil = world.time + CORROSION_SECONDS * (lasting ? 2 : 1)
}

export const shove = (world: World, u: Unit, angle: number, far: number): boolean => {
  if (u.def.air || u.rides || u.def.radius > TOO_BIG_TO_SHOVE || u.def.speed === 0 || world.time - u.status.shovedAt < SHOVE_REST) return false
  u.status.shovedAt = world.time
  for (let gone = 0; gone < Math.min(far, SHOVE_MOST); gone += SHOVE_STEP) {
    const [x, y] = [u.x + Math.cos(angle) * SHOVE_STEP, u.y + Math.sin(angle) * SHOVE_STEP]
    if (world.nav.isBlocked(x, y)) break
    u.x = x
    u.y = y
  }
  u.windup = 0
  return true
}
