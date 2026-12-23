import { readFileSync, writeFileSync } from 'node:fs'
import { FACTION_IDS, UNITS } from '@sim/factions'
import type { FactionId, Unit, UnitDef, UnitId } from '@sim/types'
import { TICK_RATE, World } from '@sim/world'

const BUDGET = 1600
const GAP = 8
const SECONDS = 90
const CENTRE = 58
const SEEDS = [3, 8]

const fighters = (faction: FactionId): UnitDef[] => Object.values(UNITS).filter((u) => u.faction === faction && u.role !== 'worker' && u.role !== 'spawn' && u.weapon !== null)
const price = (u: UnitDef): number => (u.cost.iron + u.cost.phosphor) / (u.batch ?? 1)

const muster = (world: World, def: UnitDef, owner: number): Unit[] => {
  const side = owner ? 1 : -1
  const count = Math.max(1, Math.round(BUDGET / price(def)))
  const step = def.radius * 2.3
  const files = Math.max(1, Math.min(count, Math.round(14 / step)))
  return Array.from({ length: count }, (_, i) => {
    const rank = Math.floor(i / files)
    return world.spawnUnit(def.id, owner, CENTRE + side * (GAP + rank * step), CENTRE + ((i % files) - (files - 1) / 2) * step, owner ? Math.PI : 0)
  })
}

const left = (units: readonly Unit[]): number => units.reduce((sum, u) => sum + (u.dead ? 0 : Math.max(0, u.hp) / u.maxHp), 0) / units.length

const duel = (a: UnitDef, b: UnitDef, seed: number): number => {
  const world = new World({ map: 'longshadow', seed, players: [a, b].map((d) => ({ faction: d.faction, name: d.faction })) })
  for (const u of world.units) u.dead = true
  world.step()
  const armies = [muster(world, a, 0), muster(world, b, 1)] as const
  armies.forEach((army, owner) => world.issue(owner, { kind: 'attackMove', units: army.map((u) => u.id), x: CENTRE + (owner ? -GAP : GAP), y: CENTRE, queue: false }))
  for (let i = 0; i < SECONDS * TICK_RATE && armies.every((army) => army.some((u) => !u.dead)); i++) {
    world.step()
    if (i % 60 === 59) armies.forEach((army, owner) => {
      const foe = armies[owner ? 0 : 1].find((u) => !u.dead)
      const idle = army.filter((u) => !u.dead && !u.orders.length)
      if (foe && idle.length) world.issue(owner, { kind: 'attackMove', units: idle.map((u) => u.id), x: foe.x, y: foe.y, queue: false })
    })
  }
  return left(armies[0]) - left(armies[1])
}

const args = new Map(process.argv.slice(2).map((a) => a.split('=') as [string, string]))
const [part, parts, out] = [Number(args.get('part') ?? 0), Number(args.get('parts') ?? 1), args.get('out') ?? 'src/guide/duels.json']
const only = args.get('only')?.split(',')
const merging = args.get('merge')?.split(',')

const results: Partial<Record<UnitId, Partial<Record<UnitId, number>>>> = {}
const pairs = FACTION_IDS.flatMap((first, i) => FACTION_IDS.slice(i + 1).flatMap((second) => fighters(first).flatMap((a) => fighters(second).map((b) => [a, b] as const))))
const wanted = pairs.filter(([a, b]) => !only || only.includes(a.id) || only.includes(b.id))
for (const file of merging ?? []) for (const [id, row] of Object.entries(JSON.parse(readFileSync(file, 'utf8')).results)) Object.assign((results[id as UnitId] ??= {}), row)
for (const [a, b] of merging && !only ? [] : wanted.filter((_, i) => i % parts === part)) {
  const score = Math.round((SEEDS.reduce((sum, seed) => sum + duel(a, b, seed), 0) / SEEDS.length) * 100)
  ;(results[a.id] ??= {})[b.id] = score
  ;(results[b.id] ??= {})[a.id] = -score
}
writeFileSync(out, `${JSON.stringify({ budget: BUDGET, results }, null, 1)}\n`)
for (const [id, row] of Object.entries(results)) console.log(id.padEnd(12), Object.entries(row).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(', '))
