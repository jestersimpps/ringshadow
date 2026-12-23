import type { Shot } from './acting'
import type { SheetInfo } from './types'
import type { Figure } from './painter'
import { viewSlot } from './painter'
import { AMBER, DUST, JADE, STEEL, TAU, chance, near, type Canvas } from './canvas'
import type { Unit } from '@sim/types'

// The same arm poses drive the auger bake and the helmet light socket.
export const DRILL_POSES = [2, 3, 3, 4, 4, 3, 4, 5, 5, 4, 3, 3, 4, 5, 5, 6] as const

// Work follows the simulation, so pausing and replaying keep the contacts
// lined up. A worker waiting for a free seam must keep its tool at rest.
export function workPose(u: Unit, sheet: SheetInfo, age: number, shot: Shot): boolean {
  const mining = u.action === 'gather' && u.work > 0 && !u.cargo
  if ((!mining && u.action !== 'build') || u.rides || u.status.lifted || shot.clip === 'death') return false
  const drill = u.def.id === 'sapper' && sheet.clips.work?.frames
  const rate = u.def.id === 'bearer' ? 1 : u.def.id === 'gnaw' ? 2 : 1.5
  const cycle = age * (mining ? rate : rate * 0.8)
  const t = cycle - Math.floor(cycle)
  shot.clip = drill ? 'work' : 'attack'
  shot.frame = t * sheet.clips[shot.clip].frames
  return true
}

export function workContact(on: Canvas, u: Unit, f: Omit<Figure, 'sheet'>, sheet: SheetInfo, dt: number): void {
  const drill = f.clip === 'work'
  const bearer = u.def.id === 'bearer'
  const phase = f.frame / sheet.clips[f.clip].frames
  if (drill) {
    // At the far edge of a seam the tool reaches over the rock. Keep
    // this contact visible only while the miner is braced against it.
    const node = u.action === 'gather' && on.world.node(u.nodeId)
    if (node) f.order = Math.max(f.order, node.y + 0.01)
    const pressure = Math.sin(Math.PI * phase) ** 2
    f.y -= 0.022 * pressure
    f.spin -= Math.cos(f.heading) * 0.024 * pressure
  }
  if (dt <= 0 || (drill ? phase < 1 / 16 || phase >= 15 / 16 : phase < 0.35 || phase > 0.76)) return
  if (!chance(drill ? 8 : 10, dt)) return

  const facing = (viewSlot(sheet, f.clip, f.heading) * TAU) / sheet.ways
  const c = Math.cos(facing),
    s = Math.sin(facing)
  const reach = (drill ? 0.91 : bearer ? 1.04 : 0.72) * f.scale
  const side = (drill ? (DRILL_POSES[Math.floor(f.frame)] === 5 ? -0.03 : -0.12) : bearer ? 0.08 : 0) * f.scale
  const x = f.x + c * reach + s * side,
    z = f.z + s * reach - c * side
  const y = f.y + (drill ? 0.08 : bearer ? 0.42 : 0.23) * f.scale
  const build = u.action === 'build'
  const spark = drill || build
  const toss = near(1.7)
  on.bursts.add({
    name: spark ? 'spark' : bearer ? 'mote' : 'dirt',
    x,
    y,
    z,
    span: spark ? 0.17 : 0.36,
    scale: spark ? 0.45 : 0.29,
    drift: bearer ? [-c * 0.68, 1.52, -s * 0.68] : [-c * 0.5 - s * toss, 1.2 + Math.random(), -s * 0.5 + c * toss],
    gravity: bearer ? 0 : 10,
    tint: bearer ? JADE : build ? STEEL : drill ? AMBER : DUST,
    additive: spark || bearer ? 0.9 : 0,
    ahead: 1.6,
    priority: 'detail',
  })
  if (drill && !build && Math.random() < 0.46)
    on.bursts.add({
      name: 'scrap',
      x,
      y,
      z,
      span: 0.38,
      scale: 0.36,
      whirl: toss * 10,
      gravity: 12,
      drift: [-c * 0.8 + s * toss, 1.7, -s * 0.8 - c * toss],
      tint: STEEL,
      ahead: 1.4,
      priority: 'detail',
    })
}
