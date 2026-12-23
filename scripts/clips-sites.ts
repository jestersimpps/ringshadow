import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { ROLES } from '@render/flat/acting'
import { canSqueeze, loadAtlas } from '@render/flat/atlas'
import { FlatStage } from '@render/flat/stage'
import { inflict } from '@sim/combat'
import { BUILDINGS } from '@sim/factions'
import type { Building, BuildingId, FactionId, UnitId } from '@sim/types'
import { DT, World } from '@sim/world'
import { createHeadless } from './headless'
import { diskField, diskSheets } from './sheets'

type Stage = 'rise' | 'work' | 'ruin'

const args = new Map(process.argv.slice(2).map((a) => a.split('=') as [string, string]))
const [W, H, FPS] = [Number(args.get('w') ?? 1120), Number(args.get('h') ?? 490), Number(args.get('fps') ?? 30)]
const OUT = args.get('out') ?? 'public/guide/clip'
const every = Number(args.get('every') ?? 1)
const ids = (args.get('sites')?.split(',') ?? Object.keys(BUILDINGS)) as BuildingId[]
const stages = (args.get('stages')?.split(',') ?? ['rise', 'work', 'ruin']) as Stage[]
const SECONDS: Record<Stage, number> = { rise: 4.6, work: 4.4, ruin: 3.6 }
const BEFORE: Record<Stage, number> = { rise: 0, work: 0.6, ruin: 0.4 }
const SPOTS: Record<FactionId, { map: 'lowwater' | 'glasscanyon' | 'longshadow'; x: number; y: number }> = {
  lamplighter: { map: 'lowwater', x: 25, y: 23.5 }, gloam: { map: 'glasscanyon', x: 30, y: 28 }, keth: { map: 'longshadow', x: 44, y: 86.5 },
}
const RIVALS: Record<FactionId, [FactionId, UnitId]> = { lamplighter: ['gloam', 'skitter'], gloam: ['lamplighter', 'linesman'], keth: ['gloam', 'skitter'] }

const { renderer, save } = createHeadless(W, H)
mkdirSync(OUT, { recursive: true })

const occupy = (world: World, b: Building, rival: UnitId): void => {
  const { def, x, y } = b
  if (def.weapon) {
    for (let i = 0; i < 4; i++) {
      const u = world.spawnUnit(rival, 1, x + 6.4 + i * 0.9, y + (i % 2 ? 1 : -1) * 0.8, Math.PI)
      u.hp = u.maxHp = 34
      world.issue(1, { kind: 'move', units: [u.id], x: x + 2.4, y: y + (i % 2 ? 0.7 : -0.7), queue: false })
    }
    return
  }
  const [unit] = def.trains
  if (!unit) return
  Object.assign(world.player(0), { iron: 5000, phosphor: 5000, rosterCap: 200 })
  Object.assign(b, { hasRally: true, rallyX: x + def.size / 2 + 3.4, rallyY: y + 0.8 })
  world.issue(0, { kind: 'train', building: b.id, unit })
}

const record = async (id: BuildingId, stage: Stage): Promise<void> => {
  const def = BUILDINGS[id]
  const [enemy, rival] = RIVALS[def.faction]
  const spot = SPOTS[def.faction]
  const world = new World({ map: spot.map, seed: 3, players: [def.faction, enemy].map((faction) => ({ faction, name: faction })) })
  const b = world.spawnBuilding(id, 0, spot.x, spot.y, stage !== 'rise')
  if (stage === 'work') occupy(world, b, rival)
  const cast = [...def.trains, ...(def.weapon ? [rival] : [])].filter((c) => c !== 'larva')
  const sheets = [...new Set([...cast, ...cast.flatMap((c) => ROLES[c]?.works?.sheet ?? []), 'scenery', 'places', 'effects', 'sites'])]
  const view = new FlatStage(renderer, world, { width: W, height: H, pixelRatio: 1, viewer: null, field: diskField(spot.map), atlas: await loadAtlas(diskSheets(), sheets, canSqueeze(renderer)) } as never)
  const wide = stage === 'work' && def.weapon !== null
  view.distance = (5.2 + def.size * 1.15 + def.height * 0.5) * (wide ? 1.15 : 1)
  view.lookAt(spot.x + (wide ? 2.2 : stage === 'work' && def.trains.length ? 1 : 0), spot.y - def.height * 0.35)
  const dir = `${OUT}/_${id}_${stage}`
  mkdirSync(dir, { recursive: true })
  let [accumulator, saved] = [0, 0]
  const before = Math.round(BEFORE[stage] * FPS)
  const total = before + SECONDS[stage] * FPS
  for (let frame = 0; frame < total; frame++) {
    if (stage === 'rise' && b.progress < 1) {
      b.progress = Math.min(1, b.progress + 1 / (FPS * 3.6))
      b.hp = Math.max(b.hp, b.maxHp * b.progress)
      if (b.progress === 1) world.finishBuilding(b)
    }
    if (stage === 'work' && b.queue[0] && frame === before) b.queue[0].time = b.queue[0].total - 1.1
    if (stage === 'ruin' && frame === before + 12) {
      inflict(world, b, b.maxHp * 20, 1, 0)
      view.consume(world.events)
    }
    accumulator += 1 / FPS
    while (accumulator >= DT) {
      accumulator -= DT
      world.step()
      view.consume(world.events)
    }
    view.update(1 / FPS, accumulator / DT)
    if (frame < before || (frame - before) % every) continue
    view.render()
    save(`${dir}/${String(saved++).padStart(4, '0')}.png`)
  }
  view.dispose()
  if (every === 1) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%04d.png`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${OUT}/${id}-${stage}.mp4`])
    rmSync(dir, { recursive: true })
  }
  console.log(id, stage, saved, b.dead ? 'dead' : `${Math.round(b.hp)}/${b.maxHp}`, world.units.filter((u) => !u.dead).length)
}

for (const id of ids) for (const stage of stages) {
  try {
    await record(id, stage)
  } catch (e) {
    console.log('FAILED', id, stage, (e as Error).stack?.split('\n').slice(0, 3).join(' '))
  }
}
