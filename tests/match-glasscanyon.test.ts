import { it } from 'vitest'
import { expectHealthyMatch, playMatch } from './helpers'

it('computer players build an economy and fight on glasscanyon', () => {
  expectHealthyMatch(playMatch(['gloam', 'keth'], 'glasscanyon', 'veteran', 9))
})
