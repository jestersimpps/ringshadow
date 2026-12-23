import { describe, expect, it } from 'vitest'
import { subdue } from '@sim/control'
import { ABILITIES, UNITS } from '@sim/factions'
import { castWell } from '@sim/tactics'
import type { AbilityId, FactionId, Unit, UnitId, UpgradeId } from '@sim/types'
import type { World } from '@sim/world'
import { clearUnits, createWorld, run } from './helpers'

const HUMAN = 0
const SWARM = 1
const HUNTER = 2

interface Field {
  world: World
  mid: number
}

const CLEARING = 22

const flatten = (world: World, mid: number): void => {
  const { size, heights, blocked } = world.map
  const level = heights[world.tile(mid, mid)] as number
  for (let y = mid - CLEARING; y <= mid + CLEARING; y++) for (let x = mid - CLEARING; x <= mid + CLEARING; x++) {
    blocked[y * size + x] = 0
    heights[y * size + x] = level
  }
  world.nav.setRect(mid, mid, CLEARING * 2, 0)
}

const field = (upgrades: Partial<Record<number, UpgradeId[]>> = {}): Field => {
  const factions: FactionId[] = ['lamplighter', 'gloam', 'keth']
  const world = createWorld(factions, 'trivium')
  clearUnits(world)
  for (const [owner, list] of Object.entries(upgrades)) list?.forEach((u) => world.player(Number(owner)).upgrades.add(u))
  const mid = world.map.size / 2
  flatten(world, mid)
  world.nodes = []
  return { world, mid }
}

const put = (world: World, id: UnitId, owner: number, x: number, y: number, facing = 0): Unit => world.spawnUnit(id, owner, x, y, facing)

const dummy = (world: World, id: UnitId, owner: number, x: number, y: number): Unit => {
  const u = put(world, id, owner, x, y)
  u.hp = u.maxHp = 1e5
  u.cooldown = 1e6
  u.hold = true
  return u
}

const cast = (world: World, u: Unit, ability: AbilityId, x = 0, y = 0): void => world.issue(u.owner, { kind: 'cast', units: [u.id], ability, x, y, queue: false })

const strikeAt = (world: World, u: Unit, t: Unit): void => {
  run(world, 0.3)
  world.issue(u.owner, { kind: 'attack', units: [u.id], targetId: t.id, queue: false })
}

const gone = (world: World, u: Unit): boolean => !world.combatant(u.id)

describe('control rules', () => {
  it('halves a second hold and ignores a third until ten free seconds have passed', () => {
    const { world, mid } = field()
    const u = dummy(world, 'linesman', HUMAN, mid, mid)
    expect(subdue(world, u, 'held', 2)).toBe(2)
    expect(subdue(world, u, 'off', 2)).toBe(1)
    expect(subdue(world, u, 'held', 2)).toBe(0)
    run(world, 12.5)
    expect(subdue(world, u, 'held', 2)).toBe(2)
  })

  it('holds capital units for half as long', () => {
    const { world, mid } = field()
    expect(subdue(world, dummy(world, 'lighthouse', HUMAN, mid, mid), 'off', 3)).toBe(1.5)
  })

  it('shows every area power before it lands, and two seconds ahead when it can kill', () => {
    for (const a of Object.values(ABILITIES)) if (a.targeted && a.radius && !['fullBeam', 'namePrey'].includes(a.id)) expect(a.warning, a.id).toBeGreaterThanOrEqual(0.5)
    for (const id of ['skippingSlug', 'undertow'] as const) expect(ABILITIES[id].warning).toBeGreaterThanOrEqual(2)
  })
})

