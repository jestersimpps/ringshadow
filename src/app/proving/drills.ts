import type { Drill, Rank } from '@app/proving/types'
import { ROLES } from '@render/flat/acting'
import { UNITS } from '@sim/factions'
import { castWell, isReady, useAbilities } from '@sim/tactics'
import type { AbilityId, FactionId, PlayerId, Unit, UnitId } from '@sim/types'
import { updateVision } from '@sim/vision'
import { World } from '@sim/world'

export const CENTRE = { x: 44, y: 86.5 }
export const PACK = 0
export const LINE = 1
const HIDING_SECONDS = 3
const DUEL_BUDGET = 700
const DUEL_MOST = 12
const THINK_TICKS = 6

export const sheetsFor = (drill: Pick<Drill, 'cast'>): string[] => [
  ...new Set([...drill.cast, ...(drill.cast.includes('hunger') ? ['skitter'] : []), ...drill.cast.flatMap((id) => ROLES[id]?.works?.sheet ?? []), 'scenery', 'places', 'effects']),
]

export const drillWorld = (seed: number, sides: readonly [FactionId, FactionId] = ['gloam', 'lamplighter']): World =>
  new World({ map: 'longshadow', seed, players: sides.map((faction) => ({ faction, name: faction })) })

const fighters = (world: World, owner: PlayerId): Unit[] => world.units.filter((u) => u.owner === owner && !u.dead && u.def.weapon !== null && isStaged(world, u))

const isStaged = (world: World, u: Unit): boolean => Math.hypot(u.x - world.player(u.owner).startX, u.y - world.player(u.owner).startY) > 12

export const troops = (world: World, owner: PlayerId): Unit[] => world.units.filter((u) => u.owner === owner && !u.dead && isStaged(world, u) && u.def.role !== 'spawn')

export const pack = (world: World): Unit[] => troops(world, PACK)

export const tower = (world: World): Unit | null => troops(world, LINE).find((u) => u.def.id === 'lighthouse') ?? null

export const grantUpgrades = (world: World, drill: Drill, on: boolean): void => {
  for (const id of drill.upgrades) for (const p of world.players) {
    if (!FITS[p.faction].has(id)) continue
    if (on) p.upgrades.add(id)
    else p.upgrades.delete(id)
  }
}

const FITS: Record<FactionId, ReadonlySet<string>> = {
  lamplighter: new Set(['throughShot', 'twinRacks', 'thickDoors', 'whitePhosphor', 'longBarrels']),
  gloam: new Set(['hookedClaws', 'barbedQuills', 'sourBile', 'quickBlood', 'litterSurge']),
  keth: new Set(['threadingNeedle', 'longRail', 'deepStillness', 'trophyRites']),
}

export const tendPowers = (world: World): void => {
  if (world.tick % THINK_TICKS) return
  useAbilities(world, PACK)
  useAbilities(world, LINE)
}

export const powersOf = (drill: Drill): AbilityId[] => [...new Set(drill.cast.flatMap((id) => UNITS[id].ability ?? []))]

export const holdersOf = (world: World, id: AbilityId): Unit[] => world.units.filter((u) => !u.dead && u.def.ability === id && !u.status.faint)

export const usePower = (world: World, id: AbilityId): boolean => holdersOf(world, id).some((u) => isReady(world, u) && castWell(world, u))

const line = (world: World, owner: PlayerId, ranks: readonly Rank[], x: number, way: 1 | -1): Unit[] =>
  ranks.flatMap(({ id, count, ahead, rows = Math.min(count, 6), gap = UNITS[id].radius * 2 + 0.45 }) =>
    Array.from({ length: count }, (_, i) => {
      const row = i % rows
      const lined = Math.min(rows, count - Math.floor(i / rows) * rows)
      const at = { x: x + way * (ahead - Math.floor(i / rows) * gap), y: CENTRE.y + (row - (lined - 1) / 2) * gap }
      const free = UNITS[id].air ? at : (world.nav.nearestFree(at.x, at.y) ?? at)
      return world.spawnUnit(id, owner, free.x, free.y, way > 0 ? 0 : Math.PI)
    }))

const send = (world: World, owner: PlayerId, x: number, y: number): void =>
  world.issue(owner, { kind: 'attackMove', units: troops(world, owner).map((u) => u.id), x, y, queue: false })

