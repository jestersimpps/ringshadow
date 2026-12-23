import type { AbilityId, Unit } from '@sim/types'
import type { Troop } from './types'

const ids = (units: readonly Unit[]): number[] => units.map((u) => u.id)

export const march = ({ world, x, y }: Troop, units: readonly Unit[], dx: number, dy = 0, queue = false): void =>
  world.issue(units[0]!.owner, { kind: 'move', units: ids(units), x: x + dx, y: y + dy, queue })

export const charge = ({ world, x, y }: Troop, units: readonly Unit[], dx: number, dy = 0): void =>
  world.issue(units[0]!.owner, { kind: 'attackMove', units: ids(units), x: x + dx, y: y + dy, queue: false })

export const strike = ({ world }: Troop, units: readonly Unit[], target: Unit): void =>
  world.issue(units[0]!.owner, { kind: 'attack', units: ids(units), targetId: target.id, queue: false })

export const stand = ({ world }: Troop, units: readonly Unit[]): void => world.issue(units[0]!.owner, { kind: 'hold', units: ids(units) })

export const cast = ({ world, x, y }: Troop, u: Unit, ability: AbilityId, dx = 0, dy = 0): void =>
  world.issue(u.owner, { kind: 'cast', units: [u.id], ability, x: x + dx, y: y + dy, queue: false })

export const once = (at: number, act: (t: Troop) => void): ((t: Troop, time: number) => void) => {
  let done = false
  return (t, time) => {
    if (done || time < at) return
    done = true
    act(t)
  }
}

export const both = (...steps: ((t: Troop, time: number) => void)[]) => (t: Troop, time: number): void => steps.forEach((s) => s(t, time))
