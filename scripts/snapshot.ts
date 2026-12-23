import { Stage } from '@render/stage'
import { AiController } from '@sim/ai'
import type { MapId } from '@sim/map'
import type { FactionId } from '@sim/types'
import { World } from '@sim/world'
import { diskMatch } from './sheets'
import { createHeadless } from './headless'

const args = new Map(process.argv.slice(2).map((a) => a.split('=') as [string, string]))
const out = args.get('out') ?? '.'
const name = args.get('name') ?? 'shot'
const map = (args.get('map') ?? 'longshadow') as MapId
const factions = (args.get('factions') ?? 'lamplighter,gloam').split(',') as FactionId[]
const times = (args.get('at') ?? '60').split(',').map(Number)
const viewer = args.has('viewer') ? Number(args.get('viewer')) : null
const focus = args.get('focus') ?? 'action'
const W = Number(args.get('w') ?? 1280)
const H = Number(args.get('h') ?? 720)

const { renderer, save } = createHeadless(W, H)
const world = new World({ map, seed: Number(args.get('seed') ?? 1), players: factions.map((faction) => ({ faction, name: faction })) })
const bots = factions.map((_, i) => new AiController(world, i, 'veteran', 1))
const stage = new Stage(renderer, world, { ...await diskMatch(renderer, map), viewer, width: W, height: H, pixelRatio: 1 })
stage.distance = Number(args.get('zoom') ?? 23)

const aim = (): void => {
  if (focus.includes(',')) {
    const [x, y] = focus.split(',').map(Number) as [number, number]
    return stage.lookAt(x, y)
  }
  if (focus.startsWith('base')) {
    const p = world.player(Number(focus.slice(4) || 0))
    return stage.lookAt(p.startX, p.startY)
  }
  const fighters = world.units.filter((u) => u.action === 'attack' && u.def.role !== 'worker')
  const pool = fighters.length ? fighters : world.units.filter((u) => u.def.role !== 'worker')
  let best = pool[0]
  let most = -1
  for (const u of pool) {
    const n = pool.filter((o) => Math.hypot(o.x - u.x, o.y - u.y) < 9).length
    if (n > most) {
      most = n
      best = u
    }
  }
  if (best) stage.lookAt(best.x, best.y)
}

for (const at of times) {
  while (world.time < at && world.winner === null) {
    bots.forEach((b) => b.update())
    world.step()
    if (at - world.time < 1.5) {
      stage.consume(world.events)
      stage.update(0.05, 1)
    }
  }
  aim()
  stage.update(0.016, 1)
  stage.render()
  save(`${out}/${name}-${at}.png`)
}
