import { UNITS, UPGRADES } from '@sim/factions'
import type { Building, EntityId, UnitId, UpgradeId } from '@sim/types'
import { upgradeIcon } from '@ui/commandcard'
import { clock, el, icon, setText } from '@ui/dom'
import type { HudContext } from '@ui/hud/types'

interface Job {
  key: string
  id: string
  name: string
  upgrade: UpgradeId | null
  count: number
  share: number
  left: number
  building: EntityId
}

interface Tile {
  root: HTMLButtonElement
  count: HTMLElement
  left: HTMLElement
  building: EntityId
}

const MAX_TILES = 10

export class ProductionStrip {
  readonly root = el('div', 'production')
  private readonly tiles = new Map<string, Tile>()

  constructor(private readonly context: HudContext) {}

  refresh(): void {
    const jobs = this.jobs()
    for (const [key, tile] of this.tiles) {
      if (jobs.has(key)) continue
      tile.root.remove()
      this.tiles.delete(key)
    }
    for (const job of [...jobs.values()].slice(0, MAX_TILES)) {
      const tile = this.tiles.get(job.key) ?? this.create(job)
      tile.building = job.building
      tile.root.style.setProperty('--share', String(job.share))
      setText(tile.count, job.count > 1 ? `×${job.count}` : '')
      setText(tile.left, clock(job.left))
      tile.root.title = `${job.name}, ready in ${clock(job.left)}`
    }
  }

  private jobs(): Map<string, Job> {
    const { world, player } = this.context
    const jobs = new Map<string, Job>()
    for (const b of world.buildings) {
      if (b.owner !== player?.id) continue
      if (b.progress < 1) {
        this.merge(jobs, { key: `site-${b.def.id}`, id: b.def.id, name: b.def.name, upgrade: null, count: 1, share: b.progress, left: (1 - b.progress) * b.def.buildTime, building: b.id })
      }
      b.queue.forEach((q, i) => this.merge(jobs, this.queued(b, i, q.kind === 'upgrade' ? (q.id as UpgradeId) : null)))
    }
    return jobs
  }

  private queued(b: Building, index: number, upgrade: UpgradeId | null): Job {
    const q = b.queue[index] as Building['queue'][number]
    const ahead = b.queue.slice(0, index + 1).reduce((sum, x) => sum + x.total - x.time, 0)
    const name = upgrade ? UPGRADES[upgrade].name : UNITS[q.id as UnitId].name
    return { key: q.id, id: q.id, name, upgrade, count: 1, share: index ? 0 : q.time / q.total, left: ahead, building: b.id }
  }

  private merge(jobs: Map<string, Job>, job: Job): void {
    const known = jobs.get(job.key)
    if (!known) {
      jobs.set(job.key, job)
      return
    }
    const sooner = job.left < known.left ? job : known
    jobs.set(job.key, { ...sooner, count: known.count + 1 })
  }

  private create(job: Job): Tile {
    const { portraits, hooks } = this.context
    const image = portraits.get(job.id as UnitId)
    const art = image ? el('img') : icon(job.upgrade ? upgradeIcon(job.upgrade) : 'build')
    if (art instanceof HTMLImageElement) {
      art.src = image as string
      art.alt = ''
    }
    const count = el('span', 'count')
    const left = el('span', 'left')
    const root = el('button', `job${job.key.startsWith('site-') ? ' site' : ''}`, art, count, left)
    const tile: Tile = { root, count, left, building: job.building }
    root.onclick = (): void => hooks.inspect(tile.building)
    this.tiles.set(job.key, tile)
    this.root.append(root)
    return tile
  }
}
