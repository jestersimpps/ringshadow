import type { GuideId } from '@guide/types'

export type Place = 'self' | 'muzzle' | 'foe'

export interface Shot {
  color: string
  count?: number
  size?: number
  speed?: number
  arc?: number
  spread?: number
  trail?: 'smoke' | 'glow'
  from?: Place
}

export interface Spray {
  color: string
  at: Place
  count: number
  speed: number
  rise?: number
  size?: number
  life?: number
  solid?: boolean
  wide?: number
}

export interface Effect {
  shot?: Shot
  beam?: { color: string; width: number; from?: Place }
  cone?: { inner: string; outer: string }
  ring?: { color: string; at: Place }
  sprays?: Spray[]
  steady?: Spray
  light?: { color: string; shape: 'down' | 'around' }
  emerge?: { id: GuideId; scale: number }
  hide?: boolean
  dash?: boolean
  leap?: boolean
  pull?: boolean
  hold?: boolean
  ride?: boolean
}

export interface Performance {
  attack: Effect
  special: Effect
  melee?: boolean
  flying?: boolean
  target?: GuideId | 'ore'
  helps?: GuideId
  suicide?: boolean
}

const CYAN = '#7ff0ff'
const FIRE = '#ff9a3d'
const STEAM = '#e8e2d6'
const DUST = '#c9a878'
const BILE = '#c6e04a'
const JADE = '#7dffc8'
const PALE = '#e9fff6'
const GOLD = '#ffd98a'
const SPARK = '#ffe9b0'
const VOID = '#9a7bff'

const dust = (count = 14): Spray => ({ color: DUST, at: 'self', count, speed: 90, size: 9, life: 0.8, solid: true })
const sparks = (color = SPARK): Spray => ({ color, at: 'foe', count: 14, speed: 230, rise: 90, size: 3, life: 0.45 })
const splash = (color = BILE): Spray => ({ color, at: 'foe', count: 20, speed: 170, rise: 110, size: 6, life: 0.7, solid: true })
const mist = (color: string, at: Place = 'foe'): Spray => ({ color, at, count: 1, speed: 24, rise: 60, size: 3.5, life: 1.1, wide: 90 })
const fog = (color: string, at: Place): Spray => ({ color, at, count: 1, speed: 46, rise: 34, size: at === 'self' ? 15 : 24, life: 1.5, solid: true, wide: at === 'self' ? 80 : 150 })