const settleHidden = (units: readonly Unit[]): void => {
  for (const u of units) if (u.def.faction === 'keth' && !u.def.air) Object.assign(u, { stillFor: HIDING_SECONDS, hidden: true })
}

const over = (world: World): boolean => !fighters(world, PACK).length || !fighters(world, LINE).length

const castOf = (...ranks: readonly (readonly Rank[])[]): UnitId[] => [...new Set(ranks.flatMap((list) => list.map((r) => r.id)))]

interface Battle extends Pick<Drill, 'id' | 'name' | 'note' | 'sides' | 'upgrades' | 'distance'> {
  left: readonly Rank[]
  right: readonly Rank[]
  gap: number
  marches: 'left' | 'right' | 'both'
  hides?: 'left' | 'right'
}

const battle = ({ left, right, gap, marches, hides, ...rest }: Battle): Drill => ({
  ...rest,
  cast: castOf(left, right),
  focus: marches === 'left' ? gap * 0.22 : 0,
  setup: (world) => {
    const [a, b] = [line(world, PACK, left, CENTRE.x - gap / 2, 1), line(world, LINE, right, CENTRE.x + gap / 2, -1)]
    if (hides) settleHidden(hides === 'left' ? a : b)
    if (marches !== 'right') send(world, PACK, CENTRE.x + gap / 2 + 2, CENTRE.y)
    if (marches !== 'left') send(world, LINE, CENTRE.x - gap / 2 - 2, CENTRE.y)
    // Workers ignore enemies on attack-move. Give each a named opponent in a duel.
    if (rest.id === 'single') {
      for (const player of world.players) updateVision(world, player)
      for (const [u, rival] of [[a[0], b[0]], [b[0], a[0]]]) {
        if (u.def.role === 'worker') world.issue(u.owner, { kind: 'attack', units: [u.id], targetId: rival.id, queue: false })
      }
    }
  },
  finished: over,
})

const spawnGuards = (world: World, count: number, x: number): Unit[] =>
  Array.from({ length: count }, (_, i) => (i / count) * Math.PI * 2 + 0.3).map((a) => world.spawnUnit('linesman', LINE, x + Math.cos(a) * 2.9, CENTRE.y + Math.sin(a) * 2.6, a))

const loops = (radius: number, turns: number): { x: number; y: number }[] =>
  Array.from({ length: turns * 12 }, (_, i) => ({ x: CENTRE.x + Math.sin((i / 12) * Math.PI * 2) * radius * 1.7, y: CENTRE.y + Math.sin((i / 6) * Math.PI * 2) * radius * 0.75 }))

const SWARM: Pick<Battle, 'sides' | 'upgrades' | 'marches'> = { sides: ['gloam', 'lamplighter'], upgrades: ['hookedClaws', 'throughShot'], marches: 'left' }

