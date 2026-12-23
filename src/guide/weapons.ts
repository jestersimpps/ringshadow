import type { Fighter } from '@render/clash/types'

export interface WeaponReview {
  wrong: string
  now: string
}

export interface NamedReview extends WeaponReview {
  name: string
}

export const FOOTING_REVIEWS: readonly NamedReview[] = [
  { name: 'Walking', wrong: 'The body glided on between two walking pictures, so every foot skated a little.', now: 'A planted foot stays on its spot until the next picture. The body moves over it.' },
  { name: 'Being pushed', wrong: 'Crowding, knocks and sidesteps moved a unit without a step.', now: 'It leans first, then takes a real step. A hard hit drags its feet and leaves a scrape.' },
  { name: 'Turning', wrong: 'Units slid sideways while they turned.', now: 'They slow down, turn, and pick up speed again. On the spot, they step round.' },
  { name: 'Chasing', wrong: 'Units kept swinging while they ran, with their legs standing still.', now: 'The swing is cut short and the legs run.' },
  { name: 'Starting and stopping', wrong: 'Everything went from still to full speed with no effort.', now: 'Walkers lean into a start and back into a stop. Vehicles rock the other way.' },
  { name: 'Touching the ground', wrong: 'A puff of dust near the middle of the body.', now: 'Boots, claws, stilts, tyres and tracks leave marks and dust where they really touch. Heavy feet kick up stones.' },
]

export const MAGIC_REVIEWS: readonly NamedReview[] = [
  { name: 'Dome', wrong: 'A thick neon outline, and shots flew through it to the target.', now: 'Iron dust hangs along the lines of a field. Shots stop on it, the dust jumps where they hit, and it thins out as it fails.' },
  { name: 'Snare', wrong: 'A glowing spider web.', now: 'Dust stands up, snaps to the ground in the pattern of a magnet, and grows thorns round the feet it holds.' },
  { name: 'Door', wrong: 'A glowing green oval.', now: 'A dark hole held open in the air, with dust dragged round its edge.' },
  { name: 'Name the Prey', wrong: 'A floating symbol, like a button.', now: 'Three slivers of iron circle the target and never stop pointing at it.' },
  { name: 'Gravity', wrong: 'Purple stars and streaks.', now: 'Grit and iron fall towards the pull, and the air bends.' },
  { name: 'Warnings', wrong: 'Thick dashed circles.', now: 'A thin line scored in the ground, with dust rising as the strike gets closer.' },
]

