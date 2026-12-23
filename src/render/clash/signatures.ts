import { beat as b } from '@render/clash/strikes'
import type { Beat, Fate, Fighter } from '@render/clash/types'

export interface Signature {
  does: string
  beats: readonly Beat[]
  end: Fate | null
}

export type PairKey = `${Fighter}>${Fighter}`

const moment = (does: string, beats: readonly Beat[], end: Fate | null = null): Signature => ({ does, beats, end })

export const SIGNATURES: Partial<Record<PairKey, Signature>> = {
  'linesman>skitter': moment('The slug catches it in mid-jump and turns the pounce into a somersault.', [b('skid', 2)], 'fling'),
  'linesman>blister': moment('One good slug, and everyone near it regrets the good slug.', [b('drench', 1, 1.2)], 'melt'),
  'torchbearer>tangle': moment('The knot loosens in the heat and burning worms run in all directions.', [b('stick', 3, 0.9, null, 'worm'), b('burn', 3, 0.6)], 'char'),
  'torchbearer>grasp': moment('The blood inside the bag boils before the skin burns.', [b('chill', 2, 0.6, 'blood')], 'char'),
  'torchbearer>matron': moment('The eggs pop like corn.', [b('blast', 1, 0.3), b('burn', 3, 0.6)], 'char'),
  'longlight>harrow': moment('Slug meets lance, and every ring on it shatters at once.', [b('zap', 2, 1), b('rip', 4)], 'shred'),
  'longlight>lighthouse': moment('The slug goes in at the front door and comes out through the boiler.', [b('chill', 3, 1.2, 'bone'), b('sparks', 2, 1.3)]),
  'kestrel>duskwing': moment('The rocket follows the tear in its wing.', [b('burn', 2, 0.6), b('rip', 2, 1, 'blood')], 'char'),
  'lighthouse>breaker': moment('The shell rings the skull plate like a gong, and it shakes its head and comes on.', [b('chill', 2, 0.8, 'sand'), b('skid', 3)]),
  'linesman>mote': moment('The first slug goes between the splinters. The second waits for them to come back together.', [b('rip', 2, 0.6, 'jade')], 'shred'),
  'wirehound>glaive': moment('It gets the plumes and not the hunter.', [b('rip', 3, 0.7, 'amber')]),
  'dustrunner>quillback': moment('Nails go one way and quills go the other.', [b('rip', 3, 0.8, 'bone')]),
  'skyhook>pall': moment('The spear goes through the sheet and the cable gathers it up like washing.', [b('wrap', 2, 0.9, 'steel', 'cable'), b('rip', 2, 1, 'blood')], 'drag'),
  'skyhook>eclipse': moment('The cable bends round the black disc and the winch smokes.', [b('sparks', 3, 0.9), b('chill', 2, 0.7, 'soot')], 'drag'),
  'skyhook>hunger': moment('It tugs once. The Old Hunger tugs back.', [b('sparks', 2, 0.9), b('hook', 1, -1.4)]),
  'jammer>harrow': moment('The rings slip out of step and the lance goes dark.', [b('zap', 3, 1.2), b('chill', 1, 0.7, 'static')]),
  'jammer>threshold': moment('The door shows somewhere else for a moment.', [b('fold', 1, 0.8)]),
  'jammer>lighthouse': moment('The great lamp blinks in a rhythm that is not its own.', [b('zap', 3, 1.3)]),
  'bulwark>skitter': moment('It lands on the door, and the door keeps going.', [b('slam', 1, 0.9), b('drench', 1, 0.5)], 'crush'),
  'bulwark>breaker': moment('Door meets skull. Neither gives, and the ground does.', [b('slam', 1, 1.6), b('skid', 5), b('sparks', 2, 1.1)]),
  'slagbarge>hunger': moment('Slag runs into the mouth on its back, and it swallows.', [b('chill', 3, 1, 'soot'), b('burn', 4, 0.9)], 'melt'),

  'skitter>lighthouse': moment('It hangs from the ladder and pulls out rivets with its ribs.', [b('rip', 3), b('sparks', 2, 0.6)]),
  'skitter>warden': moment('It slides down the wall of light, claws squealing.', [b('chill', 1, 0.6, 'jade'), b('skid', 2)]),
  'quillback>linesman': moment('A quill pins the cape to the ground, and the cape stays.', [b('stick', 1, 0.8, null, 'quill'), b('rip', 2, 0.7, 'rust')], 'pin'),
  'breaker>longlight': moment('It gets its skull under the front axle, and the long gun points at the sky.', [b('slam', 1, 1.6), b('zap', 2, 1)], 'crush'),
  'breaker>bulwark': moment('It hits the same door until the hinge goes.', [b('rip', 3, 1.2), b('sparks', 3, 1.1)]),
  'breaker>glaive': moment('The hunter steps aside twice. There is a third time.', [b('skid', 3)], 'fling'),
  'duskwing>longlight': moment('Bile runs down the coils, and they short one by one.', [b('zap', 2, 0.8), b('drip', 4)], 'melt'),
  'hunger>dustrunner': moment('It swallows the wheel, and the wheel keeps turning for a while.', [b('sparks', 3, 0.9), b('jaws', 1, 1.6, 'bone')], 'drag'),
  'hunger>huntmaster': moment('Two giants lean on each other, and the ground sinks under both.', [b('slam', 1, 2), b('skid', 5)]),
  'blister>bulwark': moment('It bursts against the doors, and the row behind stays clean.', [b('drench', 2, 1.6), b('chill', 2, 0.9, 'bile')]),
  'grasp>longbow': moment('It takes the arm that draws the string.', [b('wrap', 1, 0.6, 'blood')], 'drain'),
  'grasp>breaker': moment('It rides the hump and the giant bucks in circles.', [b('skid', 3), b('tramp', 2, 0.9)]),
  'gullet>kestrel': moment('A stomachful goes into the rotor and comes out as rain.', [b('drench', 2, 0.9), b('drip', 6)], 'melt'),
  'tangle>dustrunner': moment('It throws itself into the spokes.', [b('wrap', 2, 1, 'blood'), b('sparks', 2, 0.7), b('rip', 2, 0.7, 'blood')], 'crush'),
  'pall>linesman': moment('The curtain passes over, and the lantern is all that is left standing.', [b('rake', 3, 0.7, 'bone'), b('skid', 2)], 'drag'),

  'glaive>breaker': moment('One blade goes into the gap behind the skull plate and stays there, humming.', [b('stick', 1, 0.54, 'jade', 'petal'), b('sparks', 1, 0.65)]),
  'glaive>lighthouse': moment('It walks up the hull and opens the tower like a tin.', [b('glow', 2, 1.4), b('sparks', 2, 1.1)]),
  'longbow>duskwing': moment('The needle staples both wings together.', [b('stick', 1, 0.8, 'jade', 'needle')], 'pin'),
  'harrow>lighthouse': moment('The lance goes in under the lamp, and you can see daylight through the hole.', [b('stick', 1, 1.7, 'jade', 'hole'), b('sparks', 3, 1.2)], 'implode'),
  'harrow>linesman': moment('The lance goes through the rifle first.', [b('zap', 1, 0.6), b('rip', 3, 0.7)], 'cleave'),
  'shrike>kestrel': moment('It flies through one rotor, and the other has to do everything.', [b('sparks', 3, 0.8), b('rip', 3)], 'cleave'),
  'shrike>pall': moment('It goes through the sheet and leaves a hole in the shape of itself.', [b('rip', 3, 1, 'blood')], 'cleave'),
  'huntmaster>hunger': moment('The beam boils a line across it from mouth to tail.', [b('glow', 3, 1.5, 'amber'), b('chill', 3, 1, 'bone')], 'char'),
  'huntmaster>longlight': moment('The beam runs along the barrel, and the barrel droops.', [b('drip', 4, 1, 'amber'), b('glow', 2, 1.4, 'amber')], 'melt'),
  'echo>warden': moment('Three cuts, three shields. It has to be a different line each time.', [b('sparks', 1, 0.6)]),
  'warden>breaker': moment('It runs into the wall at full speed, and the wall rings for a long time.', [b('slam', 1, 1.3), b('chill', 2, 0.9, 'jade')]),
  'lodestar>kestrel': moment('Both rotors howl, and it comes down anyway.', [b('sparks', 2, 0.7), b('slam', 1, 1)], 'crush'),
  'lodestar>pall': moment('The sheet is pulled flat to the ground like a wet flag.', [b('skid', 3)], 'crush'),
  'eclipse>lighthouse': moment('Plates peel off and rise, one after another, into the dark.', [b('rip', 5, 1.2), b('fold', 1, 1.6)], 'implode'),
  'eclipse>tangle': moment('The knot is pulled into one long thread.', [b('stick', 3, 0.8, null, 'worm')], 'implode'),
}
