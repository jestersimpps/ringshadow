import type { MapId } from '@sim/map'

export interface FieldNote {
  story: string
  advice: string
}

export const FIELDS: Record<MapId, FieldNote> = {
  longshadow: {
    story: 'Phosphor comes so close to the surface here that the forest grows on it instead of on sunlight. The Keth left a paved star chart in the clearing. Nobody has worked out which sky it shows.',
    advice: 'Both bases sit on high ground with one ramp down, so the first attack is easy to see coming. The sunken middle has room for more workers than any other field, and both sides can walk straight into it.',
  },
  glasscanyon: {
    story: 'A gorge full of ferns, walled in by rock that a very old fire melted smooth. It is the smallest place anyone has bothered to fight over.',
    advice: 'The bases are close and there are few iron fields. Build something that fights before you build a second base, and expect company early.',
  },
  trivium: {
    story: 'Three roads met here once, and a city of boilers and brass grew where they crossed. The boilers went cold. The roads still work.',
    advice: 'This is the map for three players. Every base has its own mesa and a free iron field below it. The richest ground is in the middle, where all three can see you take it.',
  },
  spillway: {
    story: 'The dam was built to hold back a river, and it still does, for nobody. The jungle has the powerhouse now.',
    advice: 'You can cross in three places: over the dam in the middle, or by a ford at either end of the river. The fords lead to the rich mines, and to the back door of whoever is busy at the dam.',
  },
  lowwater: {
    story: 'Settlers laid out a harbour, a canal and a promenade, then waited for the sea. The boats are still lying where they were unloaded.',
    advice: 'Main Street is the short way and everybody knows it. The dry canal is wide and low, and it leads past the docks to the iron in the turning basin.',
  },
}
