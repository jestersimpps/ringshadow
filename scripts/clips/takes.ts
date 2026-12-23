import { UNITS } from '@sim/factions'
import type { ActionId, GuideId } from '@guide/types'
import { both, cast, charge, march, once, stand, strike } from './direct'
import type { Take, Troop } from './types'

const SAFE = 9000
const size = (id: GuideId): number => {
  const { radius, height, air } = UNITS[id]
  return Math.max(5.6, Math.min(11.5, 3.6 + radius * 2.9 + height * 1.1 + (air ? 1.8 : 0)))
}

const TARGETS: Partial<Record<GuideId, [GuideId, number]>> = {
  sapper: ['skitter', 30], linesman: ['skitter', 32], torchbearer: ['skitter', 40], longlight: ['breaker', 110], kestrel: ['breaker', 90], lighthouse: ['breaker', 110],
  wirehound: ['grasp', 48], dustrunner: ['gullet', 54], skyhook: ['pall', 60], jammer: ['harrow', 30], bulwark: ['quillback', 60], slagbarge: ['quillback', 45],
  gnaw: ['linesman', 25], skitter: ['linesman', 30], quillback: ['shrike', 45], breaker: ['bulwark', 80], duskwing: ['torchbearer', 40], hunger: ['linesman', 48],
  blister: ['linesman', 40], grasp: ['linesman', 40], tangle: ['linesman', 60], gullet: ['bulwark', 60], matron: ['linesman', 48], pall: ['bulwark', 60],
  bearer: ['linesman', 20], glaive: ['linesman', 48], longbow: ['kestrel', 70], harrow: ['breaker', 120], shrike: ['longlight', 70], huntmaster: ['duskwing', 115],
  mote: ['blister', 20], echo: ['skyhook', 60], warden: ['skitter', 60], lodestar: ['slagbarge', 60], eclipse: ['lighthouse', 90],
}
const KILLERS: Partial<Record<GuideId, GuideId>> = {}

const COUNT: Partial<Record<GuideId, number>> = { skitter: 3, linesman: 2, hunger: 1, torchbearer: 1 }
const CROWD: Partial<Record<GuideId, number>> = { torchbearer: 5, lighthouse: 1, slagbarge: 3, duskwing: 2, hunger: 3, blister: 3, matron: 1, harrow: 1, warden: 3 }

const moveTake = (id: GuideId): Take => {
  const leg = Math.min(9, UNITS[id].speed * 2.6)
  return {
    mine: [{ id, x: -leg * 0.62, y: 0.6 }], view: size(id), follow: true, before: 0.7, seconds: 4,
    start: (t) => {
      march(t, t.mine, leg * 0.25, -0.5)
      march(t, t.mine, leg * 0.8, 1.6, true)
      march(t, t.mine, leg * 1.7, 0.4, true)
    },
  }
}

const reach = (id: GuideId): number => UNITS[id].weapon?.range ?? 0

const attackTake = (id: GuideId): Take => {
  const [foe, hp] = TARGETS[id] ?? ['linesman', 40]
  const range = Math.min(reach(id), 6)
  const near = UNITS[id].radius + UNITS[foe].radius + range
  const far = near + (range > 1.5 ? 0.2 : 1.9)
  const view = Math.max(size(id), size(foe) * 0.9, 3.2 + far * 0.62)
  return {
    mine: [{ id, n: COUNT[id] ?? 1, x: -far / 2, hp: SAFE }], foes: [{ id: foe, n: CROWD[id] ?? 1, x: far / 2, hp, gap: UNITS[foe].radius * 2 + 0.25 }],
    view, before: 0.25, seconds: 4.4,
    start: (t) => {
      strike(t, t.mine, t.foe)
      if (UNITS[foe].weapon) charge(t, t.foes, -far / 2)
    },
    each: once(0.05, (t) => { if (t.foe.dead) charge(t, t.mine, far) }),
  }
}

const fallTake = (id: GuideId, rival: GuideId): Take => {
  const range = Math.min(reach(rival), 5)
  const far = UNITS[id].radius + UNITS[rival].radius + range + (range > 1.5 ? 0.1 : 1.1)
  const hits = Math.max(1, Math.round(1.4 / (UNITS[rival].weapon?.cooldown ?? 1)))
  const hp = Math.max(4, Math.min(UNITS[id].hp, (UNITS[rival].weapon?.damage ?? 10) * (hits - 0.5) * 0.8))
  return {
    mine: [{ id, x: -far / 2 + 0.6, hp }], foes: [{ id: rival, x: far / 2 + 0.6, hp: SAFE, n: rival === 'skitter' ? 3 : 1 }],
    view: Math.max(size(id), 3 + far * 0.6), before: 0.2, seconds: 4.6,
    start: (t) => {
      strike(t, t.foes, t.hero)
      if (id === 'grasp') strike(t, t.mine, t.foe)
      else stand(t, t.mine)
    },
  }
}

const line = (id: GuideId, n: number, x: number, more: object = {}): { id: GuideId; n: number; x: number } => ({ id, n, x, ...more })
const heal = (id: GuideId, ally: GuideId, foe: GuideId): Take => ({
  mine: [{ id, x: -1.6 }, { id: ally, n: 2, x: 0.4, hurt: 0.35, gap: 1.6 }], foes: [{ id: foe, x: 14 }], view: 6.6, before: 0.3, seconds: 4.4,
  start: (t) => { stand(t, t.mine.slice(1)); march(t, [t.hero], -1.1) },
})
const dig = (id: GuideId): Take => ({
  mine: [{ id, x: -2.6, y: 0.4 }], view: 6.2, follow: true, dy: -1.3, before: 0.2, seconds: 4,
  start: ({ world, hero, x, y }) => {
    const ore = world.nodes.find((n) => Math.hypot(n.x - x, n.y - y) < 0.1)!
    world.issue(hero.owner, { kind: 'smart', units: [hero.id], targetId: ore.id, queue: false })
  },
})

const duel = (id: GuideId, foe: GuideId, hp: number, gap: number, view: number): Take => ({
  mine: [{ id, x: -gap / 2, hp: SAFE }], foes: [{ id: foe, x: gap / 2, hp }], view, before: 0.1, seconds: 4.8,
  start: (t) => { stand(t, t.foes); strike(t, t.mine, t.foe) },
})

const ATTACKS: Partial<Record<GuideId, Take>> = {
  longlight: duel('longlight', 'breaker', 70, 8.6, 9.4),
  harrow: duel('harrow', 'breaker', 70, 7.4, 8.8),
  dustrunner: { ...duel('dustrunner', 'gnaw', 42, 5, 11), before: 2.1, foes: [{ id: 'gnaw', x: 1.8, n: 3, gap: 1.3, hp: 42 }] },
  bulwark: { ...attackTake('bulwark'), follow: true, dx: 0 },
  gullet: duel('gullet', 'bulwark', 45, 5.8, 8.4),
  corpsman: heal('corpsman', 'linesman', 'gnaw'),
  dirge: heal('dirge', 'quillback', 'sapper'),
  caller: heal('caller', 'glaive', 'sapper'),
}

export const takeFor = (id: GuideId, action: ActionId, rival: GuideId, specials: Partial<Record<GuideId, Take>>): Take => {
  if (action === 'move') return moveTake(id)
  if (action === 'fall') return fallTake(id, KILLERS[id] ?? rival)
  if (action === 'attack') return ATTACKS[id] ?? attackTake(id)
  return specials[id] ?? moveTake(id)
}

export { both, cast, charge, dig, line, march, once, SAFE, size, stand, strike }
export type { Troop }
