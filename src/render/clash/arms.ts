import type { Arm, Fighter } from '@render/clash/types'

const arm = (launch: Arm['launch'], thing: Arm['thing'], extra: Partial<Arm> = {}): Arm => ({
  launch, thing, tone: 'plain', scale: 1, additive: 0, arc: 0, pace: 'even', turns: 0, bend: 0, count: 1, gap: 0, stagger: 0.09, gleam: 0, trail: null, ...extra,
})

export const ARMS: Partial<Record<Fighter, Arm>> = {
  linesman: arm('coil', 'rod', { scale: 0.95, additive: 0.8 }),
  torchbearer: arm('fuel', 'stream', { arc: 0.06 }),
  longlight: arm('rail', 'rod', { scale: 1.7, additive: 0.8, gleam: 0.22, arc: 0.03 }),
  kestrel: arm('rocket', 'rocket', { scale: 0.95, pace: 'burn', arc: -0.05, count: 2, gap: 0.3, gleam: 0.16, trail: 'smoke' }),
  lighthouse: arm('powder', 'nail', { tone: 'amber', scale: 2.1, additive: 0.4, gleam: 0.22, trail: 'smoke' }),
  dustrunner: arm('nailgun', 'nail', { scale: 1.3, additive: 0.5, count: 4, gap: 0.42 }),
  skyhook: arm('winch', 'spear', { scale: 1.05, pace: 'drag' }),
  jammer: arm('drones', 'arcs', { tone: 'static' }),
  slagbarge: arm('release', 'drum', { scale: 0.95, pace: 'fall', turns: 2.4, gleam: 0.2, trail: 'slag' }),
  quillback: arm('spines', 'quill', { scale: 1.05, arc: 0.13, count: 5, gap: 0.34, stagger: 0.02 }),
  duskwing: arm('spit', 'gob', { tone: 'bile', scale: 0.72, arc: 0.05, trail: 'drip' }),
  gullet: arm('mortar', 'gob', { tone: 'bile', scale: 1.35, arc: 0.3, trail: 'drip' }),
  longbow: arm('string', 'needle', { tone: 'jade', additive: 0.45, trail: 'light' }),
  harrow: arm('rings', 'lance', { tone: 'jade', scale: 1.15, additive: 0.45, trail: 'light' }),
  shrike: arm('shed', 'petal', { tone: 'jade', scale: 1, additive: 0.15, turns: 1.5, bend: 0.16, count: 3, gap: 0.26 }),
  huntmaster: arm('crown', 'ray', { tone: 'jade' }),
  mote: arm('splinter', 'shard', { tone: 'jade', scale: 0.85, additive: 0.4, turns: 2, bend: 0.22, count: 2, gap: 0.2 }),
  lodestar: arm('haul', 'stone', { tone: 'void' }),
  eclipse: arm('well', 'stone', { tone: 'void' }),
}