export const DRILLS: readonly Drill[] = [
  {
    id: 'siege', name: 'Siege', note: '38 Skitters climb a Lighthouse guarded by 8 Linesmen', sides: SWARM.sides, upgrades: SWARM.upgrades, cast: ['skitter', 'linesman', 'lighthouse'],
    setup: (world) => {
      line(world, PACK, [{ id: 'skitter', count: 38, ahead: 0, rows: 6, gap: 1.12 }], CENTRE.x - 8, 1)
      world.spawnUnit('lighthouse', LINE, CENTRE.x + 1, CENTRE.y, Math.PI)
      spawnGuards(world, 8, CENTRE.x + 1)
      send(world, PACK, CENTRE.x + 1, CENTRE.y)
    },
    finished: over,
  },
  battle({
    id: 'ambush', name: 'Ambush', note: 'A Lamplighter patrol walks into hidden Glaives, Longbows and a Beastcaller', sides: ['lamplighter', 'keth'], upgrades: ['throughShot', 'threadingNeedle'],
    left: [{ id: 'linesman', count: 8, ahead: 0, rows: 4 }, { id: 'torchbearer', count: 2, ahead: 1.4, gap: 2.2 }, { id: 'corpsman', count: 2, ahead: -2.6 }, { id: 'sapper', count: 2, ahead: -3.8 }, { id: 'wirehound', count: 1, ahead: 2.6 }],
    right: [{ id: 'glaive', count: 5, ahead: 1, rows: 5, gap: 1.7 }, { id: 'longbow', count: 4, ahead: -2.6, rows: 4, gap: 1.8 }, { id: 'caller', count: 1, ahead: -4 }, { id: 'mote', count: 1, ahead: 0 }],
    gap: 15, marches: 'left', hides: 'right',
  }),
  battle({
    id: 'breach', name: 'Breach', note: 'An Old Hunger leads the Gloam into a Bulwark wall and two Longlights', sides: ['gloam', 'lamplighter'], upgrades: ['barbedQuills', 'sourBile', 'throughShot', 'thickDoors'], distance: 26,
    left: [{ id: 'breaker', count: 2, ahead: 2, gap: 3 }, { id: 'tangle', count: 4, ahead: 0.6 }, { id: 'blister', count: 5, ahead: -0.8 }, { id: 'grasp', count: 4, ahead: -2 }, { id: 'quillback', count: 6, ahead: -3.4 }, { id: 'hunger', count: 1, ahead: -6 }, { id: 'dirge', count: 2, ahead: -7.6 }, { id: 'gnaw', count: 2, ahead: -9 }],
    right: [{ id: 'bulwark', count: 2, ahead: 1, gap: 4.4 }, { id: 'linesman', count: 12, ahead: -1.2, rows: 6 }, { id: 'torchbearer', count: 2, ahead: 0, gap: 3 }, { id: 'corpsman', count: 2, ahead: -3.8 }, { id: 'longlight', count: 2, ahead: -4.6, gap: 4 }],
    gap: 16, marches: 'left',
  }),
  battle({
    id: 'skyfall', name: 'Skyfall', note: 'Flyers on both sides, and Skyhooks and Gullets to bring them down', sides: ['gloam', 'lamplighter'], upgrades: ['twinRacks', 'sourBile'], distance: 26,
    left: [{ id: 'duskwing', count: 6, ahead: 1, rows: 3, gap: 1.9 }, { id: 'pall', count: 2, ahead: -1, gap: 4 }, { id: 'gullet', count: 2, ahead: -4, gap: 4 }, { id: 'matron', count: 1, ahead: -5.4 }, { id: 'skitter', count: 10, ahead: 0, rows: 5 }],
    right: [{ id: 'kestrel', count: 4, ahead: 0, rows: 4, gap: 2 }, { id: 'slagbarge', count: 1, ahead: -2 }, { id: 'skyhook', count: 4, ahead: -1, rows: 4, gap: 1.6 }, { id: 'dustrunner', count: 3, ahead: 2, rows: 3, gap: 2 }, { id: 'jammer', count: 1, ahead: -3 }, { id: 'linesman', count: 5, ahead: 0.6, rows: 5 }],
    gap: 16, marches: 'both',
  }),
  battle({
    id: 'lastlight', name: 'Last light', note: 'A Keth hunt under a Dome of light, against a Gloam flood', sides: ['gloam', 'keth'], upgrades: ['hookedClaws', 'quickBlood', 'longRail'], distance: 26,
    left: [{ id: 'skitter', count: 26, ahead: 2, rows: 7 }, { id: 'breaker', count: 2, ahead: -2, gap: 4 }, { id: 'duskwing', count: 3, ahead: -3, gap: 2 }, { id: 'quillback', count: 5, ahead: -4 }],
    right: [{ id: 'warden', count: 2, ahead: 1.4, gap: 3 }, { id: 'glaive', count: 4, ahead: 0.4, gap: 1.8 }, { id: 'lodestar', count: 2, ahead: -1.6, gap: 3 }, { id: 'bearer', count: 2, ahead: -2.6 }, { id: 'harrow', count: 1, ahead: -3.4 }, { id: 'huntmaster', count: 1, ahead: -5.4 }, { id: 'shrike', count: 3, ahead: -1, gap: 2.2 }],
    gap: 16, marches: 'left',
  }),
  battle({
    id: 'crossing', name: 'Crossing', note: 'A Threshold opens a door in front of the Lamplighter line while an Eclipse closes in', sides: ['keth', 'lamplighter'], upgrades: ['throughShot', 'trophyRites'], distance: 27,
    left: [{ id: 'echo', count: 4, ahead: 1, rows: 4, gap: 1.6 }, { id: 'glaive', count: 4, ahead: -0.6, rows: 4, gap: 1.6 }, { id: 'threshold', count: 1, ahead: 2.6 }, { id: 'eclipse', count: 1, ahead: -3 }, { id: 'mote', count: 2, ahead: 6, gap: 5 }],
    right: [{ id: 'linesman', count: 10, ahead: 0, rows: 5 }, { id: 'jammer', count: 2, ahead: -2.4, gap: 3 }, { id: 'skyhook', count: 2, ahead: -1.6, gap: 4 }, { id: 'torchbearer', count: 2, ahead: 1, gap: 4 }, { id: 'longlight', count: 1, ahead: -4 }],
    gap: 21, marches: 'left',
  }),
  {
    id: 'undertow', name: 'Old Hunger', note: 'Undertow catches a patrol. Kill Old Hunger within six seconds to save them.',
    cast: ['hunger', 'linesman', 'sapper'], sides: SWARM.sides, upgrades: [], distance: 11,
    setup: (world) => {
      const { x, y } = CENTRE
      const beast = world.spawnUnit('hunger', PACK, x - 5, y, 0)
      for (const [dx, dy] of [[-1.1, -0.5], [0.35, -1], [1.32, 0.25], [-0.28, 0.8]]) {
        const guard = world.spawnUnit(dx > 1 ? 'sapper' : 'linesman', LINE, x + dx, y + dy, Math.PI)
        guard.hold = true
      }
      world.issue(PACK, { kind: 'cast', units: [beast.id], ability: 'undertow', x, y, queue: false })
    },
    finished: over,
  },
  battle({ ...SWARM, id: 'duel', name: 'Duel', note: '3 Skitters hunt 2 Linesmen', upgrades: [], left: [{ id: 'skitter', count: 3, ahead: 0, rows: 2 }], right: [{ id: 'linesman', count: 2, ahead: 0 }], gap: 9 }),
  battle({ ...SWARM, id: 'hunt', name: 'Hunt', note: '10 Skitters rush 8 Linesmen', upgrades: [], left: [{ id: 'skitter', count: 10, ahead: 0, rows: 3 }], right: [{ id: 'linesman', count: 8, ahead: 0, rows: 4 }], gap: 14 }),
  battle({ ...SWARM, id: 'swarm', name: 'Swarm', note: '40 Skitters against 30 Linesmen', upgrades: [], left: [{ id: 'skitter', count: 40, ahead: 0, rows: 7 }], right: [{ id: 'linesman', count: 30, ahead: 0, rows: 6 }], gap: 10 }),
  battle({ ...SWARM, id: 'flood', name: 'Flood', note: '180 Skitters against 130 Linesmen, to test speed', upgrades: [], left: [{ id: 'skitter', count: 180, ahead: 0, rows: 14 }], right: [{ id: 'linesman', count: 130, ahead: 0, rows: 11 }], gap: 8 }),
  {
    id: 'turns', name: 'Turns', note: 'A small pack runs a figure of eight', sides: SWARM.sides, upgrades: [], cast: ['skitter'],
    setup: (world) => {
      const units = line(world, PACK, [{ id: 'skitter', count: 5, ahead: 0, rows: 2 }], CENTRE.x, 1).map((u) => u.id)
      loops(4.6, 3).forEach((p, i) => world.issue(PACK, { kind: 'move', units, ...p, queue: i > 0 }))
    },
    finished: (world) => pack(world).every((u) => u.action === 'idle') && world.time > 5,
  },
  {
    id: 'gallop', name: 'Gallop', note: 'Compare the Wirehound, Skitter and Breaker on the straights and through the bends',
    sides: ['lamplighter', 'gloam'], upgrades: [], cast: ['wirehound', 'skitter', 'breaker'], distance: 16,
    setup: (world) => {
      const runners = ['wirehound', 'skitter', 'breaker'] as const
      const lap = [[4, 0], [5.1, 0.8], [4, 1.6], [-4, 1.6], [-5.1, 0.8], [-4, 0]] as const
      runners.forEach((id, i) => {
        const y = CENTRE.y + (i - 1) * 3.8 - 1
        const u = world.spawnUnit(id, PACK, CENTRE.x - 4, y)
        for (const [dx, dy] of lap)
          world.issue(PACK, { kind: 'move', units: [u.id], x: CENTRE.x + dx, y: y + dy, queue: true })
      })
    },
    finished: (world) => world.time > 5 && pack(world).every((u) => !u.orders.length),
  },
  {
    id: 'corners', name: 'Hairpins', note: 'Watch a Linesman, Dustrunner and Longlight reverse and take sharp bends',
    sides: ['lamplighter', 'gloam'], upgrades: [], cast: ['linesman', 'dustrunner', 'longlight'], distance: 18,
    setup: (world) => {
      const lanes = ['linesman', 'dustrunner', 'longlight'] as const
      const route = [[3, 0], [-3, 0], [-3, 1.65], [3, 1.65], [3, 0], [-3, 0]] as const
      lanes.forEach((id, i) => {
        const y = CENTRE.y + (i - 1) * 4 - 0.6
        const u = world.spawnUnit(id, PACK, CENTRE.x - 3, y, Math.PI)
        for (const [dx, dy] of route) {
          world.issue(PACK, { kind: 'move', units: [u.id], x: CENTRE.x + dx, y: y + dy, queue: true })
        }
      })
    },
    finished: (world) => world.time > 5 && pack(world).every((u) => !u.orders.length),
  },
  {
    id: 'rest', name: 'Rest', note: 'Wounded Skitters breathe and heal, facing every way', sides: SWARM.sides, upgrades: [], cast: ['skitter'],
    setup: (world) => {
      Array.from({ length: 12 }, (_, i) => {
        const u = world.spawnUnit('skitter', PACK, CENTRE.x - 6 + (i % 4) * 4, CENTRE.y - 4 + Math.floor(i / 4) * 3.4, (i / 12) * Math.PI * 2)
        if (i % 2) u.hp = 14
      })
    },
    finished: () => false,
  },
]

