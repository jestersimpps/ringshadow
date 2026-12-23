import type { SheetInfo } from '@render/flat/types'
import type { UnitId } from '@sim/types'

export type Tint = readonly [number, number, number]
export type Gait = 'walk' | 'roll' | 'glide' | 'slither'
export type Clip = 'run' | 'idle' | 'attack' | 'cling' | 'death' | 'special' | 'build' | 'work'

export interface Muzzle {
  ahead: number
  aside: number
  high: number
}

export interface Works {
  sheet: string
  turn: number
  muzzles: readonly Muzzle[]
  stacks: readonly Muzzle[]
  lamp: Muzzle
}

export interface Role {
  scale: number
  stride: number
  attackSpan: number
  deathSpan: number
  breath: number
  cue: 'windup' | 'shot'
  holdsAim: boolean
  tends: boolean
  rolls: boolean
  gait: Gait
  lift: number
  glow: number
  body: 'flesh' | 'machine' | 'glass'
  blood: Tint
  muzzle: Muzzle | null
  turn: number
  works: Works | null
}

export interface Actor {
  clock: number
  seed: number
  stride: number
  moving: number
  sinceStrike: number
  fighting: boolean
  riding: boolean
  unfolded: number
  flinch: number
  clubs: boolean
  pushing: boolean
}

export interface Shot {
  clip: Clip
  frame: number
}

const OIL: Tint = [0.05, 0.04, 0.04]
const RED: Tint = [0.50, 0.05, 0.04]
const ICHOR: Tint = [0.46, 0.50, 0.08]
const NACRE: Tint = [0.16, 0.44, 0.42]

const role = (r: Partial<Role> & Pick<Role, 'stride' | 'attackSpan' | 'deathSpan'>): Role => ({
  scale: 1, breath: 0.45, cue: 'windup', holdsAim: false, tends: false, rolls: false, gait: r.lift ? 'glide' : 'walk', lift: 0, glow: 0.5, body: 'flesh', blood: RED, muzzle: null, turn: 0, works: null, ...r,
})
const gloam = (r: Parameters<typeof role>[0]): Role => role({ blood: ICHOR, glow: 0.7, breath: 0.6, ...r })
const keth = (r: Parameters<typeof role>[0]): Role => role({ blood: NACRE, glow: 0.8, breath: 0.4, ...r })
const machine = (r: Parameters<typeof role>[0]): Role => role({ blood: OIL, body: 'machine', ...r })
const relic = (r: Parameters<typeof role>[0]): Role => keth({ body: 'glass', ...r })

