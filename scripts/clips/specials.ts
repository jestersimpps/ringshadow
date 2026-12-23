import type { GuideId } from '@guide/types'
import { both, cast, charge, line, march, once, SAFE, stand, strike } from './takes'
import type { Take, Troop } from './types'

const build = (id: GuideId, building: 'billet' | 'clutch' | 'cairn', at = 0): Take => ({
  mine: [{ id, x: at - 2.4 }], view: 6.4, dx: at + 0.4, before: 0.2, seconds: 4.4,
  start: ({ world, hero, x, y }) => {
    Object.assign(world.player(hero.owner), { iron: 900, phosphor: 900 })
    world.player(hero.owner).explored.fill(1)
    world.issue(hero.owner, { kind: 'place', units: [hero.id], building, x: x + at + 1, y, queue: false })
  },
  each: ({ world, x, y }) => {
    const site = world.buildings.find((b) => Math.hypot(b.x - x - at - 1, b.y - y) < 2)
    if (site && site.progress < 0.96) site.progress = Math.min(0.96, site.progress + 0.0065)
  },
})
const fireAt = (t: Troop): void => { charge(t, t.foes, -6) }

export const SPECIALS: Partial<Record<GuideId, Take>> = {
  sapper: { mine: [{ id: 'sapper', x: 2.6, y: 0.7 }, { id: 'bulwark', x: -0.6, hurt: 0.45 }], view: 6.8, before: 0.6, seconds: 4.2, start: (t) => t.world.issue(0, { kind: 'smart', units: [t.hero.id], targetId: t.mine[1]!.id, queue: false }) },
  linesman: {
    mine: [{ id: 'linesman', x: -3, hp: SAFE }], foes: [line('gnaw', 4, 1.2, { gap: 0.01, hp: 6 })], upgrades: ['throughShot'], view: 6.4, before: 0.1, seconds: 4.2,
    start: (t) => { t.hero.attackSeq = 2; t.foes.forEach((f, i) => Object.assign(f, { x: t.x + 0.6 + i * 1.3, px: t.x + 0.6 + i * 1.3, y: t.y, py: t.y })); stand(t, t.foes); strike(t, t.mine, t.foe) },
  },
  torchbearer: { mine: [{ id: 'torchbearer', x: 0, hp: 30 }], foes: [line('skitter', 5, 2.6, { gap: 0.9 })], view: 6.4, before: 0.1, seconds: 4.2, start: (t) => { stand(t, t.mine); strike(t, t.foes, t.hero) } },
  corpsman: { mine: [{ id: 'corpsman', x: -3.2 }, line('linesman', 3, -4.2, { gap: 1.5 })], foes: [line('glaive', 3, 2, { gap: 1.7, hidden: true, still: true, hp: 60 })], against: 'keth', view: 7.6, before: 0.2, seconds: 4.8, start: (t) => { stand(t, t.foes); charge(t, t.mine.slice(1), 1); cast(t, t.hero, 'flare', 2, 0) } },
  longlight: { mine: [{ id: 'longlight', x: -4.8 }], foes: [line('skitter', 5, 2.2, { gap: 0.01 })], view: 8.6, before: 0.8, seconds: 4.6, start: (t) => { t.foes.forEach((f, i) => Object.assign(f, { x: t.x + 0.2 + i * 1.35, px: t.x + 0.2 + i * 1.35, y: t.y, py: t.y })); stand(t, t.foes); cast(t, t.hero, 'skippingSlug', 6, 0) } },
  kestrel: { mine: [{ id: 'kestrel', x: -3, hp: SAFE }], foes: [{ id: 'breaker', x: 2, hp: 150 }], upgrades: ['twinRacks'], view: 8.6, before: 0.1, seconds: 4.4, start: (t) => strike(t, t.mine, t.foe) },
  lighthouse: { mine: [{ id: 'lighthouse', x: -4.4, hp: SAFE }], foes: [line('skitter', 10, 4.6, { gap: 1, hp: 50 })], view: 11, before: 0.1, seconds: 5, start: (t) => { cast(t, t.hero, 'fullBeam', 3, 0); charge(t, t.foes, -4) } },
  wirehound: { mine: [{ id: 'wirehound', x: -3.6, hp: SAFE }], foes: [line('grasp', 3, 2.2, { gap: 1.6, hidden: true, still: true })], view: 7.8, before: 0.2, seconds: 4.2, start: (t) => { stand(t, t.foes); t.hero.status.pulseAt = t.world.time + 0.9; march(t, t.mine, -2.6) } },
  dustrunner: { mine: [{ id: 'dustrunner', x: -5 }, line('linesman', 3, -6.4, { gap: 0.8 })], view: 8, before: 0.4, seconds: 4.6, start: (t) => { march(t, [t.hero], 9); march(t, t.mine.slice(1), 6) } },
  skyhook: { mine: [{ id: 'skyhook', x: -3.4 }, line('linesman', 3, -2.2, { gap: 1.5 })], foes: [{ id: 'duskwing', x: 2.4, hp: 110 }], view: 8.2, before: 0.1, seconds: 4.8, start: (t) => { strike(t, [t.hero], t.foe); strike(t, t.mine.slice(1), t.foe) } },
  jammer: { mine: [{ id: 'jammer', x: -4 }], foes: [{ id: 'harrow', x: 1.6 }, line('warden', 2, 2.6, { gap: 2.4 })], against: 'keth', view: 8, before: 0.3, seconds: 4.4, start: (t) => cast(t, t.hero, 'blackout', 2, 0) },
  bulwark: { mine: [{ id: 'bulwark', x: -1.6, hp: SAFE }, line('linesman', 3, -3.6, { gap: 1.2 })], foes: [line('quillback', 3, 3.4, { gap: 1.7 })], view: 8.6, before: 0.1, seconds: 4.8, start: (t) => { cast(t, t.hero, 'openWide'); stand(t, t.mine.slice(1)); strike(t, t.foes, t.hero) } },
  slagbarge: { mine: [{ id: 'slagbarge', x: -1, hp: SAFE }], foes: [{ id: 'quillback', x: 0.4, hp: 30 }, line('skitter', 6, 5.4, { gap: 0.9 })], view: 9, before: 0.1, seconds: 5, start: (t) => { strike(t, t.mine, t.foe); charge(t, t.foes.slice(1), -6) } },

  gnaw: build('gnaw', 'clutch'),
  skitter: { mine: [line('skitter', 6, -3.6, { gap: 1, hp: SAFE })], foes: [{ id: 'lighthouse', x: 0.8, hp: 900 }], upgrades: ['hookedClaws'], view: 9.5, before: 0.2, seconds: 5, start: (t) => strike(t, t.mine, t.foe) },
  quillback: { mine: [{ id: 'quillback', x: -3 }], foes: [{ id: 'torchbearer', x: 0.8, hp: 70 }], upgrades: ['barbedQuills'], view: 7.2, before: 0.1, seconds: 4.8, start: (t) => { strike(t, t.mine, t.foe); march(t, t.foes, 9) } },
  dirge: { mine: [{ id: 'dirge', x: -4 }], foes: [line('linesman', 4, 2.2, { gap: 1.1 })], view: 7.8, before: 0.3, seconds: 4.4, start: (t) => { cast(t, t.hero, 'shroud', 2.2, 0); stand(t, t.foes) } },
  breaker: { mine: [{ id: 'breaker', x: -5.4, hp: SAFE }], foes: [line('linesman', 5, 0.6, { gap: 1 }), { id: 'bulwark', x: 4.2 }], view: 9, before: 0.1, seconds: 4.4, start: (t) => { cast(t, t.hero, 'charge'); stand(t, t.foes); strike(t, t.mine, t.foes[5]!) } },
  duskwing: { mine: [{ id: 'duskwing', x: -2.6, hp: SAFE }, { id: 'duskwing', x: -2, y: 1.8, hp: SAFE }], foes: [{ id: 'bulwark', x: 1.8, hp: 110 }], upgrades: ['sourBile'], view: 8, before: 0.1, seconds: 4.8, start: (t) => strike(t, t.mine, t.foe) },
  hunger: { mine: [{ id: 'hunger', x: -5 }], foes: [line('linesman', 4, 3, { gap: 1 })], view: 10, dx: -0.6, before: 0.2, seconds: 5.4, start: (t) => { cast(t, t.hero, 'undertow', 3, 0); stand(t, t.foes) } },
  blister: { mine: [line('blister', 3, -4, { gap: 1.1 })], foes: [{ id: 'bulwark', x: 1.6, hp: 170 }], view: 7.6, before: 0.1, seconds: 4.2, start: (t) => strike(t, t.mine, t.foe) },
  grasp: { mine: [{ id: 'grasp', x: 0, hidden: true, still: true, hp: SAFE }], foes: [{ id: 'linesman', x: 6, hp: 48 }], view: 6.6, dx: 1.5, before: 0.4, seconds: 5, start: (t) => march(t, t.foes, 0.6, 0.4) },
  tangle: { mine: [{ id: 'tangle', x: -0.6 }], foes: [line('linesman', 2, 2.8, { gap: 1.4, hp: SAFE })], view: 6.4, before: 0.1, seconds: 4.4, start: (t) => { strike(t, t.mine, t.foe); strike(t, t.foes, t.hero) }, each: (t) => t.mine.forEach((u) => { if (u.hp < 34) u.hp = 34 }) },
  gullet: { mine: [{ id: 'gullet', x: -3.2 }], foes: [{ id: 'kestrel', x: 2.8, hp: 40 }], view: 8.4, before: 0.1, seconds: 4.4, start: (t) => strike(t, t.mine, t.foe) },
  matron: { mine: [{ id: 'matron', x: -2.6, hp: SAFE }], foes: [line('linesman', 3, 4, { gap: 1.4 })], view: 8.8, before: 0.1, seconds: 5.4, start: (t) => { cast(t, t.hero, 'nest'); charge(t, t.foes, -2) } },
  pall: { mine: [{ id: 'pall', x: -3.6 }], foes: [line('linesman', 3, 1.6, { gap: 1.4 })], view: 9, dx: -1.4, before: 0.1, seconds: 5.2, start: (t) => { cast(t, t.hero, 'carryOff', 1.6, 0); stand(t, t.foes) } },

  bearer: build('bearer', 'cairn', 9),
  glaive: { mine: [{ id: 'glaive', x: -1.4, hidden: true, still: true }], foes: [line('linesman', 1, 6, { hp: 48 })], view: 7, before: 0.4, seconds: 4.8, start: (t) => march(t, t.foes, 1.4) },
  longbow: { mine: [{ id: 'longbow', x: -3.4, hidden: true, still: true }], foes: [{ id: 'torchbearer', x: 4.4, hp: 60 }], view: 7.6, before: 0.1, seconds: 4.8, start: (t) => march(t, t.foes, -1) },
  caller: { mine: [{ id: 'caller', x: -4 }], foes: [line('skitter', 8, 4.4, { gap: 0.9 })], view: 8, before: 0.1, seconds: 4.8, start: (t) => { cast(t, t.hero, 'snare', 1.6, 0); charge(t, t.foes, -4) } },
  harrow: { mine: [{ id: 'harrow', x: -4.2 }], foes: [line('breaker', 3, 1, { gap: 0.01, hp: 40 })], upgrades: ['longRail'], view: 9, before: 0.1, seconds: 4.4, start: (t) => { t.foes.forEach((f, i) => Object.assign(f, { x: t.x + 0.6 + i * 2.3, px: t.x + 0.6 + i * 2.3, y: t.y, py: t.y })); stand(t, t.foes); strike(t, t.mine, t.foe) } },
  huntmaster: { mine: [{ id: 'huntmaster', x: -3.6 }], foes: [{ id: 'breaker', x: 2.6, hp: 180 }], view: 10.5, before: 0.1, seconds: 5, start: (t) => cast(t, t.hero, 'namePrey', 2.6, 0), each: once(1.1, (t) => strike(t, t.mine, t.foe)) },
  mote: { mine: [{ id: 'mote', x: -5 }], foes: [line('grasp', 3, 1.4, { gap: 1.7, hidden: true, still: true })], view: 7.4, before: 0.1, seconds: 4.4, start: (t) => march(t, t.mine, 1.2) },
  echo: { mine: [{ id: 'echo', x: -3.4 }], foes: [{ id: 'torchbearer', x: 1.8, hp: 190 }], view: 7, before: 0.1, seconds: 4.6, start: (t) => cast(t, t.hero, 'divide'), each: once(0.7, (t) => charge(t, t.world.units.filter((u) => u.owner === 0 && u.def.id === 'echo'), 2)) },
  warden: { mine: [{ id: 'warden', x: -2 }, line('longbow', 2, -2.8, { gap: 2.2 })], foes: [line('linesman', 5, 3.6, { gap: 1, hp: 48 })], view: 8.4, before: 0.1, seconds: 5.2, start: (t) => { cast(t, t.hero, 'dome'); strike(t, t.mine.slice(1), t.foe); fireAt(t) } },
  lodestar: { mine: [{ id: 'lodestar', x: -3, hp: SAFE }], foes: [{ id: 'torchbearer', x: 2, hp: 110 }], view: 7.2, before: 0.1, seconds: 4.8, start: (t) => { strike(t, t.mine, t.foe); march(t, t.foes, 5) } },
  threshold: { mine: [{ id: 'threshold', x: -5 }, line('glaive', 3, -6.6, { gap: 1.2 }), { id: 'mote', x: 5.4, y: -1.6 }], foes: [{ id: 'linesman', x: 22 }], view: 10.4, before: 0.3, seconds: 5.6, start: (t) => { t.world.player(0).visible.fill(1); cast(t, t.hero, 'openDoor', 4, 0) }, each: both((t, time) => { if (time < 1.2) t.world.player(0).visible.fill(1) }, once(1.5, (t) => march(t, t.mine.slice(1, 4), 7))) },
  eclipse: { mine: [{ id: 'eclipse', x: -2, hp: SAFE }], foes: [{ id: 'lighthouse', x: 1.8, hp: 130 }], view: 10.5, before: 0.1, seconds: 5.4, start: (t) => strike(t, t.mine, t.foe) },
}
export { both }
