import type { Tint } from '@render/flat/acting'
import { FACTION_LIGHT } from '@render/flat/canvas'
import { LAYER } from '@render/flat/painter'
import type { SiteGhost } from '@render/flat/scenery'
import type { FlatStage } from '@render/flat/stage'
import { BUILDINGS } from '@sim/factions'
import { isOpenTile, plannedSites, type PlannedSite } from '@sim/placement'
import type { BuildingId, EntityId, Player, Vec2 } from '@sim/types'

export const GREEN: Tint = [0.46, 1.3, 0.65]
export const RED: Tint = [1.55, 0.31, 0.24]

const CORNER = 0.32
const CLEARANCE = 0.06

type Picture = (id: BuildingId, x: number, z: number, look: { fade: number; tone?: number; tint?: Tint; order: number }) => void

export class Plots {
  constructor(
    private readonly on: FlatStage,
    private readonly picture: Picture,
  ) {}

  planned(player: Player): void {
    const route = new Map<EntityId, Vec2>()
    for (const site of plannedSites(this.on.world, player.id)) {
      const from = route.get(site.builder) ?? this.on.world.combatant(site.builder)
      route.set(site.builder, site)
      if (from && this.on.selected.has(site.builder)) this.stroke(from.x, from.y, site.x, site.y, FACTION_LIGHT[site.def.faction], 0.8, 0.14)
      if (!this.on.onScreen(site.x, 0, site.y, 5)) continue
      this.stakes(site)
      this.picture(site.def.id, site.x, site.y, { fade: 0.55, tone: 0.95, order: site.y })
    }
  }

  preview(player: Player, { id, x, y: z, valid }: SiteGhost): void {
    const { size } = BUILDINGS[id]
    const half = size / 2
    const tint = valid ? GREEN : RED
    for (let i = 0; i <= size; i++) {
      const edge = i === 0 || i === size
      this.stroke(x - half, z - half + i, x + half, z - half + i, tint, edge ? 1 : 0.6, edge ? 0.24 : 0.13, LAYER.shot)
      this.stroke(x - half + i, z - half, x - half + i, z + half, tint, edge ? 1 : 0.6, edge ? 0.24 : 0.13, LAYER.shot)
    }
    const [left, top] = [Math.round(x - half), Math.round(z - half)]
    for (let ty = top; ty < top + size; ty++) for (let tx = left; tx < left + size; tx++) if (!isOpenTile(this.on.world, player, tx, ty)) this.cross(tx, ty)
  }

  private stakes({ x, y: z, def }: PlannedSite): void {
    const half = def.size / 2
    const arm = def.size * CORNER
    const tint = FACTION_LIGHT[def.faction]
    const fade = 0.8 + 0.2 * Math.sin(this.on.clock * 3 + x)
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      const [cx, cz] = [x + i * half, z + j * half]
      this.stroke(cx, cz, cx - i * arm, cz, tint, fade, 0.3)
      this.stroke(cx, cz, cx, cz - j * arm, tint, fade, 0.3)
    }
  }

  private cross(tx: number, ty: number): void {
    this.stroke(tx + 0.2, ty + 0.2, tx + 0.8, ty + 0.8, RED, 1, 0.24, LAYER.shot)
    this.stroke(tx + 0.8, ty + 0.2, tx + 0.2, ty + 0.8, RED, 1, 0.24, LAYER.shot)
  }

  private stroke(x0: number, z0: number, x1: number, z1: number, tint: Tint, fade: number, thick: number, layer = LAYER.mark): void {
    const lift = (x: number, z: number): number => this.on.groundAt(x, z) + CLEARANCE
    this.on.painter.line([x0, lift(x0, z0), z0], [x1, lift(x1, z1), z1], { name: 'ray', order: layer + z0, tint, additive: 0.85, fade, thick })
  }
}
