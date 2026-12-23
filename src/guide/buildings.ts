import { BUILDINGS, FACTION_IDS } from '@sim/factions'
import type { BuildingId, FactionId } from '@sim/types'
import type { GuideBuilding } from '@guide/types'

const TEXTS: Record<BuildingId, Omit<GuideBuilding, 'id'>> = {
  landing: {
    purpose: 'Everything starts here. Sappers bring their ore back to it, so a second Landing Post beside a fresh iron field doubles what the Corps can earn. Lose the last one and there is nowhere left to bring the ore.',
    stages: { rise: 'The legs lock first, then the decks are bolted on around them.', work: 'The conveyor runs, the lamps are lit and Sappers come and go.', ruin: 'The tower folds into its own landing legs.' },
  },
  billet: {
    purpose: 'Every unit needs a bunk. Without enough Billets the roster is full and training stops, so build the next one before you need it.',
    stages: { rise: 'Hull plate, a stove and eight hammocks.', work: 'Smoke from the stove and washing on the line.', ruin: 'The roof goes in and takes the stove with it.' },
  },
  muster: {
    purpose: 'The first building that makes soldiers, and the one you never stop needing. It also unlocks the Motor Shed, the Workshop and the Floodlamp.',
    stages: { rise: 'A frame of ship ribs, then the doors.', work: 'Boots, whistles and a lamp that never goes out.', ruin: 'The ribs give way one after another.' },
  },
  pump: {
    purpose: 'Phosphor pays for everything clever. The pump works on its own once it stands on a bloom, which also makes it the first thing a raider goes for.',
    stages: { rise: 'The drill goes down before the walls go up.', work: 'The arm rocks and the tank fills with green light.', ruin: 'The tank splits and the glow runs out over the ground.' },
  },
  motorshed: {
    purpose: 'Trains the machines that win long games: Longlights, Kestrels and the Lighthouse. It is expensive and slow, so keep it well behind the line.',
    stages: { rise: 'Crane first, because the crane builds the rest.', work: 'Sparks behind the doors while the next machine is welded.', ruin: 'The crane falls across the roof.' },
  },
  floodlamp: {
    purpose: 'A cheap gun with a long memory for faces. It finds hidden Keth and buried Gloam, so one at every iron field stops most surprises.',
    stages: { rise: 'A mast, a gun and as many lamps as will fit.', work: 'The lamps turn with the gun and hold whatever they find.', ruin: 'The mast snaps and the lamps go out together.' },
  },
  workshop: {
    purpose: 'Research for the whole army: more damage, more armour, longer barrels. The best time to build it is when you stop losing workers.',
    stages: { rise: 'Benches, a boiler and a door that almost fits.', work: 'Something is always being tested, usually outside.', ruin: 'The boiler goes first.' },
  },
  hollow: {
    purpose: 'The mouth of the nest. Gnaws feed it iron, and every 75 seconds it lets out a free pair of Skitters, so each extra Hollow is also a small army.',
    stages: { rise: 'The ground swells, splits and grows teeth.', work: 'It breathes. The sacs along the rim fill and empty.', ruin: 'It sags, leaks and closes for good.' },
  },
  clutch: {
    purpose: 'A heap of warm eggs that makes room for eight more mouths. Cheap, soft and best kept behind something with teeth.',
    stages: { rise: 'One egg, then all of them at once.', work: 'The eggs turn over in their sleep.', ruin: 'The shells burst and the heap goes cold.' },
  },
  warren: {
    purpose: 'Births the ground swarm: Skitters, Quillbacks and Dirges. Two of them running without a pause is the classic Gloam opening.',
    stages: { rise: 'Tunnels push up from below and harden in the air.', work: 'Something moves behind every opening.', ruin: 'The tunnels fall in on each other.' },
  },
  glowroot: {
    purpose: 'Drinks a phosphor bloom and passes it down to the nest. It asks for nothing once it has taken root.',
    stages: { rise: 'Roots close round the bloom and pull it shut.', work: 'Light climbs the stem in slow gulps.', ruin: 'The stem goes dark and folds.' },
  },
  chasm: {
    purpose: 'The large ones come up through it: Breakers, Duskwings and Old Hunger. When you see one being dug, start counting your heavy guns.',
    stages: { rise: 'A crack, then a hole, then ribs to hold it open.', work: 'Warm air comes up, and sometimes a noise.', ruin: 'The ribs break and the ground closes over.' },
  },
  stalk: {
    purpose: 'A rooted spitter that guards the nest while the swarm is out. Its bile splashes, so it is best against things that arrive in groups.',
    stages: { rise: 'It grows a neck, and then a mouth.', work: 'The head follows every footstep.', ruin: 'The neck goes soft and the head hits the ground.' },
  },
  marrow: {
    purpose: 'Old shells are ground down here and better ones are planned. It holds the upgrades that let Skitters climb and Quillback quills stay in.',
    stages: { rise: 'A ring of ribs closes round a pit.', work: 'The pit grinds, day and night.', ruin: 'The ribs fall inward.' },
  },
  highcamp: {
    purpose: 'Seat of the hunt. Bearers bring their iron here, and a Keth player with two High Camps can finally afford to lose a hunter.',
    stages: { rise: 'The stones come first and stay where they are put, in the air.', work: 'The plates turn slowly round the light.', ruin: 'Everything that was floating remembers it is heavy.' },
  },
  cairn: {
    purpose: 'Stones for the fallen, shelter for the rest. Each one makes room for eight more on the roster.',
    stages: { rise: 'Stones settle on one another without touching.', work: 'The gaps between the stones glow.', ruin: 'The stones drop, one after another.' },
  },
  ring: {
    purpose: 'Trains Glaives, Longbows and Beastcallers, and unlocks everything else the Keth can build.',
    stages: { rise: 'Two arches rise and find each other.', work: 'Hunters walk in, and better hunters walk out.', ruin: 'The arches lose each other.' },
  },
  still: {
    purpose: 'Distils a phosphor bloom one patient drop at a time. The Keth need more phosphor than anyone, so guard it.',
    stages: { rise: 'A glass bell is lowered over the bloom.', work: 'Drops rise instead of falling.', ruin: 'The bell cracks and the drops scatter.' },
  },
  kennel: {
    purpose: 'Harrows below, Shrikes above and the Huntmaster in front. This is where a careful Keth game turns into a dangerous one.',
    stages: { rise: 'The rail goes round first, for good reasons.', work: 'Something large turns over behind the rail.', ruin: 'The rail breaks. Whatever was inside is gone.' },
  },
  totem: {
    purpose: 'A carved eye on a pole that burns what it sees. It reaches further than any other tower and finds whatever is hidden.',
    stages: { rise: 'The pole is planted and the eye opens.', work: 'It turns, and does not blink often.', ruin: 'The eye closes and the pole falls.' },
  },
  reliquary: {
    purpose: 'Trophies are studied here before they are hung. It holds the upgrade that lets hunters vanish twice as fast.',
    stages: { rise: 'An altar, then the frames for what will hang there.', work: 'The trophies turn so every side can be read.', ruin: 'The frames fall and the trophies with them.' },
  },
}

export const GUIDE_BUILDINGS: readonly GuideBuilding[] = (Object.keys(TEXTS) as BuildingId[]).map((id) => ({ id, ...TEXTS[id] }))

export const buildingsOf = (faction: FactionId): GuideBuilding[] => GUIDE_BUILDINGS.filter((b) => BUILDINGS[b.id].faction === faction)

export const findBuilding = (id: string): GuideBuilding | undefined => GUIDE_BUILDINGS.find((b) => b.id === id)

export const buildingNeighbours = (b: GuideBuilding): [GuideBuilding, GuideBuilding] => {
  const order = FACTION_IDS.flatMap(buildingsOf)
  const i = order.indexOf(b)
  const at = (n: number): GuideBuilding => order[(n + order.length) % order.length] as GuideBuilding
  return [at(i - 1), at(i + 1)]
}