export const ROLES: Partial<Record<UnitId, Role>> = {
  sapper: role({ stride: 1.05, attackSpan: 0.5, deathSpan: 0.8 }),
  linesman: role({ scale: 1.06, stride: 1.16, attackSpan: 0.42, deathSpan: 0.72, cue: 'shot', holdsAim: true, glow: 0.35, muzzle: { ahead: 0.92, aside: 0.075, high: 0.86 } }),
  torchbearer: role({ scale: 1.08, stride: 1.12, attackSpan: 0.95, deathSpan: 0.85, muzzle: { ahead: 0.85, aside: 0.12, high: 0.75 } }),
  corpsman: role({ scale: 1.04, stride: 1.16, attackSpan: 1.2, deathSpan: 0.8, tends: true, muzzle: { ahead: 0.55, aside: 0.15, high: 0.95 } }),
  longlight: machine({ gait: 'roll', stride: 0.458, attackSpan: 1, deathSpan: 1.1, cue: 'shot', muzzle: { ahead: 1.75, aside: 0, high: 1.15 } }),
  kestrel: machine({ stride: 2.4, attackSpan: 0.5, deathSpan: 1, breath: 1.4, lift: 1.7, cue: 'shot', muzzle: { ahead: 0.32, aside: 0.4, high: 0.5 } }),
  lighthouse: machine({
    gait: 'roll', scale: 1.04, stride: 0.1055, attackSpan: 0.72, deathSpan: 1.7, breath: 0.5, cue: 'shot', turn: 1.7,
    works: {
      sheet: 'lighthouse_top', turn: 3.4, lamp: { ahead: -0.18, aside: 0, high: 2.78 },
      muzzles: [{ ahead: 1.98, aside: -0.23, high: 1.42 }, { ahead: 1.98, aside: 0.23, high: 1.42 }],
      stacks: [{ ahead: -0.88, aside: -0.27, high: 2.5 }, { ahead: -0.88, aside: 0.05, high: 2.5 }],
    },
  }),
  wirehound: machine({ stride: 1.55, attackSpan: 0.42, deathSpan: 0.8 }),
  dustrunner: machine({ gait: 'roll', stride: 1.103, attackSpan: 0.4, deathSpan: 0.9, cue: 'shot', rolls: true, blood: RED, muzzle: { ahead: 0.55, aside: 0.3, high: 0.55 } }),
  skyhook: role({ scale: 1.04, stride: 1.02, attackSpan: 1, deathSpan: 0.8, cue: 'shot', muzzle: { ahead: 0.78, aside: 0.08, high: 1.02 } }),
  jammer: role({ scale: 1.04, stride: 1.16, attackSpan: 0.6, deathSpan: 0.8, muzzle: { ahead: 0.5, aside: 0.2, high: 1.05 } }),
  bulwark: machine({ gait: 'roll', stride: 0.42, attackSpan: 0.7, deathSpan: 1.2 }),
  slagbarge: machine({ stride: 1.4, attackSpan: 0.95, deathSpan: 1.2, breath: 0.8, lift: 1.9, muzzle: { ahead: 0, aside: 0, high: 0.3 } }),

  gnaw: gloam({ stride: 0.66, attackSpan: 0.5, deathSpan: 0.7 }),
  skitter: gloam({ scale: 0.85, stride: 1.32, attackSpan: 0.54, deathSpan: 0.62, breath: 0.8 }),
  quillback: gloam({ stride: 1.3, attackSpan: 0.9, deathSpan: 0.75, holdsAim: true, muzzle: { ahead: 0.14, aside: 0, high: 0.72 } }),
  dirge: gloam({ stride: 0.9, attackSpan: 1.4, deathSpan: 0.8, tends: true, muzzle: { ahead: 0.2, aside: 0, high: 1.2 } }),
  breaker: gloam({ stride: 1.55, attackSpan: 0.68, deathSpan: 1.1 }),
  duskwing: gloam({ stride: 2.2, attackSpan: 0.42, deathSpan: 0.9, breath: 1.2, lift: 1.6, muzzle: { ahead: 0.6, aside: 0, high: 0.65 } }),
  hunger: gloam({ stride: 1.2, attackSpan: 0.8, deathSpan: 1.4 }),
  grasp: gloam({ blood: RED, stride: 1, attackSpan: 0.45, deathSpan: 0.7 }),
  blister: gloam({ stride: 0.8, attackSpan: 0.3, deathSpan: 0.5 }),
  gullet: gloam({ stride: 0.86, attackSpan: 0.88, deathSpan: 1, muzzle: { ahead: 0.18, aside: 0, high: 1.5 } }),
  tangle: gloam({ gait: 'slither', stride: 0.7, attackSpan: 0.42, deathSpan: 0.6 }),
  matron: gloam({ stride: 1.1, attackSpan: 1.1, deathSpan: 1.1 }),
  pall: gloam({ stride: 1.6, attackSpan: 0.62, deathSpan: 1, breath: 0.6, lift: 1.5 }),

  bearer: keth({ stride: 1.3, attackSpan: 0.5, deathSpan: 0.8 }),
  glaive: keth({ stride: 1.46, attackSpan: 0.48, deathSpan: 0.85 }),
  longbow: keth({ stride: 1.46, attackSpan: 0.6, deathSpan: 0.85, muzzle: { ahead: 0.36, aside: 0.05, high: 1.1 } }),
  caller: keth({ stride: 1.3, attackSpan: 1.5, deathSpan: 0.85, tends: true, muzzle: { ahead: 0.5, aside: 0.1, high: 1.2 } }),
  harrow: relic({ stride: 1.7, attackSpan: 0.75, deathSpan: 1.1, muzzle: { ahead: 1.1, aside: 0, high: 1.25 } }),
  shrike: keth({ stride: 2.4, attackSpan: 0.45, deathSpan: 0.9, breath: 1.2, lift: 1.7, muzzle: { ahead: 0.4, aside: 0, high: 0.6 } }),
  huntmaster: keth({ stride: 1.9, attackSpan: 0.68, deathSpan: 1.4, muzzle: { ahead: 1.5, aside: 0.25, high: 2.2 } }),
  mote: relic({ stride: 1.8, attackSpan: 0.42, deathSpan: 0.7, breath: 1.2, lift: 1.5, muzzle: { ahead: 0.25, aside: 0, high: 0.6 } }),
  echo: keth({ stride: 1.55, attackSpan: 0.4, deathSpan: 0.8 }),
  warden: keth({ stride: 1.15, attackSpan: 0.6, deathSpan: 0.9 }),
  lodestar: keth({ stride: 1.1, attackSpan: 0.75, deathSpan: 0.85, muzzle: { ahead: 0.2, aside: 0.1, high: 1.88 } }),
  threshold: relic({ stride: 1.1, attackSpan: 1.6, deathSpan: 1.2, cue: 'shot' }),
  eclipse: relic({ stride: 2, attackSpan: 0.5, deathSpan: 1.2, breath: 0.5, lift: 1.9, cue: 'shot', muzzle: { ahead: 0, aside: 0, high: 0.4 } }),
}

