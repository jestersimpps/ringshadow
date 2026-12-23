import { it } from 'vitest'
import { expectHealthyMatch, playMatch } from './helpers'

it('computer players build an economy and fight on longshadow', () => {
  expectHealthyMatch(playMatch(['lamplighter', 'gloam'], 'longshadow', 'veteran', 9))
})
