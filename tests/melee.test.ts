import * as THREE from 'three'
import { FlatStage } from '@render/flat/stage'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CENTRE, DRILLS, drillWorld, single, troops } from '@app/proving/drills'
import { MOVES } from '@render/clash/contact'
import type { Atlas, Sheet } from '@render/flat/atlas'
import { Bursts } from '@render/flat/bursts'
import type { Canvas } from '@render/flat/canvas'
import { Melee } from '@render/flat/melee'
import { Painter, WHITE, type Figure } from '@render/flat/painter'
import type { Card, CardBatch } from '@render/flat/cards'
import { COS, SIN } from '@render/flat/field'
import { Undertow } from '@render/flat/undertow'
import { UNITS } from '@sim/factions'
import type { SimEvent, Unit } from '@sim/types'
import { spill } from '@sim/powers'

const sheet = (name: string) => JSON.parse(readFileSync('public/art/sprites/' + name + '.json', 'utf8'))
const art = new Map<string, Sheet>()
for (const [name, info] of Object.entries(sheet('scenery').sheets)) art.set(name, { info: info as Sheet['info'], firstPage: 0 })
for (const id of ['hunger', 'sapper', 'linesman', 'glaive', 'breaker', 'skitter', 'echo']) art.set(id, { info: sheet(id), firstPage: 0 })
const pose = (u: Unit): Figure => ({
  sheet: art.get(u.def.id)!,
  x: u.x,
  y: 0,
  z: u.y,
  order: u.y,
  ground: 0,
  heading: u.facing,
  spin: 0,
  fade: 1,
  scale: 1,
  tint: WHITE,
  flash: 0,
  shade: 1,
  glow: 0,
  tone: 1,
  clip: 'idle',
  frame: 0,
})
function stage(world: ReturnType<typeof drillWorld>) {
  const figures: Figure[] = []
  const painter = { figure: (f: Figure) => figures.push(f) }
  const scene = { world, clock: 0, bursts: new Bursts(), painter, groundAt: () => 0, inView: () => true }
  const canvas = scene as unknown as Canvas
  return { scene, figures, melee: new Melee(canvas), bite: new Undertow(canvas, { sheets: art } as unknown as Atlas, [WHITE, WHITE]) }
}

const hit = (a: Unit, b: Unit): Extract<SimEvent, { kind: 'impact' }> => ({
  kind: 'impact',
  by: a.def.id,
  sourceId: a.id,
  targetId: b.id,
  x: b.x,
  y: b.y,
  z: 1,
  fromX: a.x,
  fromY: a.y,
  splash: 0,
  projectile: null,
})