export const isFlesh = (r: Role): boolean => r.body === 'flesh'

const COMMITTED = 0.16
const STUMBLE = 0.2
const RECOVER = 0.055
const GNAW = 1.55

const loop = (t: number): number => t - Math.floor(t)

export const perform = (info: SheetInfo, role: Role, a: Actor, out: Shot): Shot => {
  const count = (clip: Clip): number => info.clips[clip]?.frames ?? 1
  const running = a.moving > 0.4
  if (a.riding) {
    out.clip = 'cling'
    out.frame = loop(a.clock * GNAW + a.seed) * count('cling')
  } else if (a.pushing) {
    out.clip = 'attack'
    out.frame = loop(a.stride / (role.stride * role.scale) + a.seed) * count('attack')
  } else if (a.unfolded > 0 && info.clips.special?.frames) {
    out.clip = 'special'
    out.frame = a.unfolded * (count('special') - 0.01)
  } else if (role.tends && a.fighting && !running) {
    out.clip = 'attack'
    out.frame = loop(a.clock / role.attackSpan + a.seed) * count('attack')
  } else if (!(role.rolls && running) && a.sinceStrike < (running ? Math.min(COMMITTED, role.attackSpan) : role.attackSpan)) {
    out.clip = a.clubs && info.clips.special?.frames ? 'special' : 'attack'
    out.frame = (a.sinceStrike / role.attackSpan) * count(out.clip)
  } else if (a.flinch > (running ? STUMBLE : 0) && isFlesh(role)) {
    out.clip = 'death'
    // Only the two upright poses in the fall are safe on a live unit.
    // Play the braced pose, then the standing pose before resuming idle.
    out.frame = a.flinch > RECOVER ? 1 : 0
  } else if (running) {
    out.clip = 'run'
    out.frame = loop(a.stride / (role.stride * role.scale) + a.seed) * count('run')
  } else if (role.holdsAim && a.fighting) {
    out.clip = 'attack'
    out.frame = count('attack') - 1
  } else {
    out.clip = 'idle'
    out.frame = loop(a.clock * role.breath + a.seed) * count('idle')
  }
  return out
}

export const collapse = (info: SheetInfo, role: Role, age: number): number => Math.min(1, age / role.deathSpan) * ((info.clips.death?.frames ?? 1) - 0.01)

export const swivel = (from: number, to: number, most: number): number => {
  const off = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + Math.max(-most, Math.min(most, off))
}

export const mount = (at: Muzzle, heading: number, scale: number): { x: number; y: number; z: number } => ({
  x: (Math.cos(heading) * at.ahead + Math.sin(heading) * at.aside) * scale,
  y: at.high * scale,
  z: (Math.sin(heading) * at.ahead - Math.cos(heading) * at.aside) * scale,
})
