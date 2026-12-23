import { COS } from '@render/flat/field'
import type { Spot } from '@render/flat/painter'
import type { BuildingId } from '@sim/types'
import mounts from '@render/flat/turret-mounts.json'

interface Mount {
  across: number
  up: number
  ahead: number
}

const MOUNTS: Partial<Record<BuildingId, Mount>> = mounts

export const muzzleOf = (id: BuildingId, x: number, ground: number, y: number, heading: number): Spot | null => {
  const mount = MOUNTS[id]
  if (!mount) return null
  return [x + mount.across + Math.cos(heading) * mount.ahead, ground + mount.up / COS, y + Math.sin(heading) * mount.ahead]
}
