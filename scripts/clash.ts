import { mkdirSync } from 'node:fs'
import { CENTRE, drillWorld, sheetsFor } from '@app/proving/drills'
import { canSqueeze, loadAtlas } from '@render/flat/atlas'
import { mount, ROLES } from '@render/flat/acting'
import { FlatStage } from '@render/flat/stage'
import { canHit, weaponFor } from '@sim/combat'
import { UNITS } from '@sim/factions'
import type { Unit, UnitId } from '@sim/types'
import { DT, type World } from '@sim/world'
import { createHeadless } from './headless'
import { diskField, diskSheets } from './sheets'

const args = new Map(process.argv.slice(2).map((a) => a.split('=') as [string, string]))
const number = (key: string, fallback: number): number => Number(args.get(key) ?? fallback)
const out = args.get('out') ?? 'clash'
const pairs = (args.get('pairs') ?? 'linesman>skitter').split(',').map((p) => p.split('>') as [UnitId, UnitId])
const moments = (args.get('at') ?? '-0.12,0,0.06,0.14,0.3').split(',').map(Number)
const deaths = (args.get('dies') ?? '0.05,0.25,0.8').split(',').map(Number)
const [W, H, FPS] = [number('w', 420), number('h', 300), 60]
const LONGEST = 9
const SIGHT_TICKS = 12

mkdirSync(out, { recursive: true })
const { renderer, save } = createHeadless(W, H)
const cast = [...new Set(pairs.flat())]
const atlas = await loadAtlas(diskSheets(), sheetsFor({ cast }), canSqueeze(renderer))

const field = diskField(drillWorld(1).map.id)

const stand = (world: World, id: UnitId, owner: 0 | 1, x: number, facing: number): Unit => {
  const u = world.spawnUnit(id, owner, x, CENTRE.y, facing)
  u.exposedUntil = Infinity
  return u
}

const rehearse = (a: UnitId, b: UnitId): { world: World; actor: Unit; target: Unit } => {
  const world = drillWorld(number('seed', 3), [UNITS[a].faction, UNITS[b].faction])
  const probe = UNITS[a].skyWeapon && UNITS[b].air ? UNITS[a].skyWeapon : UNITS[a].weapon
  const apart = UNITS[a].radius + UNITS[b].radius + (a === 'blister' ? 3 : Math.min(number('apart', 3.6), (probe?.range ?? 1) * 0.85))
  const actor = stand(world, a, 0, CENTRE.x - apart / 2, 0)
  const target = stand(world, b, 1, CENTRE.x + apart / 2, Math.PI)
  target.def = { ...target.def, weapon: null, speed: 0.001, ability: null }
  Object.assign(target, { hp: 1e5, maxHp: 1e5, hold: true })
  for (let i = 0; i < SIGHT_TICKS; i++) world.step()
  world.issue(0, { kind: 'attack', units: [actor.id], targetId: target.id, queue: false })
  return { world, actor, target }
}

const markMuzzle = (stage: FlatStage, u: Unit): void => {
  const role = ROLES[u.def.id]
  if (!role?.muzzle) return
  const [x, y, z] = stage.spotOf(u)
  const off = mount(role.muzzle, stage.headingOf(u), role.scale)
  stage.bursts.add({ name: 'mote', x: x + off.x, y: y + off.y, z: z + off.z, span: 0.02, scale: 2, tint: [1, 0, 0.8], ahead: 9 })
}

const shoot = (a: UnitId, b: UnitId): void => {
  const when = rehearse(a, b)
  let hit = -1
  while (when.world.time < LONGEST && hit < 0) {
    when.world.step()
    if (when.actor.attackSeq > 0 || when.actor.dead) hit = when.world.time
  }
  const { world, actor, target } = rehearse(a, b)
  const weapon = weaponFor(actor, target)
  if (hit < 0) return console.log(`${a}>${b} never attacks, action ${when.actor.action}, order ${when.actor.orders[0]?.kind}, at ${when.actor.x.toFixed(1)} of ${when.target.x.toFixed(1)}`)
  if (!weapon || !canHit(weapon, target)) return console.log(`${a}>${b} never attacks`)
  const stage = new FlatStage(renderer, world, { width: W, height: H, pixelRatio: 1, field, atlas })
  stage.distance = number('zoom', 6.4)
  stage.lookAt(CENTRE.x, CENTRE.y)
  const start = Math.max(0, hit - 0.6)
  while (world.time < start) {
    world.step()
    stage.consume(world.events)
  }
  let [frame, bank, died, shot] = [0, 0, -1, 0]
  const wanted = moments.map((m) => hit + m)
  const lethal = Math.max(...wanted)
  for (let t = world.time; t < hit + LONGEST; t += 1 / FPS) {
    bank += 1 / FPS
    while (bank >= DT) {
      bank -= DT
      world.step()
      stage.consume(world.events)
      if (died < 0 && target.dead) died = t
    }
    stage.update(1 / FPS, bank / DT)
    if (args.get('mark')) markMuzzle(stage, actor)
    const due = shot < wanted.length ? t >= (wanted[shot] as number) : died > 0 && t >= died + (deaths[shot - wanted.length] as number)
    if (t > lethal && !target.dead) target.hp = Math.min(target.hp, 0.5)
    if (!due) continue
    stage.render()
    save(`${out}/${a}-${b}-${String(shot++).padStart(2, '0')}.png`)
    if (shot === wanted.length + deaths.length) break
    frame++
  }
  stage.dispose()
  if (frame < wanted.length) console.log(`${a}>${b} only ${frame} frames`)
}

for (const [a, b] of pairs) shoot(a, b)
