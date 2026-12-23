import { heightAt } from '@sim/map'
import type { Player } from '@sim/types'
import type { World } from '@sim/world'

const stamp = (grid: Uint8Array, size: number, cx: number, cy: number, r: number, bits: number): void => {
  const r2 = r * r
  const x0 = Math.max(0, Math.floor(cx - r))
  const x1 = Math.min(size - 1, Math.floor(cx + r))
  const y0 = Math.max(0, Math.floor(cy - r))
  const y1 = Math.min(size - 1, Math.floor(cy + r))
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx
      if (dx * dx + dy * dy <= r2) grid[y * size + x] = (grid[y * size + x] as number) | bits
    }
  }
}

export const updateDetection = (world: World): void => {
  const { size } = world.map
  const { detection } = world
  detection.fill(0)
  for (const u of world.units) if (u.def.detect) stamp(detection, size, u.x, u.y, u.def.detect, 1 << u.owner)
  for (const b of world.buildings) {
    if (b.def.detect && b.progress >= 1) stamp(detection, size, b.x, b.y, b.def.detect + b.def.size / 2, 1 << b.owner)
  }
  for (const z of world.zones) if (z.kind === 'flare') stamp(detection, size, z.x, z.y, z.radius, 1 << z.owner)
}

export const updateVision = (world: World, player: Player): void => {
  const { size, heights } = world.map
  const { visible, explored } = player
  visible.fill(0)

  const look = (x: number, y: number, sight: number, eye: number): void => {
    const sight2 = sight * sight
    const x0 = Math.max(0, Math.floor(x - sight))
    const x1 = Math.min(size - 1, Math.floor(x + sight))
    const y0 = Math.max(0, Math.floor(y - sight))
    const y1 = Math.min(size - 1, Math.floor(y + sight))
    for (let ty = y0; ty <= y1; ty++) {
      const dy = ty + 0.5 - y
      for (let tx = x0; tx <= x1; tx++) {
        const dx = tx + 0.5 - x
        const i = ty * size + tx
        if (dx * dx + dy * dy > sight2 || visible[i] || (heights[i] as number) > eye) continue
        visible[i] = 1
        explored[i] = 1
      }
    }
  }

  for (const u of world.units) {
    if (u.owner === player.id) look(u.x, u.y, u.status.deafUntil > world.time ? u.def.sight / 2 : u.def.sight, u.def.air ? 9 : heightAt(world.map, u.x, u.y) + 0.6)
  }
  for (const b of world.buildings) {
    if (b.owner === player.id) look(b.x, b.y, b.progress < 1 ? 5 : b.def.sight + b.def.size / 2, heightAt(world.map, b.x, b.y) + 0.6)
  }
  for (const z of world.zones) if (z.kind === 'flare' && z.owner === player.id) look(z.x, z.y, z.radius, 9)

  const bit = 1 << player.id
  for (const b of world.buildings) {
    if (b.owner === player.id || !world.seesFootprint(player.id, b)) continue
    b.seen |= bit
    if (!player.ghosts.has(b.id)) player.ghosts.set(b.id, { id: b.id, def: b.def, owner: b.owner, x: b.x, y: b.y, facing: b.facing })
  }
  for (const g of player.ghosts.values()) {
    if (!world.entities.has(g.id) && world.seesFootprint(player.id, g)) player.ghosts.delete(g.id)
  }
}
