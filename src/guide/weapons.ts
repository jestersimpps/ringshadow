import type { Fighter } from '@render/clash/types'

export interface Rule {
  name: string
  text: string
}

export const FOOTING: readonly Rule[] = [
  { name: 'Walking', text: 'A planted foot stays on its spot until the next picture. The body moves over it.' },
  { name: 'Being pushed', text: 'It leans first, then takes a real step. A hard hit drags its feet and leaves a scrape.' },
  { name: 'Turning', text: 'They slow down, turn, and pick up speed again. On the spot, they step round.' },
  { name: 'Chasing', text: 'The swing is cut short and the legs run.' },
  { name: 'Starting and stopping', text: 'Walkers lean into a start and back into a stop. Vehicles rock the other way.' },
  { name: 'Touching the ground', text: 'Boots, claws, stilts, tyres and tracks leave marks and dust where they really touch. Heavy feet kick up stones.' },
]

export const POWERS: readonly Rule[] = [
  { name: 'Dome', text: 'Iron dust hangs along the lines of a field. Shots stop on it, the dust jumps where they hit, and it thins out as it fails.' },
  { name: 'Snare', text: 'Dust stands up, snaps to the ground in the pattern of a magnet, and grows thorns round the feet it holds.' },
  { name: 'Door', text: 'A dark hole held open in the air, with dust dragged round its edge.' },
  { name: 'Name the Prey', text: 'Three slivers of iron circle the target and never stop pointing at it.' },
  { name: 'Gravity', text: 'Grit and iron fall towards the pull, and the air bends.' },
  { name: 'Warnings', text: 'A thin line scored in the ground, with dust rising as the strike gets closer.' },
]

export const WEAPONS: Record<Fighter, string> = {
  sapper: 'It leans in, the drill goes into the body, and machines lose a panel and sparks.',
  linesman: 'A short metal slug with a blue wake and no smoke, because coils burn nothing. Skitters tumble, big beasts barely notice, hulls throw sparks and keep the hole. Up close it swings the rifle butt.',
  torchbearer: 'One rope of burning fuel that sags under its own weight, lands on the body, drips and keeps burning on the ground.',
  corpsman: 'No weapon. Two robot arms close wounds, and the flare does the harm. Hit it, and vials burst and cold mist runs down the coat.',
  longlight: 'Lightning runs along the coils, the truck rocks and dust jumps from under it. The hit is all speed: a spike of dirt and a cone of hot metal thrown onwards.',
  kestrel: 'Two finned rockets drop from the pods, light up, speed up and leave smoke behind.',
  lighthouse: 'An orange blast from each barrel in turn, two kinds of smoke, a spent case thrown out and a shell that starts in the barrel.',
  wirehound: 'It jumps at the legs, leaves bite marks and drags. On machines it chews a cable and the machine sparks.',
  dustrunner: 'A burst from both side guns in turn. The nails stay stuck in whatever they hit.',
  skyhook: 'A barbed spear on a cable that sags, stays in the body and is tugged by the winch until the catch comes down.',
  jammer: 'The arc jumps from hand to drone to target. Machines twitch, spark and die dark, without a fireball.',
  bulwark: 'It keeps rolling and pushes everything ahead of it. Every extra body slows it down, and the heaviest things stop it dead.',
  slagbarge: 'The barrel rolls out, falls faster and faster, bursts and leaves a pool of liquid metal with dark crust drifting on it.',
  gnaw: 'It hangs on by its teeth, leaves marks and pulls loose iron off machines.',
  skitter: 'It pounces in an arc, lands with its ribcage shut and leaves punctures.',
  quillback: 'It rolls into a ball, back to the enemy. Five quills leave in a fan and stay in the victim.',
  dirge: 'No weapon. It hums wounds shut, and the hum breaks off in a cough of fog when it is hit.',
  breaker: 'Small things fly over its back, trucks tip, and two big bodies push until the ground gives.',
  duskwing: 'A string of bile with a heavy front that stretches, breaks into drops and eats into plate.',
  hunger: 'It rears and comes down on its victim. Small ones are pulled in, machines are crushed plate by plate.',
  blister: 'It pops. Skin and bile fly in every direction, land and burn, and only a puddle is left.',
  grasp: 'A leech that bursts out of the sand, leaps on, winds itself round the body and rides it. It lets go when one of the two dies.',
  gullet: 'It coughs a stomachful out of its throat. The load is heavy, flies in a high arc at ground targets and covers what it hits.',
  tangle: 'It throws itself over the body, pulls tight, and loose worms stay behind in the wound.',
  matron: 'It drops live young that crawl there themselves.',
  pall: 'It dives, drags its barbs across the victim and climbs again.',
  bearer: 'One ore stone snaps out of its ring and into the victim.',
  glaive: 'The blade passes through the body and the cut keeps glowing. The killing blow lights up along the line of the cut.',
  longbow: 'A thin needle of glass. It goes through small bodies and stays in large ones.',
  caller: 'No weapon. The captive star does the work, and when the Beastcaller is hit the star dims and pulls dust towards it.',
  harrow: 'A heavy lance with three rings that tighten as it leaves. It punches straight in, throws dust sideways and stays in the wound.',
  shrike: 'It hangs still and throws three curved feathers that swing out, cut and fly back to its wings.',
  huntmaster: 'A thick beam with a white core from the tip of the lance. It leaves glowing lines, and what it kills is burnt black.',
  mote: 'It throws two splinters of itself, and they come back.',
  echo: 'Three cuts, one after the other, at different angles.',
  warden: 'It walks its floating wall into the victim, and the victim slides back in its own dust.',
  lodestar: 'No beam. Light and dust are drawn towards the staff, and the victim is pressed into the ground.',
  threshold: 'No weapon. The surface of the door ripples like water when it is hit.',
  eclipse: 'Stones lift off the ground, light bends round the victim, and what it kills folds into itself without an explosion.',
}