export const PERFORMANCES: Record<GuideId, Performance> = {
  sapper: { melee: true, target: 'ore', attack: { sprays: [sparks()] }, special: { steady: { ...sparks('#bfe8ff'), at: 'muzzle', count: 4 } } },
  linesman: { attack: { shot: { color: CYAN, speed: 1500, size: 3 }, sprays: [sparks(CYAN)] }, special: { shot: { color: CYAN, speed: 1500, size: 3 } } },
  torchbearer: { target: 'skitter', melee: true, attack: { cone: { inner: '#fff0a8', outer: FIRE } }, special: { steady: fog(STEAM, 'self') } },
  corpsman: { helps: 'linesman', attack: { steady: mist(CYAN) }, special: { shot: { color: '#ff6a5a', arc: 170, speed: 520, size: 6, trail: 'smoke' }, ring: { color: '#ff7a5a', at: 'foe' }, steady: { ...mist('#ff8a5a'), count: 4 } } },
  longlight: { attack: { shot: { color: CYAN, arc: 90, speed: 900, size: 8, trail: 'glow' }, sprays: [dust(24), splash(DUST)], ring: { color: SPARK, at: 'foe' } }, special: { steady: fog(STEAM, 'self') } },
  kestrel: { flying: true, attack: { shot: { color: FIRE, count: 2, speed: 700, size: 5, trail: 'smoke', spread: 26 }, sprays: [sparks(FIRE)] }, special: { light: { color: '#fff3c4', shape: 'down' } } },
  lighthouse: { attack: { shot: { color: FIRE, count: 2, speed: 1100, size: 7, trail: 'glow', spread: 22 }, sprays: [sparks(FIRE), dust(20)], ring: { color: FIRE, at: 'foe' } }, special: { light: { color: '#fff0c0', shape: 'around' } } },
  wirehound: { melee: true, target: 'grasp', attack: { sprays: [sparks()] }, special: { ring: { color: CYAN, at: 'self' } } },
  dustrunner: { target: 'gullet', attack: { shot: { color: '#ffe28a', count: 4, speed: 1300, size: 2.5, spread: 30 }, sprays: [sparks()] }, special: { dash: true, steady: { ...dust(3), size: 16 } } },
  skyhook: { target: 'pall', attack: { shot: { color: '#d8dee6', speed: 900, size: 4 }, beam: { color: '#aab2ba', width: 2 }, sprays: [sparks()] }, special: { pull: true, beam: { color: '#aab2ba', width: 2 } } },
  jammer: { target: 'warden', attack: { ring: { color: CYAN, at: 'self' }, sprays: [sparks(CYAN)] }, special: { shot: { color: CYAN, count: 2, speed: 460, size: 7, trail: 'glow', spread: 50 }, sprays: [sparks(CYAN)] } },
  bulwark: { melee: true, target: 'quillback', attack: { sprays: [dust(26), sparks()] }, special: { sprays: [dust(18)] } },
  slagbarge: { flying: true, target: 'skitter', attack: { shot: { color: '#ffb347', count: 2, speed: 520, size: 11, arc: 10, spread: 60, trail: 'glow', from: 'self' }, sprays: [splash('#ff8a2a')], ring: { color: FIRE, at: 'foe' } }, special: { steady: { color: '#ff9a35', at: 'self', count: 6, speed: 60, rise: -170, size: 7, life: 0.8 } } },
  gnaw: { melee: true, target: 'ore', attack: { sprays: [sparks()] }, special: { steady: { ...splash(), at: 'muzzle', count: 2, speed: 70 } } },
  skitter: { melee: true, target: 'linesman', attack: { sprays: [splash('#d8d2c0')], leap: true }, special: { steady: mist(BILE, 'self') } },
  quillback: { target: 'shrike', attack: { shot: { color: '#3a2e33', count: 6, speed: 1000, size: 4, spread: 90, from: 'self' }, sprays: [sparks('#ded3c4')] }, special: { steady: { ...splash(), at: 'self', count: 1, speed: 50 } } },
  dirge: { helps: 'skitter', attack: { ring: { color: BILE, at: 'self' }, steady: mist(BILE) }, special: { steady: fog('#8f8a5a', 'foe') } },
  breaker: { melee: true, target: 'bulwark', attack: { sprays: [dust(30), sparks()], ring: { color: DUST, at: 'foe' } }, special: { dash: true, steady: { ...dust(3), size: 16 } } },
  duskwing: { flying: true, target: 'torchbearer', attack: { shot: { color: BILE, count: 5, speed: 620, size: 6, arc: 20, spread: 30 }, sprays: [splash()] }, special: { steady: { color: '#cfc59a', at: 'self', count: 1, speed: 40, rise: -40, size: 3, life: 1.6 } } },
  hunger: { melee: true, target: 'linesman', attack: { sprays: [dust(34), splash('#d8d2c0')] }, special: { emerge: { id: 'skitter', scale: 0.8 } } },
  blister: { melee: true, suicide: true, target: 'linesman', attack: { sprays: [{ ...splash(), count: 60, speed: 300, size: 9 }], ring: { color: BILE, at: 'self' } }, special: { steady: mist(BILE, 'self') } },
  grasp: { melee: true, target: 'linesman', attack: { sprays: [splash('#a3222c')], hold: true, ride: true }, special: { steady: { ...dust(1), speed: 40 } } },
  tangle: { melee: true, target: 'dustrunner', attack: { sprays: [splash('#b98a9a')], hold: true }, special: { sprays: [splash()] } },
  gullet: { target: 'kestrel', attack: { shot: { color: BILE, arc: 150, speed: 560, size: 13, trail: 'glow' }, sprays: [{ ...splash(), count: 30 }] }, special: { shot: { color: BILE, arc: 300, speed: 620, size: 11, trail: 'glow' } } },
  matron: { target: 'linesman', attack: { emerge: { id: 'skitter', scale: 0.55 }, sprays: [{ ...splash(), at: 'self', count: 14 }] }, special: { steady: mist(BILE, 'self') } },
  pall: { flying: true, target: 'bulwark', attack: { sprays: [sparks(BILE), splash()], pull: true }, special: { steady: { ...splash(), at: 'self', count: 1, speed: 40, rise: -60 } } },
  bearer: { target: 'ore', attack: { shot: { color: '#a9b8cc', speed: 700, size: 8 }, sprays: [sparks()] }, special: { steady: mist(GOLD, 'self') } },
  glaive: { melee: true, target: 'linesman', attack: { sprays: [sparks(JADE)] }, special: { dash: true, leap: true, steady: mist(JADE, 'self') } },
  longbow: { target: 'kestrel', attack: { shot: { color: PALE, speed: 1700, size: 4, trail: 'glow' }, sprays: [sparks(JADE)] }, special: { hide: true } },
  caller: { helps: 'glaive', attack: { steady: mist(JADE) }, special: { ring: { color: GOLD, at: 'foe' }, steady: { color: '#3b2a55', at: 'foe', count: 3, speed: 80, rise: 20, size: 6, life: 0.8, solid: true } } },
  harrow: { target: 'breaker', attack: { shot: { color: JADE, speed: 1500, size: 8, trail: 'glow' }, sprays: [sparks(JADE), dust(16)], ring: { color: JADE, at: 'foe' } }, special: { hide: true } },
  shrike: { flying: true, target: 'longlight', attack: { shot: { color: PALE, count: 4, speed: 1200, size: 4, spread: 60 }, sprays: [sparks(JADE)] }, special: { steady: { ...mist(JADE, 'self'), count: 1 } } },
  huntmaster: { target: 'duskwing', attack: { beam: { color: JADE, width: 9 }, sprays: [sparks(JADE)] }, special: { ring: { color: GOLD, at: 'self' }, steady: mist(GOLD, 'self') } },
  mote: { flying: true, target: 'blister', attack: { shot: { color: PALE, count: 5, speed: 1100, size: 3, spread: 30 }, sprays: [sparks(JADE)] }, special: { light: { color: JADE, shape: 'down' } } },
  echo: { melee: true, target: 'skyhook', attack: { sprays: [sparks(JADE), sparks(JADE)] }, special: { steady: mist(JADE, 'self') } },
  warden: { melee: true, target: 'dustrunner', attack: { ring: { color: JADE, at: 'self' }, sprays: [sparks(JADE)] }, special: { ring: { color: JADE, at: 'self' } } },
  lodestar: { target: 'slagbarge', attack: { pull: true, beam: { color: GOLD, width: 3 }, sprays: [sparks(GOLD)] }, special: { steady: { color: '#8d8478', at: 'self', count: 1, speed: 90, rise: 90, size: 5, life: 1.8, solid: true } } },
  threshold: { helps: 'glaive', attack: { emerge: { id: 'glaive', scale: 1 }, ring: { color: JADE, at: 'self' } }, special: { sprays: [dust(10)] } },
  eclipse: { flying: true, target: 'lighthouse', attack: { beam: { color: VOID, width: 22, from: 'self' }, sprays: [sparks(VOID)], ring: { color: VOID, at: 'foe' } }, special: { ring: { color: VOID, at: 'self' } } },
}