describe('paired attacks', () => {
  it('has a real contact picture for every melee attack and the rifle stock', () => {
    for (const u of Object.values(UNITS)) {
      if (u.weapon?.projectile !== null && u.id !== 'linesman') continue
      const m = MOVES[u.id]
      expect(m, u.id).toBeDefined()
      if (u.id === 'larva') continue
      const clip = u.id === 'linesman' ? 'special' : 'attack'
      expect(m!.frame, u.id).toBeLessThan(sheet(u.id).clips[clip].frames)
    }
  })
  it.each(['gnaw', 'bearer'] as const)('gives workers explicit orders when a Sapper faces a %s', (enemy) => {
    const drill = single('sapper', enemy)
    const world = drillWorld(3, drill.sides)
    drill.setup(world)
    const blows = new Set()
    for (let i = 0; i < 32; i++) {
      world.step()
      for (const e of world.events) if (e.kind === 'impact' && !e.projectile) blows.add(e.by)
    }
    expect(blows).toEqual(new Set(['sapper', enemy]))
  })
  it('times both attacks to damage, then releases the feet when movement resumes', () => {
    const drill = single('breaker', 'glaive')
    const world = drillWorld(3, drill.sides)
    drill.setup(world)
    const { scene, melee } = stage(world)
    const units = [...troops(world, 0), ...troops(world, 1)]
    expect(units).toHaveLength(2)
    const connected = new Set()
    for (let i = 0; i < 34; i++) {
      world.step()
      scene.clock = world.time
      melee.tick()
      for (const e of world.events) {
        if (e.kind !== 'impact' || e.projectile) continue
        melee.impact(e)
        const u = units.find((v) => v.id === e.sourceId)!
        const f = pose(u)
        melee.pose(u, f, f.sheet.info, 0, false)
        expect(f.clip).toBe('attack')
        expect(f.frame).toBe(MOVES[u.def.id]!.frame)
        connected.add(u.id)
      }
    }
    expect(connected.size).toBe(2)
    for (const u of units) {
      const f = pose(u)
      f.clip = 'run'
      melee.pose(u, f, f.sheet.info, 1, false)
      expect(f.clip).toBe('run')
    }
  })
  it.each(['skitter', 'echo'] as const)('shows the %s contact even if a slow frame covers its entire hold', (id) => {
    const world = drillWorld(3)
    const { scene, melee } = stage(world)
    const a = world.spawnUnit(id, 0, 42, 86, 0)
    const b = world.spawnUnit('breaker', 1, 44, 86, Math.PI)
    a.target = b.id
    melee.impact(hit(a, b))
    scene.clock += 1 / 15
    melee.tick()
    const f = pose(a)
    f.clip = 'run'
    melee.pose(a, f, f.sheet.info, 0.3, false)
    expect(f.clip).toBe('attack')
    expect(f.frame).toBe(MOVES[id]!.frame)
    expect(melee.elapsed(a, 0.3, 0.1)).toBe(0.1)
    scene.clock += 1 / 15
    melee.tick()
    melee.pose(a, f, f.sheet.info, 0.37, false)
    expect(f.frame).toBeGreaterThan(MOVES[id]!.frame)
    f.clip = 'run'
    melee.pose(a, f, f.sheet.info, 0.37, false)
    expect(f.clip).toBe('run')
  })

  it('pulls a blade off heavy plate earlier and lets the next windup take over', () => {
    const world = drillWorld(3)
    const { scene, melee } = stage(world)
    const a = world.spawnUnit('glaive', 0, 42, 86, 0)
    const b = world.spawnUnit('glaive', 0, 42, 89, 0)
    const heavy = world.spawnUnit('breaker', 1, 44, 86, Math.PI)
    const light = world.spawnUnit('gnaw', 1, 44, 89, Math.PI)
    a.target = heavy.id
    b.target = light.id
    melee.impact(hit(a, heavy))
    melee.impact(hit(b, light))
    melee.tick()
    const contact = a.def.weapon!.windup
    expect(melee.elapsed(a, 0.2, contact)).toBe(contact)
    scene.clock += 0.12
    melee.tick()
    const struck = pose(heavy)
    melee.react(heavy, struck)
    expect(struck.spin).toBeGreaterThan(0)
    expect(struck.y).toBeLessThan(struck.ground)
    expect(struck.squash ?? 1).toBe(1)
    expect(melee.elapsed(a, 0.32, contact)).toBeGreaterThan(melee.elapsed(b, 0.32, contact))
    a.windup = contact
    expect(melee.elapsed(a, 0.01, contact)).toBe(0.01)
    b.target = heavy.id
    expect(melee.elapsed(b, 0.02, contact)).toBe(0.02)
    scene.clock = 0.2
    melee.tick()
    const braced = pose(heavy)
    melee.react(heavy, braced)
    expect(braced.spin).toBeCloseTo(0)
    expect(braced.y).toBeCloseTo(braced.ground)
    expect(braced.squash ?? 1).toBe(1)
  })

  it('keeps the shoulder and its shadow aligned across a Breaker direction change', () => {
    const world = drillWorld(3)
    const f = pose(world.spawnUnit('breaker', 0, 0, 0, 0))
    f.clip = 'run'
    f.pivotHeight = 0.975
    const cards: Card[] = []
    const batch = { add: (c: Card) => cards.push({ ...c }) } as unknown as CardBatch
    const painter = new Painter(batch, { sheets: art } as unknown as Atlas, SIN)
    for (const degrees of [-52, -53]) {
      f.heading = degrees * Math.PI / 180
      painter.figure(f)
      const step = 2 * Math.PI / f.sheet.info.ways
      const baked = Math.round(f.heading / step) * step
      // Project a point one tile forward in each baked view through the card transform.
      for (const c of cards) {
        if (c.figure) {
          expect(c.bendX).toBe(0)
          expect(c.bendZ).toBe(0)
        }
        const height = c.figure ? f.pivotHeight * COS : 0
        const x = Math.cos(baked), y = height - Math.sin(baked) * SIN
        const up = x * Math.sin(c.spin) + y * Math.cos(c.spin)
        const across = c.x + x * Math.cos(c.spin) - y * Math.sin(c.spin) + c.bendX * up
        expect(Math.abs(across - Math.cos(f.heading))).toBeLessThan(0.025)
        expect(Math.abs(up - (height - Math.sin(f.heading) * SIN))).toBeLessThan(0.025)
      }
      expect(cards).toHaveLength(2)
      cards.length = 0
    }
  })

  it('finishes a lethal lunge only against its own victim and yields to movement', () => {
    const world = drillWorld(3)
    const { scene, melee } = stage(world)
    const a = world.spawnUnit('glaive', 0, 42, 86, 0)
    const b = world.spawnUnit('gnaw', 1, 43, 86, Math.PI)
    const other = world.spawnUnit('gnaw', 1, 44, 86, Math.PI)
    b.dead = true
    melee.impact(hit(a, b), b)
    scene.clock = 1 / 30
    melee.tick()
    expect(world.combatant(b.id)).toBeNull()
    expect(melee.followThrough(a, b)).toBe(true)
    expect(melee.followThrough(a, other)).toBe(false)
    a.action = 'move'
    expect(melee.followThrough(a, b)).toBe(false)
    a.action = 'idle'
    scene.clock = 0.4
    melee.tick()
    expect(melee.followThrough(a, b)).toBe(false)
  })

  it('emits one contact spark for traded blows without changing either health value', () => {
    const world = drillWorld(3)
    const { melee, scene } = stage(world)
    const left = world.spawnUnit('breaker', 0, 42, 86, 0)
    const right = world.spawnUnit('linesman', 1, 44, 86, Math.PI)
    melee.impact(hit(left, right))
    melee.impact(hit(right, left))
    const f = pose(right)
    melee.pose(right, f, f.sheet.info, 0, true)
    expect(f.clip).toBe('special')
    expect(scene.bursts.count).toBe(1)
    expect([left.hp, right.hp]).toEqual([left.maxHp, right.maxHp])
  })
})

