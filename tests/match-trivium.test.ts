import { it } from 'vitest'
import { expectHealthyMatch, playMatch } from './helpers'

it('computer players build an economy and fight on trivium', () => {
  expectHealthyMatch(playMatch(['lamplighter', 'gloam', 'keth'], 'trivium', 'veteran', 9))
})
