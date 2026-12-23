import type { Answer, Fighter, Frame, Gift, GiftStyle, Sway, Tone } from '@render/clash/types'

const gift = (thing: Gift['thing'], style: GiftStyle, tone: Tone = 'plain', n = 2, size = 1): Gift => ({ thing, style, tone, n, size })

const body = (frame: Frame, sway: Sway, says: string, last: string, ...gives: Gift[]): Answer => ({ frame, sway, says, last, gives })

export const BODIES: Record<Fighter, Answer> = {
  sapper: body('small', 'stagger', 'Bolts and spare parts rattle out of its pouches.', 'The drill keeps spinning on its own for a moment.', gift('scrap', 'spill', 'rust', 2, 0.7), gift('spark', 'flicker', 'plain', 1, 0.6)),
  linesman: body('small', 'stagger', 'Strips tear off the cape and the lantern flickers.', 'The lantern goes out last.', gift('rag', 'flutter', 'soot', 2, 1), gift('gleam', 'flicker', 'static', 1, 0.3)),
  torchbearer: body('small', 'rock', 'The fuel drum springs a leak and spits a jet of fire.', 'If the killer is close, the drum goes up with it.', gift('stream', 'jet', 'plain', 1, 0.7), gift('flame', 'spill', 'plain', 2, 0.5)),
  corpsman: body('small', 'stagger', 'Glass vials burst and cold blue mist runs down the coat.', 'The robot arms fold themselves over the chest.', gift('fog', 'puff', 'static', 1, 0.22), gift('shard', 'spill', 'static', 2, 0.6)),
  longlight: body('machine', 'rock', 'It rocks on its springs and the coils leak lightning.', 'The coils discharge into the ground, one after the other.', gift('crackle', 'flicker', 'static', 1, 0.9), gift('scrap', 'shed', 'rust', 1, 1)),
  kestrel: body('flyer', 'dip', 'One rotor stutters, the craft drops a little and trails oil smoke.', 'It comes down on its nose with one rotor still turning.', gift('smoke', 'puff', 'soot', 2, 0.6), gift('scrap', 'shed', 'steel', 1, 0.7)),
  lighthouse: body('machine', 'stand', 'It does not move at all. Plates drop off and the great lamp blinks.', 'The tower leans, thinks about it, and falls.', gift('scrap', 'shed', 'rust', 2, 1.4), gift('gleam', 'flicker', 'amber', 1, 0.8)),
  wirehound: body('machine', 'slide', 'It skids sideways on its claws and a spring flies off.', 'The legs go on running after the rest has stopped.', gift('scrap', 'spill', 'steel', 2, 0.6), gift('crackle', 'flicker', 'static', 1, 0.45)),
  dustrunner: body('machine', 'rock', 'The wheel wobbles hard and the rider throws a shoulder against it.', 'The wheel rolls on a little, then lies down in a circle.', gift('dust', 'puff', 'sand', 2, 0.8), gift('scrap', 'shed', 'rust', 1, 0.8)),
  skyhook: body('small', 'stagger', 'A loop of steel cable jumps off its drum and lashes about.', 'The drums unwind to the end.', gift('cable', 'flutter', 'plain', 2, 0.5), gift('spark', 'flicker', 'plain', 1, 0.7)),
  jammer: body('small', 'stagger', 'The aerial spits sparks and a drone tumbles out of the air.', 'Every drone drops at the same instant.', gift('crackle', 'flicker', 'static', 1, 0.7), gift('scrap', 'spill', 'steel', 1, 0.8)),
  bulwark: body('machine', 'stand', 'The door wall rings like a bell and sheds a sheet of rust.', 'The doors fall flat, still in one row.', gift('dust', 'puff', 'rust', 3, 0.8)),
  slagbarge: body('flyer', 'dip', 'It sags, and molten slag slops over the side.', 'The whole load comes down first.', gift('glob', 'spill', 'amber', 3, 0.6), gift('smoke', 'puff', 'soot', 1, 0.8)),

  gnaw: body('small', 'tumble', 'It rolls over and coughs up half-eaten iron.', 'The jaws keep chewing.', gift('scrap', 'spill', 'rust', 3, 0.5)),
  skitter: body('small', 'tumble', 'It is knocked head over tail and lands facing the wrong way.', 'The ribcage snaps shut on nothing.', gift('glob', 'spurt', 'bile', 2, 0.35)),
  quillback: body('small', 'stagger', 'Loose quills shake out of its back.', 'Every quill it had left stands straight up.', gift('quill', 'spill', 'plain', 3, 0.7)),
  dirge: body('small', 'ripple', 'The hum breaks off in a wet cough of green fog.', 'The last note goes on without it.', gift('fog', 'puff', 'bile', 1, 0.24), gift('glob', 'spurt', 'bile', 1, 0.3)),
  breaker: body('beast', 'stand', 'A splinter of skull plate flies off. It snorts dust and leans in.', 'It kneels before it falls.', gift('scrap', 'shed', 'bone', 2, 0.9), gift('dust', 'puff', 'sand', 2, 0.9)),
  duskwing: body('flyer', 'dip', 'A strip of wing tears loose and it side-slips.', 'It spins down like a leaf.', gift('rag', 'flutter', 'blood', 2, 0.9), gift('glob', 'spurt', 'bile', 1, 0.35)),
  hunger: body('beast', 'ripple', 'The whole body ripples like a kicked sack, and the back-mouth spits.', 'The mouth on its back opens one more time.', gift('glob', 'spurt', 'bile', 3, 0.55), gift('scrap', 'shed', 'bone', 1, 0.7)),
  blister: body('small', 'ripple', 'It wobbles, swells and leaks at the seams.', 'What was inside is now outside.', gift('glob', 'spurt', 'bile', 3, 0.4), gift('stain', 'spill', 'bile', 1, 0.4)),
  grasp: body('small', 'ripple', 'The bag squirts out blood that was somebody else’s.', 'The arms let go one at a time.', gift('glob', 'spurt', 'blood', 3, 0.4)),
  gullet: body('beast', 'ripple', 'It gags, and the shot it was saving dribbles down its neck.', 'The throat goes slack like an empty sock.', gift('gob', 'spurt', 'bile', 1, 0.6), gift('glob', 'spurt', 'bile', 2, 0.4)),
  tangle: body('small', 'ripple', 'Cut worms drop off and go on crawling.', 'The knot comes undone.', gift('worm', 'spill', 'plain', 3, 0.9)),
  matron: body('beast', 'rock', 'It lurches on its stilts and eggs roll out.', 'The eggs hatch anyway.', gift('glob', 'spill', 'bone', 3, 0.5), gift('worm', 'spill', 'plain', 1, 0.7)),
  pall: body('flyer', 'ripple', 'A wave runs through the sheet and pale mist blows out of the tear.', 'It folds over once and settles like a cloth.', gift('fog', 'puff', 'bone', 1, 0.24), gift('rag', 'flutter', 'blood', 2, 1)),

  bearer: body('small', 'stagger', 'Two ore stones fall out of the ring around it.', 'The ring of stones drops in a neat circle.', gift('stone', 'spill', 'rust', 2, 1)),
  glaive: body('small', 'slide', 'It gives ground without lifting its feet and loses a few plumes.', 'The blades stay up a second longer than the hand.', gift('petal', 'flutter', 'amber', 2, 0.5)),
  longbow: body('small', 'slide', 'The three light rings slip and the drawn needle fizzles out.', 'The needle on the string goes off into the sky.', gift('ripple', 'flicker', 'jade', 1, 0.5), gift('mote', 'spill', 'jade', 3, 1)),
  caller: body('small', 'stagger', 'The captive star dims to violet and pulls dust towards it.', 'The star gets out.', gift('lens', 'flicker', 'void', 1, 0.3), gift('mote', 'spill', 'void', 2, 1)),
  harrow: body('machine', 'chime', 'Every ring on its lance hums out of tune, and a chip of shell spins away.', 'The rings slide off the lance and roll.', gift('ripple', 'flicker', 'jade', 1, 0.7), gift('shard', 'shed', 'jade', 2, 1)),
  shrike: body('flyer', 'dip', 'It rolls half over and loses a blade from one wing.', 'It breaks up into all its separate edges.', gift('petal', 'flutter', 'bone', 2, 0.8)),
  huntmaster: body('beast', 'stand', 'The crown swings like a dropped plate, and the rider does not look down.', 'The throne kneels, then the hunter.', gift('ripple', 'flicker', 'amber', 1, 0.7), gift('shard', 'shed', 'jade', 2, 0.8)),
  mote: body('flyer', 'chime', 'It flies apart into splinters and snaps back together.', 'This time the splinters keep going.', gift('shard', 'spurt', 'jade', 4, 0.7)),
  echo: body('small', 'slide', 'For a blink there are three of it, and the blow lands on only one.', 'The copies bow and go out.', gift('slash', 'flicker', 'jade', 1, 0.5), gift('mote', 'spurt', 'jade', 2, 1)),
  warden: body('small', 'stand', 'A row of shield plates lights up where it was hit.', 'The plates hang in the air, then rain down.', gift('ripple', 'flicker', 'jade', 1, 0.8), gift('shard', 'shed', 'jade', 1, 0.7)),
  lodestar: body('small', 'stagger', 'The stones that follow it drop, then lift again.', 'The stones stop following.', gift('stone', 'spill', 'void', 3, 0.8)),
  threshold: body('machine', 'chime', 'The surface of the door ripples like water.', 'The door closes, and there is nothing behind it.', gift('lens', 'flicker', 'jade', 1, 0.4), gift('shard', 'shed', 'jade', 2, 0.9)),
  eclipse: body('flyer', 'chime', 'The black disc wobbles and the light around it bends the wrong way.', 'It falls into itself.', gift('lens', 'flicker', 'void', 1, 0.7), gift('stone', 'spill', 'void', 2, 0.8)),
}
