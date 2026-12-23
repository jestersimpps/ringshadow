import { isLampLit, isLampWarning, LAMP, lampAngle } from '@sim/lamp'
import type { Unit } from '@sim/types'
import type { Atlas } from '@render/flat/atlas'
import type { Canvas } from '@render/flat/canvas'
import { LAYER, WHITE } from '@render/flat/painter'

export const lamplight = (on: Canvas, atlas: Atlas, u: Unit): void => {
  const lit = isLampLit(on.world, u)
  if (!lit && !isLampWarning(on.world, u)) return
  const sheet = atlas.sheets.get(lit ? 'beam' : 'warning')
  if (!sheet) return
  const y = on.groundAt(u.x, u.y)
  const angle = lit ? lampAngle(on.world, u) : u.lampAngle
  const fade = lit ? 0.93 + 0.07 * Math.sin(on.clock * 23) : 0.65 + 0.35 * Math.sin(on.clock * 26)
  on.painter.figure({
    sheet,
    clip: 'idle',
    frame: 0,
    heading: 0,
    x: u.x,
    y,
    z: u.y,
    ground: y,
    order: LAYER.mark + u.y,
    scale: LAMP.reach + u.def.radius,
    spin: -angle,
    shade: 0,
    fade,
    flash: 0,
    glow: 0,
    tone: 1,
    tint: WHITE,
    additive: 1,
    projected: true,
  })
}
