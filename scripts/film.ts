import { mkdirSync } from 'node:fs'
import { CENTRE, DRILLS, drillWorld, grantUpgrades, parade, sheetsFor, tendPowers, single, versus } from '@app/proving/drills'
import type { Drill, FieldView } from '@app/proving/types'
import { canSqueeze, loadAtlas } from '@render/flat/atlas'
import { FlatStage } from '@render/flat/stage'
import type { FactionId, UnitId } from '@sim/types'
import { DT } from '@sim/world'
import { createHeadless } from './headless'
import { diskField, diskSheets } from './sheets'

const args = new Map(process.argv.slice(2).map((a) => a.split('=') as [string, string]))
const number = (key: string, fallback: number): number => Number(args.get(key) ?? fallback)
const [W, H, FPS] = [number('w', 1920), number('h', 1080), number('fps', 30)]
const out = args.get('out') ?? 'film'
const pick = (args.get('duel') ?? args.get('versus'))?.split(',') as [UnitId, UnitId] | undefined
const marching = args.get('parade') as FactionId | undefined
const drill = pick ? (args.has('duel') ? single : versus)(...pick) : marching ? parade(marching, 'gloam') : (DRILLS.find((d) => d.id === (args.get('drill') ?? 'hunt')) as Drill)
const [from, to, every, part, parts] = [number('from', 0), number('to', 8), number('every', 1), number('part', 0), number('parts', 1)]

mkdirSync(out, { recursive: true })
const { renderer, save } = createHeadless(W, H)
const world = drillWorld(number('seed', 3), drill.sides)
drill.setup(world)
grantUpgrades(world, drill, args.get('upgrades') !== 'off')
const powers = args.get('powers') !== 'off'
const size = { width: W, height: H, pixelRatio: 1 }
const stage: FieldView = new FlatStage(renderer, world, { ...size, field: diskField(world.map.id), atlas: await loadAtlas(diskSheets(), sheetsFor(drill), canSqueeze(renderer)) })
stage.distance = number('zoom', drill.distance ?? 23)
stage.lookAt(CENTRE.x + number('dx', drill.focus ?? 0), CENTRE.y + number('dy', 0))

const total = Math.round(to * FPS)
const first = Math.round(from * FPS)
const mine = (frame: number): boolean => frame >= first && (frame - first) % every === 0 && Math.floor(((frame - first) / (total - first)) * parts) === part
let accumulator = 0
for (let frame = 0; frame < total; frame++) {
  accumulator += 1 / FPS
  while (accumulator >= DT) {
    accumulator -= DT
    if (powers) tendPowers(world)
    world.step()
    stage.consume(world.events)
  }
  stage.update(1 / FPS, accumulator / DT)
  if (!mine(frame)) continue
  stage.render()
  save(`${out}/${String((frame - first) / every).padStart(4, '0')}.png`)
}