export const WEAPON_REVIEWS: Record<Fighter, WeaponReview> = {
  sapper: { wrong: 'The drill touched nothing. The victim flinched on its own.', now: 'It leans in, the drill goes into the body, and machines lose a panel and sparks.' },
  linesman: { wrong: 'Every slug caused the same flinch, whatever it hit. It fired point blank at things already biting it.', now: 'A short metal slug with a blue wake and no smoke, because coils burn nothing. Skitters tumble, big beasts barely notice, hulls throw sparks and keep the hole. Up close it swings the rifle butt.' },
  torchbearer: { wrong: 'The fire began as a white ball and passed over the target’s head.', now: 'One rope of burning fuel that sags under its own weight, lands on the body, drips and keeps burning on the ground.' },
  corpsman: { wrong: 'No weapon. The healing sparks flew in a straight line from an empty hand.', now: 'Unchanged for now. Its own body reacts: vials burst and cold mist runs down the coat.' },
  longlight: { wrong: 'It fires a solid iron bar, but the hit ended in a petrol fireball.', now: 'Lightning runs along the coils, the truck rocks and dust jumps from under it. The hit is all speed: a spike of dirt and a cone of hot metal thrown onwards.' },
  kestrel: { wrong: 'A tiny white dart left the rotor tip with no smoke.', now: 'Two finned rockets drop from the pods, light up, speed up and leave smoke behind.' },
  lighthouse: { wrong: 'A powder gun with a blue electric flash. The shell appeared underneath the barrels.', now: 'An orange blast from each barrel in turn, two kinds of smoke, a spent case thrown out and a shell that starts in the barrel.' },
  wirehound: { wrong: 'It bit the air in front of its victim.', now: 'It jumps at the legs, leaves bite marks and drags. On machines it chews a cable and the machine sparks.' },
  dustrunner: { wrong: 'One nail you could hardly see, from above the wheel.', now: 'A burst from both side guns in turn. The nails stay stuck in whatever they hit.' },
  skyhook: { wrong: 'The cable was a ruler-straight line and the harpoon vanished on impact.', now: 'A barbed spear on a cable that sags, stays in the body and is tugged by the winch until the catch comes down.' },
  jammer: { wrong: 'One thin bolt, straight from the hand.', now: 'The arc jumps from hand to drone to target. Machines twitch, spark and die dark, without a fireball.' },
  bulwark: { wrong: 'It touched its victim and the victim fell over.', now: 'It keeps rolling and pushes everything ahead of it. Every extra body slows it down, and the heaviest things stop it dead.' },
  slagbarge: { wrong: 'The barrel ended in an ordinary fireball and the slag looked like a glowing spider web.', now: 'The barrel rolls out, falls faster and faster, bursts and leaves a pool of liquid metal with dark crust drifting on it.' },
  gnaw: { wrong: 'It nibbled at nothing.', now: 'It hangs on by its teeth, leaves marks and pulls loose iron off machines.' },
  skitter: { wrong: 'It stood next to its victim and wagged.', now: 'It pounces in an arc, lands with its ribcage shut and leaves punctures.' },
  quillback: { wrong: 'Three pale sticks appeared in front of its nose.', now: 'It rolls into a ball, back to the enemy. Five quills leave in a fan and stay in the victim.' },
  dirge: { wrong: 'No weapon. Nothing to see when it was hit.', now: 'Its hum breaks off in a cough of fog when it is hit.' },
  breaker: { wrong: 'A hit that weighs as much as a truck, and the victim rocked a little.', now: 'Small things fly over its back, trucks tip, and two big bodies push until the ground gives.' },
  duskwing: { wrong: 'A round green ball with a dotted line behind it.', now: 'A string of bile with a heavy front that stretches, breaks into drops and eats into plate.' },
  hunger: { wrong: 'The victim jumped back before anything touched it.', now: 'It rears and comes down on its victim. Small ones are pulled in, machines are crushed plate by plate.' },
  blister: { wrong: 'It burst with a green ring like a button being pressed, and the body floated off whole.', now: 'It pops. Skin and bile fly in every direction, land and burn, and only a puddle is left.' },
  grasp: { wrong: 'A starfish that lay on the sand and closed its arms at nothing.', now: 'A leech that bursts out of the sand, leaps on, winds itself round the body and rides it. It lets go when one of the two dies.' },
  gullet: { wrong: 'The same green ball as the Duskwing, starting next to its mouth.', now: 'It coughs a stomachful out of its throat. The load is heavy, flies in a high arc at ground targets and covers what it hits.' },
  tangle: { wrong: 'It stood next to its victim and the victim lost health.', now: 'It throws itself over the body, pulls tight, and loose worms stay behind in the wound.' },
  matron: { wrong: 'The victim was hurt from far away by nothing you could see.', now: 'It drops live young that crawl there themselves.' },
  pall: { wrong: 'Claw marks appeared in empty air between the two.', now: 'It dives, drags its barbs across the victim and climbs again.' },
  bearer: { wrong: 'An open hand and a flinch.', now: 'One ore stone snaps out of its ring and into the victim.' },
  glaive: { wrong: 'A green arc beside the victim.', now: 'The blade passes through the body and the cut keeps glowing. The killing blow lights up along the line of the cut.' },
  longbow: { wrong: 'The same arrow as the Harrow, with an orange glow that does not belong to the Keth.', now: 'A thin needle of glass. It goes through small bodies and stays in large ones.' },
  caller: { wrong: 'No weapon. The healing sparks were the same as everyone else’s.', now: 'Unchanged for now. When it is hit, its captive star dims and pulls dust towards it.' },
  harrow: { wrong: 'A bigger copy of the Longbow’s arrow.', now: 'A heavy lance with three rings that tighten as it leaves. It punches straight in, throws dust sideways and stays in the wound.' },
  shrike: { wrong: 'Three identical teal rings.', now: 'It hangs still and throws three curved feathers that swing out, cut and fly back to its wings.' },
  huntmaster: { wrong: 'A thin laser that began beside the lance.', now: 'A thick beam with a white core from the tip of the lance. It leaves glowing lines, and what it kills is burnt black.' },
  mote: { wrong: 'The same ring as the Shrike.', now: 'It throws two splinters of itself, and they come back.' },
  echo: { wrong: 'One arc for three swords.', now: 'Three cuts, one after the other, at different angles.' },
  warden: { wrong: 'A small push with no contact.', now: 'It walks its floating wall into the victim, and the victim slides back in its own dust.' },
  lodestar: { wrong: 'A purple laser and a ring drawn around the victim. Gravity does neither.', now: 'No beam at all. Light and dust are drawn towards the staff, and the victim is pressed into the ground.' },
  threshold: { wrong: 'No weapon. It reacted like a solid wall.', now: 'Its surface ripples like water when it is hit.' },
  eclipse: { wrong: 'The same purple laser as the Lodestar, only bigger.', now: 'Stones lift off the ground, light bends round the victim, and what it kills folds into itself without an explosion.' },
}
