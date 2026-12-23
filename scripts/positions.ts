import { UNITS } from '@sim/factions'
import type { Unit, UnitId, UpgradeId } from '@sim/types'
import { TICK_RATE, World } from '@sim/world'
import { CENTRE, factionOf, front, GAP, muster, spend, worthLeft, type Recipe, type Side, type Stance } from './arena'

interface Trial {
  pin: number
  ambushScale: number
}

const SECONDS = 90
const SETTLE_TICKS = 5 * TICK_RATE
const SEEDS = [3, 8, 21, 34]

const TODAY: Trial = { pin: 0, ambushScale: 1 }

const stepWith = (world: World, trial: Trial): void => {
  if (trial === TODAY) return world.step()
  const lurking = world.units.filter((u) => u.hidden && !u.dead).map((u) => ({ u, shots: u.attackSeq }))
  world.step()
  for (const { u, shots } of lurking) {
    const target = world.combatant(u.target)
    if (u.attackSeq === shots || target?.kind !== 'unit' || target.def.air) continue
    target.rootUntil = Math.max(target.rootUntil, world.time + trial.pin)
    const shot = world.projectiles.findLast((q) => q.sourceId === u.id)
    if (shot) shot.damage *= trial.ambushScale
  }
}

const battle = (sides: readonly [Side, Side], seed: number, trial: Trial): number => {
  const world = new World({ map: 'longshadow', seed, players: sides.map((s) => ({ faction: factionOf(s.recipe), name: factionOf(s.recipe) })) })
  for (const u of world.units) u.dead = true
  world.step()
  sides.forEach((s, owner) => s.upgrades.forEach((u) => world.player(owner).upgrades.add(u)))
  const armies = [muster(world, sides[0].recipe, 0), muster(world, sides[1].recipe, 1)] as const
  const march = (owner: number, x: number, y: number): void => {
    const idle = (armies[owner] as Unit[]).filter((u) => !u.dead && !u.orders.length)
    if (idle.length) world.issue(owner, { kind: 'attackMove', units: idle.map((u) => u.id), x, y, queue: false })
  }
  sides.forEach((s, owner) => {
    if (s.stance === 'ambush') world.issue(owner, { kind: 'hold', units: (armies[owner] as Unit[]).filter((u) => front(u.def) > 2).map((u) => u.id) })
  })
  const waiting = sides.some((s) => s.stance === 'ambush')
  if (waiting) {
    const attackers = armies.filter((_, i) => sides[i]?.stance === 'march').flat()
    const home = attackers.map((u) => u.x)
    attackers.forEach((u, i) => { u.x = (home[i] as number) + Math.sign((home[i] as number) - CENTRE) * 8 })
    for (let i = 0; i < SETTLE_TICKS; i++) world.step()
  }
  sides.forEach((s, owner) => s.stance === 'march' && march(owner, CENTRE + (owner ? -GAP : GAP), CENTRE))
  for (let i = 0; i < SECONDS * TICK_RATE && armies.every((a) => a.some((u) => !u.dead)); i++) {
    stepWith(world, trial)
    if (i % 60 !== 59) continue
    sides.forEach((s, owner) => {
      const foe = (armies[owner ? 0 : 1] as Unit[]).find((u) => !u.dead)
      if (foe && s.stance === 'march') march(owner, foe.x, foe.y)
    })
  }
  return worthLeft(armies[0]) / spend(armies[0]) - worthLeft(armies[1]) / spend(armies[1])
}

const score = (a: Side, b: Side, trial: Trial = TODAY): number => Math.round((SEEDS.reduce((sum, seed) => sum + battle([a, b], seed, trial), 0) / SEEDS.length) * 100)
const side = (recipe: Recipe, stance: Stance = 'march', upgrades: UpgradeId[] = []): Side => ({ recipe, stance, upgrades })
const row = (name: string, cells: (string | number)[]): void => console.log(name.padEnd(30), cells.map((c) => String(c).padStart(11)).join(''))

const FOES: UnitId[] = ['linesman', 'torchbearer', 'longlight', 'kestrel', 'lighthouse', 'skitter', 'quillback', 'breaker', 'duskwing', 'hunger']
row('', FOES)
row('Longbow, open field', FOES.map((f) => score(side({ longbow: 1 }), side({ [f]: 1 }))))
row('Longbow, ambush', FOES.map((f) => score(side({ longbow: 1 }, 'ambush'), side({ [f]: 1 }))))
const pinned: Trial = { pin: 1.5, ambushScale: 1 }
const heavy: Trial = { pin: 2, ambushScale: 1.6 }
row('  + pin 1.5 s', FOES.map((f) => score(side({ longbow: 1 }, 'ambush'), side({ [f]: 1 }), pinned)))
row('  + pin 2 s, x2.6 first shot', FOES.map((f) => score(side({ longbow: 1 }, 'ambush'), side({ [f]: 1 }), heavy)))
const mixed: Recipe = { glaive: 0.4, longbow: 0.6 }
row('Glaive + Longbow, open', FOES.map((f) => score(side(mixed), side({ [f]: 1 }))))
row('Glaive + Longbow, ambush', FOES.map((f) => score(side(mixed, 'ambush'), side({ [f]: 1 }))))
row('  + pin 1.5 s', FOES.map((f) => score(side(mixed, 'ambush'), side({ [f]: 1 }), pinned)))

console.log('\nLighthouse, if its guns cannot aim at anything closer than this many tiles')
const CLOSE: UnitId[] = ['skitter', 'quillback', 'breaker', 'duskwing', 'hunger', 'glaive', 'longbow', 'harrow', 'shrike', 'huntmaster']
const guns = UNITS.lighthouse.weapon
if (!guns) throw new Error('Lighthouse has no weapon')
row('', CLOSE)
for (const near of [0, 1.5, 2.5, 3.5]) {
  guns.minRange = near
  row(String(near), CLOSE.map((f) => score(side({ lighthouse: 1 }), side({ [f]: 1 }))))
  row(`${near}, half Linesmen`, CLOSE.map((f) => score(side({ linesman: 0.4, lighthouse: 0.6 }), side({ [f]: 1 }))))
}
guns.minRange = 0