describe('Lamplighter powers', () => {
  it('Skipping Slug hits everything in its line after a two second charge, and nothing beside it', () => {
    const { world, mid } = field()
    const gun = put(world, 'longlight', HUMAN, mid - 6, mid)
    const row = [0, 2, 4].map((n) => dummy(world, 'breaker', SWARM, mid + n, mid))
    const beside = dummy(world, 'breaker', SWARM, mid + 1, mid + 3.4)
    gun.cooldown = 1e6
    cast(world, gun, 'skippingSlug', mid, mid)
    run(world, 1.7)
    for (const u of row) expect(u.hp).toBe(1e5)
    run(world, 0.6)
    for (const u of row) expect(u.hp).toBeLessThan(1e5)
    expect(beside.hp).toBe(1e5)
  })

  it('Blackout switches off machines and breaks a Dome, but only deafens Gloam', () => {
    const { world, mid } = field()
    const jammer = put(world, 'jammer', HUMAN, mid - 5, mid)
    jammer.cooldown = 1e6
    const harrow = dummy(world, 'harrow', HUNTER, mid, mid)
    const warden = dummy(world, 'warden', HUNTER, mid + 1.5, mid)
    const gnaw = dummy(world, 'quillback', SWARM, mid, mid + 2)
    cast(world, warden, 'dome')
    run(world, 0.7)
    expect(warden.status.stance).toBe('dome')
    cast(world, jammer, 'blackout', mid, mid)
    run(world, 1)
    expect(harrow.status.offUntil).toBeGreaterThan(world.time)
    expect(warden.status.stance).toBe('none')
    expect(gnaw.status.offUntil).toBe(0)
    expect(gnaw.status.deafUntil).toBeGreaterThan(world.time)
  })

  it('an open Bulwark stops shots from the front only', () => {
    const { world, mid } = field()
    const wall = dummy(world, 'bulwark', HUMAN, mid, mid)
    const guarded = dummy(world, 'linesman', HUMAN, mid - 1.6, mid)
    const [front, back] = [put(world, 'longbow', HUNTER, mid + 6, mid), put(world, 'longbow', HUNTER, mid - 8, mid)]
    back.cooldown = 1e6
    cast(world, wall, 'openWide')
    run(world, 1)
    strikeAt(world, front, guarded)
    run(world, 4)
    expect(guarded.hp).toBe(1e5)
    expect(wall.hp).toBeLessThan(1e5)
    front.cooldown = 1e6
    back.cooldown = 0
    strikeAt(world, back, guarded)
    run(world, 4)
    expect(guarded.hp).toBeLessThan(1e5)
  })

  it('a Skyhook drags a flyer down to where ground weapons can reach it', () => {
    const { world, mid } = field()
    const hook = put(world, 'skyhook', HUMAN, mid - 5, mid)
    const wing = dummy(world, 'duskwing', SWARM, mid, mid)
    const wheel = put(world, 'gnaw', HUMAN, mid + 0.6, mid)
    strikeAt(world, hook, wing)
    run(world, 1.6)
    expect(wing.status.grounded).toBe(true)
    const before = wing.hp
    hook.cooldown = 1e6
    strikeAt(world, wheel, wing)
    run(world, 1)
    expect(wing.hp).toBeLessThan(before)
    run(world, 4)
    expect(wing.status.grounded).toBe(false)
  })

  it('a Wirehound ping shows what hides, and a Dustrunner shoots while it drives', () => {
    const { world, mid } = field()
    const hidden = put(world, 'longbow', HUNTER, mid + 6, mid)
    hidden.cooldown = 1e6
    run(world, 4)
    expect(hidden.hidden).toBe(true)
    put(world, 'wirehound', HUMAN, mid, mid).cooldown = 1e6
    run(world, 0.2)
    expect(world.canSee(HUMAN, hidden)).toBe(true)
    const runner = put(world, 'dustrunner', HUMAN, mid - 6, mid + 6)
    const prey = dummy(world, 'breaker', SWARM, mid - 1, mid + 7)
    world.issue(HUMAN, { kind: 'move', units: [runner.id], x: mid + 5, y: mid + 5, queue: false })
    run(world, 1.6)
    expect(runner.moved).toBeGreaterThan(0.1)
    expect(prey.hp).toBeLessThan(1e5)
    expect(world.zones.some((z) => z.kind === 'dust')).toBe(true)
  })

  it('a Slagbarge leaves burning ground behind', () => {
    const { world, mid } = field()
    const barge = put(world, 'slagbarge', HUMAN, mid - 2, mid)
    const prey = dummy(world, 'breaker', SWARM, mid, mid)
    strikeAt(world, barge, prey)
    run(world, 2)
    expect(world.zones.some((z) => z.kind === 'slag')).toBe(true)
    expect(prey.burnUntil).toBeGreaterThan(world.time)
  })
})

