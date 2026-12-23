import type { FactionId } from '@sim/types'
import type { GuideFaction } from '@guide/types'

export const PLANET = [
  { name: 'Iron falls from the sky', text: 'The rings are the remains of a moon. Pieces come down every day as skyiron: heavy, magnetic and worth fighting for. All three peoples build with it.' },
  { name: 'The air is thin and full of grit', text: 'Nothing with lungs survives long without a filter. Wings and rotors have to be huge, and cloth, paint and skin are sanded away within a season.' },
  { name: 'The light is underground', text: 'Phosphor grows in glowing veins below the crust and breaks the surface as green blooms. It feeds the swarm, powers the machines and starts most of the wars.' },
] as const

export const GUIDE_FACTIONS: Record<FactionId, GuideFaction> = {
  lamplighter: {
    id: 'lamplighter', name: 'Lamplighter Corps', people: 'Humans',
    survival: 'They patch, weld and breathe through hoses.',
    history: 'Sixty-one years ago the colony ship Patient Ada tried to cross the rings and lost. The survivors named the planet Landfall because nobody was in the mood for something better. Everything they own is still made of the ship. A lit lamp means a person has checked the ground there, and the Corps exists to keep lighting the next one.',
    playstyle: 'Slow, tough and long-ranged. Build a line, keep it repaired and let the guns do the walking.',
  },
  gloam: {
    id: 'gloam', name: 'The Gloam', people: 'Aliens',
    survival: 'They stay wet, stay underground and eat the iron.',
    history: 'The swarm lived in the phosphor veins long before anyone had a word for it. It is blind, because there was never anything to see. When the Lamplighters\' pumps drained a vein, the Gloam came up to find out what was drinking. It has no name for the planet, and as far as anyone can tell it thinks the surface is a kind of ceiling.',
    playstyle: 'Cheap, fast and endless. Trade bodies for time, heal between fights and never attack from one side.',
  },
  keth: {
    id: 'keth', name: 'The Keth', people: 'Hunters',
    survival: 'They tell gravity what to do.',
    history: 'The Keth took a moon apart to stock this place with iron and prey, and they call it the Long Preserve. A few return each generation to hunt. They were expecting the Gloam. The humans were a surprise, and after some debate the Keth decided that a creature which welds itself into a boiler to fight is worth remembering properly.',
    playstyle: 'Few, expensive and patient. Stand still to disappear, strike first and leave before the answer arrives.',
  },
}