export const headcount = (id: UnitId): number => {
  const { cost, batch } = UNITS[id]
  return Math.max(1, Math.min(DUEL_MOST, Math.round(DUEL_BUDGET / Math.max(25, (cost.iron + cost.phosphor) / batch))))
}

export const single = (a: UnitId, b: UnitId): Drill => battle({
  id: 'single', name: '1v1', note: `${UNITS[a].name} vs ${UNITS[b].name}`, sides: [UNITS[a].faction, UNITS[b].faction],
  left: [{ id: a, count: 1, ahead: 0 }], right: [{ id: b, count: 1, ahead: 0 }],
  gap: 5.5, distance: 11, marches: 'both', upgrades: [],
})

// An opt-in close start for checking contact against a faster ranged target.
// The defender still aims and shoots. A normal duel keeps both move orders.
export const contactDuel = (a: UnitId, b: UnitId): Drill => {
  const duel = single(a, b)
  const spacing = UNITS[a].radius + UNITS[b].radius + 0.13
  return {
    ...duel, distance: Math.max(7, spacing * 3.8),
    note: duel.note + ' · Close start, defender holds position',
    setup(world) {
      duel.setup(world)
      const left = troops(world, PACK)[0]!
      const right = troops(world, LINE)[0]!
      left.x = left.px = CENTRE.x - spacing / 2
      right.x = right.px = CENTRE.x + spacing / 2
      world.issue(PACK, { kind: 'attack', units: [left.id], targetId: right.id, queue: false })
      world.issue(LINE, { kind: 'hold', units: [right.id] })
    },
  }
}

