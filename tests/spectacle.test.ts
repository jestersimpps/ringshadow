import { DRILLS, drillWorld, grantUpgrades, parade, sheetsFor, tendPowers } from '@app/proving/drills'
import type { Drill } from '@app/proving/types'
import { ROLES } from '@render/flat/acting'
import { Bursts } from '@render/flat/bursts'
import type { Canvas } from '@render/flat/canvas'
import { Clashes } from '@render/flat/clashes'
import { Magnetism } from '@render/flat/magnetism'
import { Marks } from '@render/flat/marks'
import type { Effect, Line, Painter, Spot } from '@render/flat/painter'
import { Shots } from '@render/flat/shots'
import type { SheetInfo } from '@render/flat/types'
import { ABILITIES, FACTION_IDS, UNITS } from '@sim/factions'
import type { AbilityId, SimEvent, Unit } from '@sim/types'
import { DT, type World } from '@sim/world'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const effects = JSON.parse(readFileSync('public/art/sprites/effects.json', 'utf8')) as SheetInfo
const SECONDS = 24

class Rehearsal {
  readonly used = new Set<string>()
  readonly broken: string[] = []
  private readonly bursts = new Bursts()
  private readonly canvas: Canvas
  private readonly shots: Shots
  private readonly marks: Marks
  private clock = 0

  constructor(private readonly world: World) {
    const painter = {
      frames: (name: string): number => effects.clips[name as keyof typeof effects.clips]?.frames ?? 0,
      effect: (e: Effect): void => this.check(e.name, [e.x, e.y, e.z, e.scale, e.spin, e.fade, e.frame, e.order]),
      line: (from: Spot, to: Spot, l: Line): void => this.check(l.name, [...from, ...to, l.thick]),
    } as unknown as Painter
    this.canvas = {
      world, painter, bursts: this.bursts, clock: 0, groundAt: () => 1, inView: () => true,
      spotOf: (u: Unit): Spot => [u.x, 1 + (ROLES[u.def.id]?.lift ?? 0), u.y], headingOf: (u: Unit) => u.facing,
    }
    const magnetism = new Magnetism(this.canvas)
    this.shots = new Shots(this.canvas, new Clashes(this.canvas, () => undefined, (x, y, z, size) => this.shots.explode(x, y, z, size)), magnetism, () => undefined)
    this.marks = new Marks(this.canvas, this.shots, magnetism)
  }

  step(events: readonly SimEvent[]): void {
    this.clock += DT
    Object.assign(this.canvas, { clock: this.clock })
    for (const e of events) {
      if (e.kind === 'fire') this.shots.fired(e)
      else if (e.kind === 'impact') this.shots.landed(e)
      else this.marks.event(e)
    }
    this.marks.draw(DT)
    this.shots.draw(DT, 0.5)
    for (const u of this.world.units) {
      const role = ROLES[u.def.id]
      if (role) this.marks.wear(u, role, this.canvas.spotOf(u), DT)
    }
    this.bursts.draw(this.canvas.painter, DT, this.canvas.inView)
  }

  private check(name: string, numbers: readonly number[]): void {
    this.used.add(name)
    if (!effects.clips[name as keyof typeof effects.clips] || !numbers.every(Number.isFinite)) this.broken.push(`${name} ${numbers.join(' ')}`)
  }
}

const rehearse = (drill: Drill): { cast: Set<AbilityId>; stage: Rehearsal } => {
  const world = drillWorld(3, drill.sides)
  drill.setup(world)
  grantUpgrades(world, drill, true)
  const stage = new Rehearsal(world)
  const cast = new Set<AbilityId>()
  while (world.time < SECONDS && !drill.finished(world)) {
    tendPowers(world)
    world.step()
    for (const e of world.events) if (e.kind === 'cast') cast.add(e.ability)
    stage.step(world.events)
  }
  return { cast, stage }
}

describe('spectacle', () => {
  const seen = new Set<AbilityId>()

  it.each(DRILLS.filter((d) => d.id !== 'flood'))('draws the $name drill without a missing picture or a broken number', (drill) => {
    const { cast, stage } = rehearse(drill)
    cast.forEach((id) => seen.add(id))
    expect(stage.broken.slice(0, 5)).toEqual([])
  })

  it('puts every unit in at least one battle', () => {
    const cast = new Set(DRILLS.flatMap((d) => d.cast))
    const missing = Object.values(UNITS).filter((u) => u.role !== 'spawn' && !cast.has(u.id)).map((u) => u.id)
    expect(missing).toEqual([])
  })

  it('shows every special attack in a battle', () => {
    expect((Object.keys(ABILITIES) as AbilityId[]).filter((id) => !seen.has(id))).toEqual([])
  })

  it('parades all thirteen units of each side', () => {
    for (const id of FACTION_IDS) expect(sheetsFor(parade(id, 'gloam')).filter((n) => n in UNITS)).toHaveLength(13)
  })
})