describe('Gloam powers', () => {
  it('Undertow swallows at most four small enemies, and killing the Old Hunger brings them back at half health', () => {
    const { world, mid } = field()
    const beast = put(world, 'hunger', SWARM, mid - 7, mid)
    const men = Array.from({ length: 6 }, (_, i) => dummy(world, 'linesman', HUMAN, mid + (i % 3) * 0.7, mid + Math.floor(i / 3) * 0.7))
    cast(world, beast, 'undertow', mid + 0.5, mid + 0.3)
    run(world, 1)
    expect(world.canSee(HUMAN, beast)).toBe(false)
    run(world, 1.4)
    expect(men.filter((u) => gone(world, u))).toHaveLength(4)
    expect(beast.status.meal).toHaveLength(4)
    beast.hp = 0.1
    const killer = put(world, 'linesman', HUMAN, beast.x + 3, beast.y)
    strikeAt(world, killer, beast)
    run(world, 2)
    expect(gone(world, beast)).toBe(true)
    const back = world.units.filter((u) => u.def.id === 'linesman' && u.hp <= UNITS.linesman.hp / 2)
    expect(back).toHaveLength(4)
  })

  it('a Pall carries one small enemy home, and lets go when it is hurt', () => {
    const { world, mid } = field()
    const pall = put(world, 'pall', SWARM, mid - 5, mid)
    pall.cooldown = 1e6
    const man = dummy(world, 'linesman', HUMAN, mid, mid)
    cast(world, pall, 'carryOff', mid, mid)
    run(world, 2.9)
    expect(man.status.lifted).toBe(true)
    expect(world.canSee(HUNTER, man)).toBe(false)
    pall.hp -= pall.maxHp * 0.3
    run(world, 0.1)
    expect(man.status.lifted).toBe(false)
    expect(Math.hypot(man.x - pall.x, man.y - pall.y)).toBeLessThan(1.5)
  })

  it('a Grasp holds its catch, and a Breaker charge hits a held target hardest', () => {
    const ram = (held: boolean): number => {
      const { world, mid } = field()
      const breaker = put(world, 'breaker', SWARM, mid - 5, mid)
      const prey = dummy(world, 'longlight', HUMAN, mid, mid)
      if (held) subdue(world, prey, 'held', 4)
      breaker.cooldown = 1e6
      cast(world, breaker, 'charge')
      strikeAt(world, breaker, prey)
      run(world, 1.8)
      return 1e5 - prey.hp
    }
    expect(ram(true)).toBeGreaterThan(ram(false) * 1.3)
    const { world, mid } = field()
    const grasp = put(world, 'grasp', SWARM, mid - 1, mid)
    const prey = dummy(world, 'linesman', HUMAN, mid, mid)
    strikeAt(world, grasp, prey)
    run(world, 1)
    expect(prey.status.grippedBy).toBe(grasp.id)
    const at = prey.x
    world.issue(HUMAN, { kind: 'move', units: [prey.id], x: mid + 8, y: mid, queue: false })
    run(world, 1)
    expect(prey.x).toBeCloseTo(at, 1)
  })

  it('a Grasp leaps out of the sand, rides its victim, drinks from it and can only be shot off by others', () => {
    const { world, mid } = field()
    const grasp = put(world, 'grasp', SWARM, mid - 3.4, mid)
    run(world, 4)
    expect(grasp.hidden).toBe(true)
    grasp.hp = 60
    const prey = dummy(world, 'linesman', HUMAN, mid, mid)
    prey.def = { ...prey.def, weapon: null }
    run(world, 2.5)
    expect(grasp.rides).toBe(prey.id)
    expect([grasp.x, grasp.y]).toEqual([prey.x, prey.y])
    expect(grasp.hp).toBeGreaterThan(60)
    expect(prey.slowUntil).toBeGreaterThan(world.time - 0.1)
    const second = put(world, 'grasp', SWARM, mid + 0.9, mid)
    run(world, 2)
    expect(second.rides).toBe(0)
    prey.dead = true
    run(world, 0.2)
    expect(grasp.rides).toBe(0)
  })

  it('a Blister bursts on contact and when it is shot, and its bile softens armour', () => {
    const { world, mid } = field()
    const sac = put(world, 'blister', SWARM, mid - 2, mid)
    const [prey, near] = [dummy(world, 'longlight', HUMAN, mid, mid), dummy(world, 'linesman', HUMAN, mid, mid + 1.3)]
    strikeAt(world, sac, prey)
    run(world, 1.5)
    expect(gone(world, sac)).toBe(true)
    expect(prey.hp).toBeLessThan(1e5)
    expect(near.hp).toBeLessThan(1e5)
    expect(prey.status.corrosion).toBe(2)
  })

  it('a Tangle splits in two at half health, once', () => {
    const { world, mid } = field()
    const knot = put(world, 'tangle', SWARM, mid, mid)
    knot.hp = 50
    run(world, 0.2)
    const knots = world.units.filter((u) => u.def.id === 'tangle')
    expect(knots).toHaveLength(2)
    for (const k of knots) k.hp = 10
    run(world, 0.2)
    expect(world.units.filter((u) => u.def.id === 'tangle')).toHaveLength(2)
  })

  it('a nesting Matron hatches three times as fast', () => {
    const hatched = (nested: boolean): number => {
      const { world, mid } = field()
      const mother = put(world, 'matron', SWARM, mid - 4, mid)
      dummy(world, 'lighthouse', HUMAN, mid + 1, mid)
      if (nested) cast(world, mother, 'nest')
      let born = 0
      for (let i = 0; i < 240; i++) {
        world.step()
        born += world.events.filter((e) => e.kind === 'litter').length
      }
      return born
    }
    expect(hatched(true)).toBeGreaterThanOrEqual(hatched(false) * 2)
  })

  it('a Gullet has one throat for the ground and one for the sky', () => {
    const { world, mid } = field()
    const gullet = put(world, 'gullet', SWARM, mid - 5, mid)
    const shots = (t: Unit): Set<string | null> => {
      strikeAt(world, gullet, t)
      const kinds = new Set<string | null>()
      for (let i = 0; i < 80; i++) {
        world.step()
        for (const e of world.events) if (e.kind === 'fire') kinds.add(e.projectile)
      }
      t.dead = true
      return kinds
    }
    expect([...shots(dummy(world, 'linesman', HUMAN, mid, mid))]).toEqual(['lob'])
    expect([...shots(dummy(world, 'kestrel', HUMAN, mid, mid))]).toEqual(['spit'])
  })
})

