import { ABILITIES, UNITS } from '@sim/factions'
import type { Unit, UnitDef, UnitId } from '@sim/types'
import { DT, TICK_RATE, World } from '@sim/world'
import { BUDGET, CENTRE, factionOf, GAP, headcount, musterCount, price, spend, worthLeft, type Recipe } from './arena'

interface Outcome {
  cost: number
  afterFirst: number
  intoSecond: number
  afterSecond: number
  healed: number
  casts: number
}

const [WAVE, BREAK, SECONDS] = [0.62 * BUDGET, 20, 60]
const SEEDS = [3, 8, 21]
const near = (a: Unit, b: Unit): number => Math.hypot(a.x - b.x, a.y - b.y)

const cast = (world: World, healers: readonly Unit[], foes: readonly Unit[]): number => {
  let casts = 0
  for (const u of healers) {
    if (u.dead || !u.def.ability || u.abilityReady > world.time || u.orders[0]?.kind === 'cast') continue
    const def = ABILITIES[u.def.ability]
    const close = foes.filter((f) => !f.dead && near(u, f) < def.range + 2)
    const crowd = (at: Unit): number => close.filter((f) => near(at, f) < def.radius).length
    const at = close.reduce<Unit | null>((best, f) => (!best || crowd(f) > crowd(best) ? f : best), null)
    if (!at || crowd(at) < 3) continue
    world.issue(u.owner, { kind: 'cast', units: [u.id], ability: def.id, x: at.x, y: at.y, queue: false })
    casts++
  }
  return casts
}

const stand = (army: UnitDef, count: number, recipe: Recipe): [UnitDef, number][] => {
  const rest = headcount(recipe, BUDGET - count * price(army))
  return count ? [...rest, [army, count]] : rest
}

const defend = (healer: UnitDef, count: number, recipe: Recipe, foe: Recipe, casting: boolean, seed: number): Outcome => {
  const world = new World({ map: 'longshadow', seed, players: [recipe, foe].map((r) => ({ faction: factionOf(r), name: factionOf(r) })) })
  for (const u of world.units) u.dead = true
  world.step()
  const army = musterCount(world, stand(healer, count, recipe), 0, 2)
  const healers = army.filter((u) => u.def === healer)
  const out: Outcome = { cost: spend(army), afterFirst: 0, intoSecond: 0, afterSecond: 0, healed: 0, casts: 0 }
  const step = (foes: readonly Unit[]): void => {
    if (casting) out.casts += cast(world, healers, foes)
    const hurt = new Map(army.map((u) => [u.id, u.maxHp - u.hp]))
    world.step()
    for (const h of healers) if (!h.dead && h.action === 'attack' && h.target) out.healed += Math.min(h.def.heal * DT, hurt.get(h.target) ?? 0)
  }
  const wave = (): void => {
    const foes = musterCount(world, headcount(foe, WAVE), 1, GAP + 4)
    for (let i = 0; i < SECONDS * TICK_RATE && foes.some((u) => !u.dead) && army.some((u) => !u.dead); i++) {
      const target = army.find((u) => !u.dead)
      const idle = foes.filter((u) => !u.dead && !u.orders.length)
      if (i % 40 === 0 && target && idle.length) world.issue(1, { kind: 'attackMove', units: idle.map((u) => u.id), x: target.x, y: target.y, queue: false })
      step(foes)
    }
    for (const u of foes) u.dead = true
  }
  wave()
  out.afterFirst = worthLeft(army)
  world.issue(0, { kind: 'attackMove', units: army.filter((u) => !u.dead).map((u) => u.id), x: CENTRE - 4, y: CENTRE, queue: false })
  for (let i = 0; i < BREAK * TICK_RATE; i++) step([])
  out.intoSecond = worthLeft(army)
  wave()
  out.afterSecond = worthLeft(army)
  return out
}

const ARMIES: [UnitId, Recipe, Recipe[]][] = [
  ['corpsman', { linesman: 0.6, torchbearer: 0.4 }, [{ skitter: 0.6, quillback: 0.4 }, { glaive: 0.6, longbow: 0.4 }]],
  ['dirge', { skitter: 0.6, quillback: 0.4 }, [{ linesman: 0.6, torchbearer: 0.4 }, { glaive: 0.6, longbow: 0.4 }]],
  ['caller', { glaive: 0.6, longbow: 0.4 }, [{ linesman: 0.6, torchbearer: 0.4 }, { skitter: 0.6, quillback: 0.4 }]],
]
console.log(`Two waves of ${Math.round(WAVE)} against an army of about ${BUDGET}, ${BREAK} s apart. Values are resources still standing.`)
const heads: (keyof Outcome)[] = ['cost', 'afterFirst', 'intoSecond', 'afterSecond', 'healed', 'casts']
console.log(''.padEnd(44), heads.map((h) => h.padStart(12)).join(''))
const only = process.argv[2]
for (const [id, army, foes] of ARMIES.filter(([name]) => !only || name === only)) for (const foe of foes) for (const [count, casting] of [[0, false], [1, false], [2, false], [1, true], [2, true]] as const) {
  const runs = SEEDS.map((seed) => defend(UNITS[id], count, army, foe, casting, seed))
  const label = `${count} ${id}${casting ? ' casting' : ''} vs ${Object.keys(foe).join('+')}`
  console.log(label.padEnd(44), heads.map((h) => String(Math.round(runs.reduce((sum, r) => sum + r[h], 0) / runs.length)).padStart(12)).join(''))
}
