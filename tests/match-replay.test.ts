import { expect, it } from 'vitest'
import type { World } from '@sim/world'
import { playMatch } from './helpers'

it('plays the same match twice from the same seed', () => {
  const print = (w: World): string => w.units.map((u) => `${u.id}:${u.x.toFixed(4)},${u.y.toFixed(4)},${u.hp.toFixed(2)}`).join('|')
  const play = (): World => playMatch(['lamplighter', 'keth'], 'longshadow', 'nightmare', 5)
  expect(print(play())).toBe(print(play()))
})