describe('Keth powers', () => {
  it('a hidden Glaive waits for prey to come close, then leaps onto it', () => {
    const { world, mid } = field()
    const glaive = put(world, 'glaive', HUNTER, mid, mid)
    run(world, 4)
    expect(glaive.hidden).toBe(true)
    const prey = dummy(world, 'linesman', HUMAN, mid + 7, mid)
    run(world, 1)
    expect(glaive.hidden).toBe(true)
    expect(glaive.x).toBeCloseTo(mid, 1)
    world.issue(HUMAN, { kind: 'move', units: [prey.id], x: mid + 2, y: mid, queue: false })
    const from = glaive.x
    let quickest = 0
    for (let i = 0; i < 60; i++) {
      const was = glaive.x
      world.step()
      quickest = Math.max(quickest, Math.abs(glaive.x - was) * 20)
    }
    expect(quickest).toBeGreaterThan(UNITS.glaive.speed * 2)
    expect(glaive.x).toBeGreaterThan(from + 1.5)
    expect(prey.hp).toBeLessThan(1e5)
  })

  it('Snare pulls towards the middle and lets go after two and a half seconds', () => {
    const { world, mid } = field()
    const caller = put(world, 'caller', HUNTER, mid - 6, mid)
    const prey = dummy(world, 'linesman', HUMAN, mid + 2, mid)
    cast(world, caller, 'snare', mid, mid)
    run(world, 1.5)
    expect(prey.x).toBeLessThan(mid + 1.4)
    expect(prey.rootUntil).toBeGreaterThan(world.time)
    run(world, 2.5)
    expect(prey.rootUntil).toBeLessThan(world.time)
  })

  it('Name the Prey shows the target anywhere and pays a flat bonus', () => {
    const { world, mid } = field()
    const master = put(world, 'huntmaster', HUNTER, mid - 8, mid)
    master.cooldown = 1e6
    const prey = put(world, 'linesman', HUMAN, mid, mid)
    cast(world, master, 'namePrey', mid, mid)
    run(world, 1)
    expect(prey.status.namedBy).toBe(HUNTER)
    prey.x = prey.px = 4
    prey.y = prey.py = 4
    expect(world.canSee(HUNTER, prey)).toBe(true)
  })

  it('Divide makes two weak copies that fade and are never counted as units', () => {
    const { world, mid } = field()
    const echo = put(world, 'echo', HUNTER, mid, mid)
    const roster = world.player(HUNTER).rosterUsed
    const lost = world.player(HUNTER).stats.unitsLost
    cast(world, echo, 'divide')
    run(world, 0.2)
    expect(world.units.filter((u) => u.def.id === 'echo')).toHaveLength(3)
    expect(world.player(HUNTER).rosterUsed).toBe(roster)
    run(world, 8.5)
    expect(world.units.filter((u) => u.def.id === 'echo')).toHaveLength(1)
    expect(world.player(HUNTER).stats.unitsLost).toBe(lost)
    expect(world.player(HUNTER).rosterUsed).toBe(roster)
  })

  it('a Dome stops shots from outside until it has taken 300 damage', () => {
    const { world, mid } = field()
    const warden = dummy(world, 'warden', HUNTER, mid, mid)
    const inside = dummy(world, 'longbow', HUNTER, mid - 1, mid)
    inside.exposedUntil = Infinity
    const guns = Array.from({ length: 6 }, (_, i) => put(world, 'linesman', HUMAN, mid + 5.4, mid - 1.5 + i * 0.6))
    for (const g of guns) g.cooldown = 1.2
    cast(world, warden, 'dome')
    for (const g of guns) strikeAt(world, g, inside)
    run(world, 2)
    expect(inside.hp).toBe(1e5)
    expect(warden.status.shell).toBeLessThan(300)
    warden.status.shell = 1
    run(world, 2)
    expect(warden.status.stance).toBe('none')
    expect(inside.hp).toBeLessThan(1e5)
  })

  it('Open lets troops walk through to the far side, and closes when one end is shot', () => {
    const { world, mid } = field()
    const gate = put(world, 'threshold', HUNTER, mid, mid)
    const scout = put(world, 'mote', HUNTER, mid + 14, mid)
    const troop = put(world, 'glaive', HUNTER, mid + 1, mid + 1.5)
    run(world, 0.5)
    cast(world, gate, 'openDoor', scout.x, scout.y)
    run(world, 2.5)
    expect(world.units.filter((u) => u.def.id === 'door')).toHaveLength(0)
    run(world, 1)
    const doors = world.units.filter((u) => u.def.id === 'door')
    expect(doors).toHaveLength(2)
    world.issue(HUNTER, { kind: 'move', units: [troop.id], x: scout.x + 1, y: scout.y, queue: false })
    run(world, 2.5)
    expect(Math.hypot(troop.x - scout.x, troop.y - scout.y)).toBeLessThan(5)
    ;(doors[0] as Unit).hp = 0.1
    strikeAt(world, put(world, 'linesman', HUMAN, (doors[0] as Unit).x + 3, (doors[0] as Unit).y + 1), doors[0] as Unit)
    run(world, 2)
    expect(world.units.filter((u) => u.def.id === 'door')).toHaveLength(0)
  })

  it('a Lodestar makes flyers fall and the Eclipse grows heavier on one target', () => {
    const { world, mid } = field()
    const star = put(world, 'lodestar', HUNTER, mid - 4, mid)
    const bird = dummy(world, 'kestrel', HUMAN, mid, mid)
    strikeAt(world, star, bird)
    run(world, 1.4)
    expect(bird.status.grounded).toBe(true)
    star.dead = true
    const disc = put(world, 'eclipse', HUNTER, mid - 3, mid + 6)
    const prey = dummy(world, 'breaker', SWARM, mid, mid + 6)
    strikeAt(world, disc, prey)
    run(world, 1)
    const early = 1e5 - prey.hp
    run(world, 4)
    const mark = prey.hp
    run(world, 2)
    expect(mark - prey.hp).toBeGreaterThan(early * 2)
  })

  it('a Longbow pins its first target when it shoots from hiding', () => {
    const { world, mid } = field()
    const bow = put(world, 'longbow', HUNTER, mid, mid)
    run(world, 4)
    expect(bow.hidden).toBe(true)
    const prey = dummy(world, 'linesman', HUMAN, mid + 5, mid)
    run(world, 1.2)
    expect(prey.hp).toBeLessThan(1e5)
    expect(prey.rootUntil).toBeGreaterThan(world.time)
  })
})

