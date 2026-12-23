import { execFileSync } from 'node:child_process'
import { mkdirSync, rmSync } from 'node:fs'
import { ALL_UNITS } from '@guide/roster'
import type { ActionId, GuideId } from '@guide/types'
import { ROLES } from '@render/flat/acting'
import { canSqueeze, loadAtlas } from '@render/flat/atlas'
import { FlatStage } from '@render/flat/stage'
import { UNITS } from '@sim/factions'
import type { FactionId, Unit } from '@sim/types'
import { DT, World } from '@sim/world'
import { SPECIALS } from './clips/specials'
import { dig, takeFor } from './clips/takes'
import type { Extra, Take, Troop } from './clips/types'
import { createHeadless } from './headless'
import { diskField, diskSheets } from './sheets'

const args = new Map(process.argv.slice(2).map((a) => a.split('=') as [string, string]))
const [W, H, FPS] = [Number(args.get('w') ?? 1120), Number(args.get('h') ?? 490), Number(args.get('fps') ?? 30)]
const OUT = args.get('out') ?? 'public/guide/clip'
const every = Number(args.get('every') ?? 1)
const film = every === 1
const only = args.get('units')?.split(',')
const actions = (args.get('actions')?.split(',') ?? ['move', 'attack', 'special', 'fall']) as ActionId[]
const SPOTS: Record<FactionId, { map: 'lowwater' | 'glasscanyon' | 'longshadow'; x: number; y: number }> = {
  lamplighter: { map: 'lowwater', x: 25, y: 23.4 }, gloam: { map: 'glasscanyon', x: 30, y: 28 }, keth: { map: 'longshadow', x: 44, y: 86.5 },
}
const CLOSER = 0.82
const RIVAL: Record<FactionId, FactionId> = { lamplighter: 'gloam', gloam: 'lamplighter', keth: 'gloam' }

const { renderer, save } = createHeadless(W, H)
mkdirSync(OUT, { recursive: true })

const place = (world: World, owner: number, extras: readonly Extra[], x: number, y: number, way: number): Unit[] =>
  extras.flatMap(({ id, n = 1, gap = UNITS[id].radius * 2 + 0.5, ...e }) =>
    Array.from({ length: n }, (_, i) => {
      const rows = Math.min(n, 5)
      const u = world.spawnUnit(id, owner, x + e.x + Math.floor(i / rows) * gap * -way, y + (e.y ?? 0) + ((i % rows) - (Math.min(rows, n - Math.floor(i / rows) * rows) - 1) / 2) * gap, way > 0 ? 0 : Math.PI)
      if (e.hp) u.hp = u.maxHp = e.hp
      if (e.hurt) u.hp = u.maxHp * e.hurt
      if (e.hidden) Object.assign(u, { hidden: true, stillFor: 5 })
      return u
    }))

const record = async (id: GuideId, action: ActionId): Promise<void> => {
  const unit = ALL_UNITS.find((u) => u.id === id)!
  const works = action === 'attack' && UNITS[id].role === 'worker'
  const take: Take = works ? dig(id) : takeFor(id, action, unit.losesTo[0]!.id, SPECIALS)
  const { faction } = UNITS[id]
  const enemy = take.foes?.[0] ? UNITS[take.foes[0].id].faction : (take.against ?? RIVAL[faction])
  const spot = SPOTS[faction]
  const world = new World({ map: spot.map, seed: 3, players: [faction, enemy].map((f) => ({ faction: f, name: f })) })
  let [x, y] = [spot.x, spot.y]
  if (works) {
    const start = world.player(0)
    const node = world.nodes.filter((n) => n.amount > 0).sort((a, b) => Math.hypot(a.x - start.startX, a.y - start.startY) - Math.hypot(b.x - start.startX, b.y - start.startY))[2]!
    ;[x, y] = [node.x, node.y]
    for (const u of world.units) u.dead = true
  }
  for (const u of take.upgrades ?? []) world.player(0).upgrades.add(u)
  const mine = place(world, 0, take.mine, x, y, 1)
  const foes = place(world, 1, take.foes ?? [], x, y, -1)
  const troop: Troop = { world, mine, foes, hero: mine[0]!, foe: foes[0] ?? mine[0]!, x, y, site: null }
  const cast = new Set([...take.mine, ...(take.foes ?? [])].map((e) => e.id))
  if (cast.has('matron')) cast.add('larva')
  const sheets = [...new Set([...[...cast].filter((c) => c !== 'larva'), ...[...cast].flatMap((c) => ROLES[c]?.works?.sheet ?? []), 'scenery', 'places', 'effects', 'sites'])]
  const stage = new FlatStage(renderer, world, { width: W, height: H, pixelRatio: 1, viewer: null, field: diskField(spot.map), atlas: await loadAtlas(diskSheets(), sheets, canSqueeze(renderer)) } as never)
  stage.distance = take.view * CLOSER
  const eye = { x: x + (take.dx ?? 0), y: y + (take.dy ?? 0) }
  const lift = take.dy ?? 0
  if (take.follow) Object.assign(eye, { x: troop.hero.x, y: troop.hero.y + lift })
  for (let i = 0; i < 3; i++) world.step()
  take.start?.(troop)
  const dir = `${OUT}/_${id}_${action}`
  mkdirSync(dir, { recursive: true })
  let [accumulator, saved] = [0, 0]
  const before = Math.round((take.before ?? 0) * FPS)
  for (let frame = 0; frame < before + take.seconds * FPS; frame++) {
    accumulator += 1 / FPS
    while (accumulator >= DT) {
      accumulator -= DT
      take.each?.(troop, world.time)
      world.step()
      stage.consume(world.events)
    }
    if (take.follow) {
      eye.x += (troop.hero.x - eye.x) * 0.12
      eye.y += (troop.hero.y + lift - eye.y) * 0.12
    }
    stage.lookAt(eye.x, eye.y)
    stage.update(1 / FPS, accumulator / DT)
    if (frame < before || (frame - before) % every) continue
    stage.render()
    save(`${dir}/${String(saved++).padStart(4, '0')}.png`)
  }
  stage.dispose()
  if (film) {
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', `${dir}/%04d.png`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', `${OUT}/${id}-${action}.mp4`])
    rmSync(dir, { recursive: true })
  }
  console.log(id, action, saved, mine.map((u) => `${u.def.id}:${u.dead ? 'dead' : Math.round(u.hp)}`).slice(0, 2).join(' '), '|', foes.map((u) => `${u.def.id}:${u.dead ? 'dead' : Math.round(u.hp)}`).slice(0, 3).join(' '))
}

for (const { id } of ALL_UNITS) if (!only || only.includes(id)) for (const action of actions) {
  if (action === 'special' && !SPECIALS[id]) continue
  if (action === 'attack' && id === 'threshold') continue
  try {
    await record(id, action)
  } catch (e) {
    console.log('FAILED', id, action, (e as Error).stack?.split('\n').slice(0, 3).join(' '))
  }
}