describe('Undertow', () => {
  it('pulls the captive from the last visible spot and keeps it visible below the Pall without making it targetable', () => {
    const world = drillWorld(3)
    const pall = world.spawnUnit('pall', 0, CENTRE.x, CENTRE.y, 0)
    const captive = world.spawnUnit('linesman', 1, CENTRE.x + 2.3, CENTRE.y, Math.PI)
    world.player(0).visible.fill(1)
    const texture = new THREE.DataTexture()
    const renderer = { shadowMap: {}, setSize() {}, setPixelRatio() {} } as unknown as THREE.WebGLRenderer
    const sheets = new Map(art)
    for (const id of ['effects', 'pall']) sheets.set(id, { info: sheet(id), firstPage: 0 })
    const flat = new FlatStage(renderer, world, {
      width: 800, height: 450, pixelRatio: 1, viewer: 0,
      atlas: { sheets, bytes: 0, pageSize: 2048, colour: texture, marks: texture },
      field: { tiles: [texture, texture, texture, texture], landmark: texture },
    })
    flat.lookAt(CENTRE.x, CENTRE.y)
    const frames: Figure[] = []
    flat.painter.figure = f => {
      if (f.sheet === sheets.get('linesman')) frames.push({ ...f })
    }
    try {
      flat.update(1 / 30, 1)
      pall.status.grip = captive.id
      Object.assign(captive.status, { grippedBy: pall.id, lifted: true })
      captive.x = captive.px = pall.x
      expect(world.canSee(0, captive)).toBe(false)
      for (let i = 0; i < 13; i++) flat.update(1 / 30, 1)
      expect(frames).toHaveLength(14)
      expect(frames[1].x).toBeCloseTo(frames[0].x)
      for (let i = 1; i < frames.length; i++) expect(Math.abs(frames[i].x - frames[i - 1].x)).toBeLessThan(0.55)
      expect(frames.at(-1)!.z).toBeGreaterThan(pall.y + 0.6)
      expect(frames.at(-1)!.shade).toBe(0)
      expect(frames.at(-1)!.order).toBeGreaterThan(1e5 + pall.y)
    } finally {
      flat.dispose()
      texture.dispose()
    }
  })

  it('keeps the shell rigid across walk frames and abrupt course changes', () => {
    const world = drillWorld(3)
    const u = world.spawnUnit('hunger', 0, CENTRE.x, CENTRE.y, 0)
    const texture = new THREE.DataTexture()
    const renderer = { shadowMap: {}, setSize() {}, setPixelRatio() {} } as unknown as THREE.WebGLRenderer
    const sheets = new Map(art)
    sheets.set('effects', { info: sheet('effects'), firstPage: 0 })
    const flat = new FlatStage(renderer, world, {
      width: 800,
      height: 450,
      pixelRatio: 1,
      atlas: { sheets, bytes: 0, pageSize: 2048, colour: texture, marks: texture },
      field: { tiles: [texture, texture, texture, texture], landmark: texture },
    })
    flat.lookAt(CENTRE.x, CENTRE.y)
    const frames: Figure[] = []
    flat.painter.figure = (f) => {
      if (f.sheet === sheets.get('hunger')) frames.push(f)
    }
    try {
      flat.update(1 / 60, 1)
      u.px = u.x
      u.x += 0.1
      u.pfacing = 0
      u.facing = Math.PI / 2
      for (let i = 1; i <= 6; i++) flat.update(1 / 120, i / 6)
      expect(frames).toHaveLength(7)
      for (let i = 1; i < frames.length; i++) {
        const f = frames[i],
          last = frames[i - 1]
        expect(Math.abs(f.heading - last.heading)).toBeLessThan(0.03)
        expect(f.x - last.x).toBeCloseTo(0.1 / 6, 5)
        expect(f).not.toHaveProperty('bendX')
        expect(f).not.toHaveProperty('bendZ')
        expect(f.squash ?? 1).toBe(1)
      }
    } finally {
      flat.dispose()
      texture.dispose()
    }
  })

  it('keeps four distinct victims between the teeth, triggers the bite once and releases the pose', () => {
    const world = drillWorld(3)
    DRILLS.find((d) => d.id === 'undertow')!.setup(world)
    const hunger = troops(world, 0)[0]!
    const { scene, bite, figures } = stage(world)
    const slots = new Set()
    for (let i = 0; i < 50 && !slots.size; i++) {
      world.step()
      for (const e of world.events) {
        if (e.kind === 'lands') bite.open(e)
        if (e.kind === 'swallowed') {
          expect(e.sourceId).toBe(hunger.id)
          slots.add(e.slot)
          bite.catch(e)
        }
      }
    }
    expect(slots.size).toBe(4)
    const render = (at: number) => {
      figures.length = 0
      scene.clock = at
      bite.tick()
      return bite.draw(hunger, pose(hunger))
    }
    render(0.08)
    expect(figures.find((f) => f.sheet === art.get('hunger'))!.cropBottom).toBeDefined()
    expect(figures.some((f) => f.sheet === art.get('sinkhole_lip'))).toBe(true)
    render(0.44)
    const near = figures.find((f) => f.sheet === art.get('fang_near'))!
    const far = figures.find((f) => f.sheet === art.get('fang_far'))!
    const victims = figures.filter((f) => f.sheet === art.get('sapper') || f.sheet === art.get('linesman'))
    expect(victims).toHaveLength(4)
    for (const v of victims) {
      expect(v.order).toBeGreaterThan(far.order)
      expect(v.order).toBeLessThan(near.order)
    }
    const before = scene.bursts.count
    render(0.68)
    expect(scene.bursts.count).toBeGreaterThan(before)
    const after = scene.bursts.count
    render(0.68)
    expect(scene.bursts.count).toBe(after)
    render(1.05)
    expect(figures.some((f) => f.sheet === art.get('lost_helm'))).toBe(true)
    expect(render(1.4)).toBe(false)
    expect(hunger.status.meal).toHaveLength(4)
    spill(world, hunger)
    const freed = world.events.filter((e) => e.kind === 'spawned' && e.freedFrom)
    expect(freed).toHaveLength(4)
    expect(troops(world, 1).every((u) => u.hp === u.maxHp / 2)).toBe(true)
  })
})