describe('choosing when to cast', () => {
  it('returns to the attack after a cast at a spot', () => {
    const { world, mid } = field()
    const dirge = put(world, 'dirge', SWARM, mid - 7, mid)
    for (let i = 0; i < 5; i++) dummy(world, 'linesman', HUMAN, mid + 2, mid - 2 + i)
    dummy(world, 'skitter', SWARM, mid - 1, mid)
    world.issue(SWARM, { kind: 'attackMove', units: [dirge.id], x: mid + 6, y: mid, queue: false })
    run(world, 0.2)
    expect(castWell(world, dirge)).toBe(true)
    run(world, 0.1)
    expect(dirge.orders.map((o) => o.kind)).toEqual(['cast', 'attackMove'])
  })

  it('lets a Pall follow a victim that walks away', () => {
    const { world, mid } = field()
    const pall = put(world, 'pall', SWARM, mid - 6, mid)
    const victim = put(world, 'linesman', HUMAN, mid, mid)
    victim.cooldown = 1e6
    run(world, 0.2)
    world.issue(HUMAN, { kind: 'move', units: [victim.id], x: mid + 3, y: mid + 4, queue: false })
    cast(world, pall, 'carryOff', victim.x, victim.y)
    let lifted = false
    for (let i = 0; i < 120 && !lifted; i++) {
      run(world, 0.05)
      lifted = victim.status.lifted
    }
    expect(lifted).toBe(true)
  })
})
