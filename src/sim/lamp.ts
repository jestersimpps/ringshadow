import { gap, inflict } from '@sim/combat'
import type { Unit, Vec2 } from '@sim/types'
import type { World } from '@sim/world'

export const LAMP = { reach: 9, half: 0.3, swing: 0.55, warning: 0.6, sweep: 3.4, exposed: 10 }
const PULSE_TICKS = 4
const PULSE_DAMAGE = 2.6
const SCORCH_SECONDS = 0.45

export const lampAngle = (world: World, u: Unit): number => {
  const k = Math.max(0, Math.min(1, (world.time - u.lampFrom - LAMP.warning) / LAMP.sweep))
  return u.lampAngle + LAMP.swing * (2 * k * k * (3 - 2 * k) - 1)
}

export const isLampLit = (world: World, u: Unit): boolean => {
  const age = world.time - u.lampFrom
  return age >= LAMP.warning && age < LAMP.warning + LAMP.sweep
}

export const isLampWarning = (world: World, u: Unit): boolean => {
  const age = world.time - u.lampFrom
  return age >= 0 && age < LAMP.warning
}

export const lightLamp = (world: World, u: Unit, x: number, y: number): void => {
  u.lampFrom = world.time
  u.lampAngle = Math.atan2(y - u.y, x - u.x)
}

export interface LampAim extends Vec2 {
  foes: number
}

export const bestLampAim = (world: World, u: Unit): LampAim => {
  const bearings: number[] = []
  world.spatial.query(u.x, u.y, LAMP.reach, (t) => {
    if (!t.dead && t.owner !== u.owner && t.rides !== u.id && world.canSee(u.owner, t)) bearings.push(Math.atan2(t.y - u.y, t.x - u.x))
  })
  const wide = LAMP.half + LAMP.swing
  const caught = (aim: number): number => bearings.filter((b) => Math.abs(Math.atan2(Math.sin(b - aim), Math.cos(b - aim))) < wide).length
  const aim = bearings.reduce((best, b) => (caught(b) > caught(best) ? b : best), bearings[0] ?? u.facing)
  return { x: u.x + Math.cos(aim) * LAMP.reach, y: u.y + Math.sin(aim) * LAMP.reach, foes: caught(aim) }
}

export const stepLamp = (world: World, u: Unit): void => {
  if (!isLampLit(world, u) || (world.tick + u.id) % PULSE_TICKS !== 0) return
  const aim = lampAngle(world, u)
  world.spatial.query(u.x, u.y, LAMP.reach, (t) => {
    if (t.dead || t.owner === u.owner || t.rides === u.id || gap(u, t) > LAMP.reach) return
    const off = Math.atan2(t.y - u.y, t.x - u.x) - aim
    if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > LAMP.half) return
    t.exposedUntil = world.time + LAMP.exposed
    if (t.def.faction !== 'gloam') return
    t.burnUntil = Math.max(t.burnUntil, world.time + SCORCH_SECONDS)
    inflict(world, t, PULSE_DAMAGE, u.owner, u.id)
  })
}