export const versus = (a: UnitId, b: UnitId): Drill => {
  const [left, right] = [a, b].map((id): Rank[] => [{ id, count: headcount(id), ahead: 0, rows: 4 }]) as [Rank[], Rank[]]
  const [one, two] = [UNITS[a], UNITS[b]]
  return battle({
    id: 'versus', name: 'Your pick', note: `${headcount(a)} ${one.name} against ${headcount(b)} ${two.name}, for about the same cost`, sides: [one.faction, two.faction],
    upgrades: [...FITS[one.faction], ...FITS[two.faction]] as Drill['upgrades'], left, right, gap: 13, marches: 'both',
  })
}

export const parade = (faction: FactionId, rival: FactionId): Drill => {
  const cast = Object.values(UNITS).filter((u) => u.faction === faction && u.role !== 'spawn').map((u) => u.id)
  return {
    id: 'parade', name: 'Parade', note: `Every ${faction} unit side by side`, sides: [faction, rival], cast, upgrades: [], distance: 21,
    setup: (world) => cast.forEach((id, i) => {
      const u = world.spawnUnit(id, PACK, CENTRE.x - 7.6 + (i % 5) * 3.8, CENTRE.y - 3.4 + Math.floor(i / 5) * 4.2, 0.9)
      u.hold = true
      u.exposedUntil = Infinity
    }),
    finished: () => false,
  }
}
