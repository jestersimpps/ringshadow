import { AiController, type Difficulty } from '@sim/ai'
import { FACTION_IDS } from '@sim/factions'
import type { MapId } from '@sim/map'
import type { FactionId } from '@sim/types'
import { World } from '@sim/world'

interface MatchResult {
  winner: FactionId | 'draw'
  minutes: number
  msPerTick: number
  worst: number
}

const args = new Map(process.argv.slice(2).map((a) => a.split('=') as [string, string]))
const map = (args.get('map') ?? 'longshadow') as MapId
const difficulty = (args.get('level') ?? 'veteran') as Difficulty
const runs = Number(args.get('runs') ?? 4)
const limit = Number(args.get('limit') ?? 25)
const seedBase = Number(args.get('seed') ?? 1)
const verbose = args.has('verbose')
const pair = (args.get('factions') ?? 'lamplighter,gloam').split(',') as FactionId[]

const play = (factions: FactionId[], seed: number): MatchResult => {
  const world = new World({ map, seed, players: factions.map((faction) => ({ faction, name: faction })) })
  const bots = factions.map((_, i) => new AiController(world, i, difficulty, seed))
  let worst = 0
  const began = performance.now()
  while (world.winner === null && world.time < limit * 60) {
    const t = performance.now()
    bots.forEach((b) => b.update())
    world.step()
    worst = Math.max(worst, performance.now() - t)
    if (verbose && world.tick % 1200 === 0) {
      const line = world.players.map((p) => {
        const units = world.units.filter((u) => u.owner === p.id)
        const workers = units.filter((u) => u.def.role === 'worker').length
        const buildings = world.buildings.filter((b) => b.owner === p.id)
        return `${p.faction.slice(0, 4)} w${workers} a${units.length - workers} v${Math.round(world.armyValue(p.id))} r${p.rosterUsed}/${p.rosterCap} $${Math.round(p.iron)}/${Math.round(p.phosphor)} hq${buildings.filter((b) => b.def.role === 'hq').length} b${buildings.length} k${p.stats.unitsKilled} up${p.upgrades.size}`
      })
      console.log(`${(world.time / 60).toFixed(0)}m ${line.join(' | ')}`)
    }
  }
  const minutes = world.time / 60
  const winner = world.winner === null ? 'draw' : (factions[world.winner] as FactionId)
  return { winner, minutes, msPerTick: (performance.now() - began) / world.tick, worst }
}

const wins = new Map<string, number>()
let minutes = 0
let ms = 0
let worst = 0
for (let i = 0; i < runs; i++) {
  const shift = i % pair.length
  const lineup = pair.map((_, k) => pair[(k + shift) % pair.length] as FactionId)
  const r = play(lineup, seedBase + i)
  wins.set(r.winner, (wins.get(r.winner) ?? 0) + 1)
  minutes += r.minutes
  ms += r.msPerTick
  worst = Math.max(worst, r.worst)
  if (verbose || args.has('each')) console.log(`  seed ${seedBase + i} ${lineup.join(' v ')} -> ${r.winner} ${r.minutes.toFixed(1)}m`)
}
const tally = [...FACTION_IDS, 'draw'].filter((id) => wins.has(id)).map((id) => `${id} ${wins.get(id)}`)
console.log(`${map} ${difficulty} ${pair.join(' v ')}: ${tally.join(', ')} | avg ${(minutes / runs).toFixed(1)}m | ${(ms / runs).toFixed(2)}ms/tick worst ${worst.toFixed(0)}ms`)
