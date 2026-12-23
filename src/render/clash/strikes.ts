import type { Beat, BeatKind, Fate, Fighter, Frame, Strike, Tone, Way } from '@render/clash/types'

const b = (kind: BeatKind, n = 1, size = 1, tone: Tone | null = null, thing: Beat['thing'] = null): Beat => ({ kind, n, size, tone, thing })
export const strike = (does: string, way: Way, end: Fate, beats: readonly Beat[], extra: Partial<Pick<Strike, 'force' | 'leap'>> = {}): Strike => ({ does, way, end, beats, force: 1, leap: 0, ...extra })
export const beat = b

export const STRIKES: Partial<Record<Fighter, Partial<Record<Frame, Strike>>>> = {
  sapper: {
    small: strike('punches the rock drill straight in and leans on it', 'back', 'shred', [b('stab', 1, 0.8, 'steel'), b('spray', 2)]),
    beast: strike('drills at one leg until it limps', 'down', 'crush', [b('stab', 1, 0.7, 'steel'), b('drip', 2)]),
    machine: strike('drills off a panel and pulls out whatever is behind it', 'toward', 'shred', [b('sparks', 1, 0.7), b('rip', 3)]),
  },
  linesman: {
    small: strike('fires from the hip, and swings the rifle butt once it gets too close', 'back', 'fling', [b('punch', 1, 0.4), b('spray')]),
    beast: strike('kneels and puts slug after slug into the soft parts', 'back', 'crush', [b('punch', 1, 0.35), b('drip', 2)], { force: 0.7 }),
    machine: strike('walks slugs along the hull until one finds a gap', 'back', 'shred', [b('sparks', 1, 0.55), b('stick', 1, 0.5, 'amber', 'hole')]),
    flyer: strike('leans back and fires straight up', 'up', 'shred', [b('punch', 1, 0.35), b('sparks', 1, 0.4)]),
  },
  torchbearer: {
    small: strike('sweeps burning fuel across it from side to side', 'aside', 'char', [b('burn', 4, 0.8), b('tramp', 1, 0.6, 'soot')], { force: 0.6 }),
    beast: strike('holds the jet on one spot until the hide catches', 'back', 'char', [b('burn', 6, 1), b('drip', 2, 0.8, 'amber')], { force: 0.5 }),
    machine: strike('heats the hull until the paint blisters and the seams glow', 'back', 'char', [b('burn', 3, 0.8), b('glow', 1, 1, 'amber')], { force: 0.3 }),
  },
  longlight: {
    small: strike('sends a bar of iron through it at rail speed and into the ground behind', 'up', 'shred', [b('punch', 1, 1.2), b('slam', 1, 1.1), b('spray', 3)], { force: 1.4 }),
    beast: strike('drives a bar of iron in one side and half out of the other', 'back', 'pin', [b('punch', 1, 1.4), b('spray', 4, 1.3), b('skid', 2)], { force: 1.3 }),
    machine: strike('punches a clean hole in the front and a ragged one out of the back', 'back', 'shred', [b('punch', 1, 1.4), b('sparks', 2, 1.2), b('stick', 1, 1.4, 'amber', 'hole')], { force: 1.3 }),
  },
  kestrel: {
    small: strike('drops one rocket from its rail; the motor lights and the blast lifts it', 'up', 'fling', [b('blast', 1, 0.55)], { force: 1.1 }),
    beast: strike('empties both pods into one flank', 'back', 'crush', [b('blast', 2, 0.5), b('spray', 2)]),
    machine: strike('walks two rockets from the engine to the cabin', 'back', 'shred', [b('blast', 2, 0.5), b('rip', 2)]),
    flyer: strike('turns nose-on and fires while circling', 'aside', 'shred', [b('blast', 1, 0.55), b('sparks', 1, 0.8)]),
  },
  lighthouse: {
    small: strike('fires both barrels low, and the ground does the rest', 'up', 'fling', [b('blast', 1, 0.9), b('slam', 1, 1)], { force: 1.2 }),
    beast: strike('puts one shell in, then the second into the same hole', 'back', 'crush', [b('blast', 2, 0.7), b('spray', 3, 1.2)]),
    machine: strike('splits the armour with the first shell and guts it with the second', 'back', 'shred', [b('punch', 1, 0.9), b('blast', 1, 0.8), b('rip', 3)]),
    flyer: strike('tilts the barrels up and bursts a shell beside it', 'aside', 'shred', [b('blast', 1, 0.7), b('sparks', 2, 0.9)]),
  },
  wirehound: {
    small: strike('knocks it over, clamps on and shakes', 'aside', 'drag', [b('jaws', 1, 0.7, 'steel'), b('tramp', 1, 0.8)], { leap: 0.35 }),
    beast: strike('worries at one leg and will not let go', 'toward', 'crush', [b('jaws', 1, 0.6, 'steel'), b('drip', 2)]),
    machine: strike('chews through a cable, and the machine stutters', 'toward', 'zap', [b('jaws', 1, 0.6, 'steel'), b('zap', 2, 0.6), b('rip', 1)]),
  },
  dustrunner: {
    small: strike('rides past with both nail guns going and leaves it full of holes', 'aside', 'shred', [b('stick', 2, 0.7, null, 'nail'), b('spray', 2, 0.7)], { force: 0.8 }),
    beast: strike('circles and stitches a line of nails along its side', 'aside', 'crush', [b('stick', 3, 0.8, null, 'nail'), b('drip', 2)], { force: 0.5 }),
    machine: strike('strafes past the back end, where the plate is thin', 'aside', 'shred', [b('sparks', 2, 0.45), b('stick', 1, 0.7, null, 'nail')], { force: 0.6 }),
  },
  skyhook: {
    small: strike('fires a short barbed spear that carries it off its feet', 'back', 'pin', [b('stick', 1, 0.8, null, 'spear'), b('spray', 2), b('skid')], { force: 1.2 }),
    beast: strike('sets a spear in the hide and leans on the cable', 'toward', 'crush', [b('stick', 1, 0.9, null, 'spear'), b('hook', 1, 1)]),
    machine: strike('hooks a wheel arch and lets the winch do the arguing', 'toward', 'drag', [b('stick', 1, 0.9, null, 'spear'), b('sparks', 1, 0.7), b('hook', 1, 1)]),
    flyer: strike('spears it and winches it down out of the sky', 'down', 'drag', [b('stick', 1, 1, null, 'spear'), b('hook', 1, 1.2)], { force: 1.4 }),
  },
  jammer: {
    small: strike('bounces a spark from drone to drone and into its chest', 'back', 'zap', [b('zap', 3, 0.7)], { force: 0.6 }),
    beast: strike('sets every muscle on one side twitching', 'aside', 'zap', [b('zap', 4, 0.9)], { force: 0.4 }),
    machine: strike('lands two drones on it and turns its guns off', 'down', 'zap', [b('zap', 5, 0.9), b('stick', 1, 0.8, 'static', 'crackle')], { force: 0.3 }),
    flyer: strike('makes its engine forget what it was doing', 'down', 'zap', [b('zap', 4, 0.8), b('chill', 1, 0.7, 'static')], { force: 0.9 }),
  },
  bulwark: {
    small: strike('keeps rolling and shovels it along in front of the doors', 'back', 'crush', [b('skid', 3), b('tramp', 1, 1)], { force: 0.15 }),
    beast: strike('leans on it, door against hide, and gains ground slowly', 'back', 'crush', [b('skid', 4), b('sparks', 1, 0.6)], { force: 0.1 }),
    machine: strike('grinds a door along its hull until something gives', 'back', 'crush', [b('sparks', 2, 0.9), b('skid', 4), b('rip', 1)], { force: 0.1 }),
  },
  slagbarge: {
    small: strike('rolls a barrel of molten slag onto it', 'down', 'melt', [b('blast', 1, 0.6), b('drench', 1, 1, 'amber'), b('burn', 3, 0.7)]),
    beast: strike('bursts a barrel on its back, and the slag runs down both sides', 'down', 'melt', [b('blast', 1, 0.7), b('drip', 5, 1, 'amber'), b('burn', 4, 0.8)]),
    machine: strike('fills the open top with slag', 'down', 'melt', [b('blast', 1, 0.6), b('glow', 2, 1.1, 'amber'), b('drip', 4, 0.9, 'amber')]),
  },

  gnaw: {
    small: strike('clamps onto an ankle and starts eating the boot', 'down', 'drain', [b('jaws', 1, 0.6, 'bone'), b('drip', 1)]),
    beast: strike('hangs from a leg by its teeth', 'down', 'crush', [b('jaws', 1, 0.6, 'bone'), b('stick', 1, 0.8, 'bone', 'seam')]),
    machine: strike('chews the loose iron off and swallows it', 'toward', 'shred', [b('jaws', 1, 0.6, 'bone'), b('rip', 3), b('sparks', 1, 0.4)]),
  },
  skitter: {
    small: strike('pounces and snaps its whole ribcage shut on it', 'back', 'shred', [b('jaws', 1, 0.8, 'bone'), b('spray', 2)], { leap: 0.7 }),
    beast: strike('jumps on, bites from above and rides the bucking', 'down', 'crush', [b('jaws', 1, 0.7, 'bone'), b('drip', 2)], { leap: 0.95 }),
    machine: strike('scrambles up the side and tears a panel loose', 'toward', 'shred', [b('rake', 3, 0.6, 'bone'), b('rip', 2), b('sparks', 1, 0.5)], { leap: 0.8 }),
  },
  quillback: {
    small: strike('throws a fan of quills that nails it to the ground', 'back', 'pin', [b('stick', 3, 0.9, null, 'quill'), b('spray')]),
    beast: strike('plants the whole fan in one flank, where every step hurts', 'aside', 'pin', [b('stick', 4, 1, null, 'quill'), b('drip', 2)], { force: 0.7 }),
    machine: strike('rattles most of the fan off the plate and gets one into a joint', 'back', 'shred', [b('sparks', 1, 0.5), b('stick', 1, 0.9, null, 'quill')], { force: 0.6 }),
    flyer: strike('rolls up and throws a tight fan straight at the sky', 'up', 'pin', [b('stick', 3, 0.9, null, 'quill'), b('spray')]),
  },
  breaker: {
    small: strike('swings its skull low and throws it over its own back', 'up', 'fling', [b('slam', 1, 1.2), b('spray', 2)], { force: 1.4 }),
    beast: strike('locks on and headbutts until one of them kneels', 'back', 'crush', [b('slam', 1, 1.5), b('skid', 4), b('rip', 1, 1, 'bone')], { force: 1.2 }),
    machine: strike('gets under it and tips it onto two wheels', 'up', 'crush', [b('slam', 1, 1.3), b('sparks', 2, 1), b('rip', 3)], { force: 1.4 }),
  },
  duskwing: {
    small: strike('spits along the row, and the bile eats the straps first', 'aside', 'melt', [b('drench', 1, 0.7), b('drip', 2)], { force: 0.6 }),
    beast: strike('drips on the same spot until it is a hole', 'down', 'melt', [b('drench', 1, 0.7), b('glow', 1, 0.8, 'bile')], { force: 0.4 }),
    machine: strike('finds the seams, and the plates start to slide', 'down', 'melt', [b('drench', 1, 0.8), b('drip', 4), b('chill', 1, 0.6, 'bile')], { force: 0.4 }),
    flyer: strike('whips its tail round and spits sideways', 'aside', 'melt', [b('drench', 1, 0.8), b('drip', 2)], { force: 0.8 }),
  },
  hunger: {
    small: strike('scoops it up and lets the mouth on its back do the rest', 'toward', 'drag', [b('jaws', 1, 1.5, 'bone'), b('slam', 1, 1), b('spray', 3)], { force: 1.2 }),
    beast: strike('rears up and falls on it, mouth first', 'down', 'crush', [b('slam', 1, 1.8), b('jaws', 1, 1.6, 'bone'), b('spray', 4, 1.3)], { leap: 0.3 }),
    machine: strike('wraps round it and squeezes until the rivets go', 'toward', 'crush', [b('jaws', 1, 1.6, 'bone'), b('rip', 5), b('sparks', 3, 1.1), b('chill', 1, 0.8, 'soot')]),
  },
  blister: {
    small: strike('runs in, hugs it and bursts', 'up', 'melt', [b('blast', 1, 0.4), b('drench', 2, 1.4), b('drip', 4)], { force: 1.2 }),
    beast: strike('bursts against its belly, where the hide is thin', 'up', 'melt', [b('drench', 2, 1.5), b('drip', 5)]),
    machine: strike('rolls underneath and bursts; the plates go soft', 'up', 'melt', [b('drench', 2, 1.4), b('chill', 2, 0.8, 'bile'), b('drip', 4)]),
  },
  grasp: {
    small: strike('springs out of the sand, winds itself round its back and drinks', 'down', 'drain', [b('jaws', 1, 0.5, 'bone'), b('drip', 2, 1, 'blood')], { leap: 0.4 }),
    beast: strike('rides between its shoulders where it cannot reach', 'down', 'drain', [b('jaws', 1, 0.5, 'bone'), b('drip', 3, 1, 'blood')], { leap: 0.6 }),
    machine: strike('winds its arms into the moving parts and drags like an anchor', 'down', 'crush', [b('jaws', 1, 0.5, 'bone'), b('sparks', 1, 0.8), b('rip', 1)], { leap: 0.5 }),
  },
  gullet: {
    flyer: strike('points its throat straight up and hits it with a stomachful', 'up', 'melt', [b('drench', 2, 1.3), b('drip', 5)], { force: 1.3 }),
    small: strike('lobs a stomachful that lands on its head', 'down', 'melt', [b('drench', 2, 1.3), b('drip', 3)]),
    beast: strike('lobs a stomachful over its whole back', 'down', 'melt', [b('drench', 2, 1.5), b('drip', 5)]),
    machine: strike('lobs a stomachful into every vent', 'down', 'melt', [b('drench', 2, 1.4), b('chill', 2, 0.8, 'bile')]),
  },
  tangle: {
    small: strike('throws itself over it like a wet net and pulls tight', 'toward', 'drain', [b('wrap', 2, 0.8, 'blood'), b('stick', 2, 0.8, null, 'worm')]),
    beast: strike('knots round two legs at once and lets it trip', 'down', 'drain', [b('wrap', 2, 1, 'blood'), b('stick', 3, 0.9, null, 'worm')]),
    machine: strike('pours itself into the vents, and things stop turning', 'down', 'zap', [b('stick', 3, 0.9, null, 'worm'), b('zap', 1, 0.5), b('chill', 1, 0.6, 'soot')], { force: 0.4 }),
  },
  matron: {
    small: strike('drops live young that go for its feet', 'down', 'drain', [b('stick', 2, 0.6, null, 'worm'), b('drip', 1)]),
    beast: strike('sends its young up the legs', 'aside', 'drain', [b('stick', 3, 0.7, null, 'worm'), b('drip', 2)]),
    machine: strike('sends its young in through every gap', 'aside', 'shred', [b('stick', 2, 0.7, null, 'worm'), b('rip', 1)]),
  },
  pall: {
    small: strike('sinks and drags its barbed curtain across it', 'aside', 'shred', [b('rake', 5, 0.8, 'bone'), b('spray', 2)], { leap: -0.9 }),
    beast: strike('settles over its back, hooks in and lifts off with some of it', 'up', 'shred', [b('rake', 5, 1.1, 'bone'), b('rip', 2, 1, 'blood'), b('drip', 3)], { leap: -0.6 }),
    machine: strike('rakes the hull from end to end with a noise like slates', 'aside', 'shred', [b('rake', 4, 1, 'bone'), b('sparks', 3, 0.7)], { leap: -0.6 }),
  },

  bearer: {
    small: strike('snaps one ore stone out of its ring and into its knee', 'aside', 'fling', [b('stick', 1, 0.8, 'rust', 'stone'), b('sparks', 1, 0.4)]),
    beast: strike('snaps one ore stone at its nose, and it notices', 'back', 'crush', [b('sparks', 1, 0.4), b('tramp', 1, 0.6)], { force: 0.6 }),
    machine: strike('cracks a window with one ore stone', 'back', 'shred', [b('sparks', 1, 0.6), b('rip', 1)], { force: 0.6 }),
  },
  glaive: {
    small: strike('fans its blades and takes it apart in one turn', 'aside', 'cleave', [b('cut', 2, 0.9), b('spray', 2)]),
    beast: strike('locks the blades into one long edge and drives it down', 'down', 'cleave', [b('stab', 1, 0.53), b('glow', 1, 0.39), b('sparks', 1, 0.78), b('drip', 1)]),
    machine: strike('opens a seam and leaves the edges glowing', 'aside', 'cleave', [b('cut', 1, 0.9), b('sparks', 1, 0.9), b('glow', 1, 1.1)]),
  },
  longbow: {
    small: strike('sends one needle of light clean through', 'back', 'pin', [b('pierce', 1, 1), b('spray')], { force: 0.8 }),
    beast: strike('leaves a needle standing in it, still glowing', 'back', 'pin', [b('stick', 1, 0.8, 'jade', 'needle'), b('drip', 2)], { force: 0.6 }),
    machine: strike('threads a needle through the gap the driver looks out of', 'back', 'pin', [b('pierce', 1, 1.1), b('sparks', 1, 0.6)], { force: 0.6 }),
    flyer: strike('shoots straight up, and the needle bends after it', 'aside', 'pin', [b('stick', 1, 0.8, 'jade', 'needle'), b('spray')]),
  },
  harrow: {
    small: strike('fires down the row, and the lance does not stop for it', 'back', 'cleave', [b('pierce', 1, 1.8), b('spray', 3), b('slam', 1, 0.6)], { force: 1.3 }),
    beast: strike('tightens its rings first, and the lance goes in heavier', 'back', 'pin', [b('punch', 1, 1.2, 'jade'), b('stick', 1, 1, 'jade', 'lance'), b('skid', 3)], { force: 1.3 }),
    machine: strike('caves the hull in round a hole that keeps glowing', 'back', 'implode', [b('punch', 1, 1.2, 'jade'), b('stick', 1, 1.5, 'jade', 'hole'), b('rip', 3)], { force: 1.3 }),
  },
  shrike: {
    small: strike('throws along the row and leaves a feather in each one', 'aside', 'cleave', [b('cut', 1, 0.8), b('stick', 1, 0.6, 'jade', 'petal')]),
    beast: strike('throws every edge it has at the same shoulder', 'back', 'cleave', [b('cut', 3, 0.7), b('stick', 2, 0.7, 'jade', 'petal')]),
    machine: strike('aims for the engine and takes the lid off', 'up', 'cleave', [b('cut', 1, 0.9), b('sparks', 2, 0.8), b('rip', 2)]),
    flyer: strike('sends its longest edge straight through', 'aside', 'cleave', [b('pierce', 1, 1.2), b('cut', 1, 1)]),
  },
  huntmaster: {
    small: strike('lets the crown split the beam and points at it with one finger of light', 'back', 'char', [b('pierce', 1, 1), b('burn', 2, 0.6), b('chill', 1, 0.5, 'jade')]),
    beast: strike('holds one thick beam on it until it stops coming', 'back', 'char', [b('glow', 2, 1.2), b('chill', 2, 0.8, 'jade'), b('skid', 2)]),
    machine: strike('draws a white line across the hull, and the hull comes apart along it', 'aside', 'melt', [b('glow', 3, 1.4, 'amber'), b('sparks', 2, 1), b('drip', 3, 0.8, 'amber')]),
    flyer: strike('follows it across the sky without hurrying', 'down', 'char', [b('glow', 1, 1), b('burn', 2, 0.7), b('chill', 1, 0.7, 'soot')]),
  },
  mote: {
    small: strike('flicks two splinters through it and calls them back', 'aside', 'pin', [b('stick', 2, 0.6, 'jade', 'shard'), b('spray', 1, 0.6)], { force: 0.6 }),
    beast: strike('leaves splinters in it that glint, so everyone knows where to aim', 'aside', 'pin', [b('stick', 3, 0.7, 'jade', 'shard')], { force: 0.3 }),
    machine: strike('pings off the plate and tries again', 'aside', 'shred', [b('sparks', 1, 0.45)], { force: 0.3 }),
    flyer: strike('chases it and pecks', 'aside', 'pin', [b('stick', 1, 0.7, 'jade', 'shard'), b('sparks', 1, 0.4)], { force: 0.6 }),
  },
  echo: {
    small: strike('cuts once, and its copies cut the same line again', 'aside', 'cleave', [b('cut', 3, 0.75), b('spray', 1)]),
    beast: strike('opens the same wound three times', 'aside', 'cleave', [b('cut', 3, 0.85), b('glow', 1, 1)]),
    machine: strike('goes for the joints, one after the other', 'aside', 'cleave', [b('cut', 2, 0.7), b('sparks', 2, 0.6), b('glow', 1, 0.8)]),
  },
  warden: {
    small: strike('walks its wall of light into it and keeps walking', 'back', 'fling', [b('chill', 1, 0.7, 'jade'), b('skid', 3)], { force: 1.3 }),
    beast: strike('plants its feet and lets it run into the wall', 'back', 'crush', [b('slam', 1, 0.8), b('skid', 3), b('chill', 1, 0.9, 'jade')]),
    machine: strike('leans the wall on one corner and turns it round', 'aside', 'crush', [b('sparks', 2, 0.8), b('skid', 3)]),
  },
  lodestar: {
    small: strike('makes it weigh as much as a truck', 'down', 'crush', [b('fold', 1, 0.8), b('slam', 1, 0.7)]),
    beast: strike('drags its head down as if on a rope', 'down', 'crush', [b('fold', 1, 1), b('slam', 1, 1)]),
    machine: strike('sinks its wheels into the ground up to the axles', 'down', 'crush', [b('fold', 1, 1), b('slam', 1, 1), b('rip', 1)]),
    flyer: strike('takes the sky away from under it', 'down', 'crush', [b('fold', 1, 1), b('chill', 1, 0.6, 'void')], { force: 1.6 }),
  },
  eclipse: {
    small: strike('stands it in a column of dark, and it comes off the ground', 'up', 'implode', [b('fold', 2, 0.9), b('stick', 1, 0.6, 'void', 'stone')], { force: 1.2 }),
    beast: strike('keeps the column on it and makes it heavier every second', 'down', 'implode', [b('fold', 2, 1.3), b('slam', 1, 0.9)]),
    machine: strike('folds the hull inward one panel at a time', 'down', 'implode', [b('fold', 2, 1.3), b('rip', 2), b('sparks', 1, 0.8)]),
    flyer: strike('pulls it in, and the wings bend first', 'toward', 'implode', [b('fold', 2, 1.1), b('rip', 1)], { force: 1.2 }),
  },
}
