import { gallop } from './gallop'
import { workContact, workPose } from '@render/flat/work'
import { corner, difference, rollAround, settleCorner, stepAround, steer, steering, turnRate, type Corner, type Steering } from '@render/flat/turn'
import { Melee } from '@render/flat/melee'
import { receive, releaseShot, yieldToHit, type Load } from '@render/flat/reaction'
import { Undertow } from '@render/flat/undertow'
import type { FieldArt } from '@render/flat/field'
import * as THREE from 'three'
import { collapse, isFlesh, mount, perform, ROLES, swivel, type Actor, type Muzzle, type Role, type Shot, type Tint, type Works } from '@render/flat/acting'
import type { Atlas } from '@render/flat/atlas'
import { Blood } from '@render/flat/blood'
import { Bursts } from '@render/flat/bursts'
import { DUST, HAZE, SOOT, STATIC, TAU, type Canvas } from '@render/flat/canvas'
import { CardBatch } from '@render/flat/cards'
import { Clashes } from '@render/flat/clashes'
import { Fates, isFolded, lookOf } from '@render/flat/fates'
import { BODIES } from '@render/clash/bodies'
import { armOf, isFighter } from '@render/clash/meet'
import type { Fate, Sway } from '@render/clash/types'
import { brokenBody, carryThrough, deathTime, settle, torsoOffset } from '@render/flat/settle'
import { layDown, type Corpse } from '@render/flat/fallen'
import { Ground, GroundTiles } from '@render/flat/ground'
import { Lanterns } from '@render/flat/lanterns'
import { lamplight } from '@render/flat/lamplight'
import { atRest, contactDrive, hitPause, knock, lungeOf, pounceOf, settleBody, struggle, swoopOf, weigh, type Body, type Push, type Reach } from '@render/flat/motion'
import { Magnetism } from '@render/flat/magnetism'
import { Marks } from '@render/flat/marks'
import { carry, overrun, paces, plant, standing, type Feet, type Planted } from '@render/flat/gait'
import { fallsOf, Tread, type Ground as Footing, type Tracks } from '@render/flat/tread'
import { LAYER, Painter, WHITE, type Figure, type Spot } from '@render/flat/painter'
import { Shots } from '@render/flat/shots'
import { brace, churn, isPushing, slip, strain } from '@render/flat/shoving'
import { muzzleOf } from '@render/flat/turrets'
import { LEVEL } from '@render/environment'
import { playerColor } from '@render/palette'
import { Scenery, type SiteGhost } from '@render/flat/scenery'
import { PITCH, SIN, COS } from '@render/flat/field'
import { LATCHED } from '@sim/climb'
import { gap, weaponFor } from '@sim/combat'
import { UNITS, isUnitId } from '@sim/factions'
import { isLampLit, lampAngle, LAMP } from '@sim/lamp'
import type { BuildingId, Combatant, EntityId, PlayerId, SimEvent, Unit, UnitId } from '@sim/types'
import type { World } from '@sim/world'

const HALF_VIEW = Math.tan((18 * Math.PI) / 180)
const REACH = 90
const CORPSE_SPAN = 18
const MAX_CORPSES = 260
const BURN_TICK = 3.5
const RIDER_LIFT = [0.55, 0.30, 0.42, 0.85, 1.05, 0.95]
const UNFOLD_SECONDS = 0.8
const LANDED_LIFT = 0.12
const VEIL = { hidden: 0.3, dust: 0.55, faint: 0.6 }
const NEST_SINK = 0.3
const FLASH_RECOVERY = 1.8
const HIT_FELT = 1.2
const LEAP_HEIGHT = 1.1
const MAN_HIGH = 1.4
const RIDES_AT = 0.55
const LEAP_SECONDS = 0.3
const STILL: Reach = { drive: 0, rise: 0 }
const MOST_DIP = 0.45
const DIP_PER_PUSH = 0.11
const VELOCITY_RESPONSE = 7
const TICKS = 20
const FIREBALL: ReadonlySet<Fate | null> = new Set([null, 'fling', 'shred', 'char'])

interface Back {
  x: number
  y: number
  z: number
  lean: number
}

interface Visual {
  corner: Corner
  turn: Steering
  turret?: Steering
  load?: Load
  fired?: number
  carried?: { by: EntityId; since: number; x: number; y: number; z: number; heading: number }
  hatched?: number
  opponent?: Combatant | null
  height: number
  stride: number
  moving: number
  seq: number
  struckAt: number
  windingUp: boolean
  springing: boolean
  clubs: boolean
  flash: number
  flashedAt: number
  mending: number
  hp: number
  touched: number
  feet: Feet
  tracks: Tracks
  speedX: number
  speedZ: number
  backing: boolean
  base: number
  aim: number
  body: Body
  mass: number
  puffAt: number
  lift: number
  open: number
  seen: number
  heading: number
  x: number
  z: number
}

export interface SpriteArt {
  atlas: Atlas
  field: FieldArt
}

export interface FlatOptions extends SpriteArt {
  viewer?: PlayerId | null
  width: number
  height: number
  pixelRatio: number
}

export class FlatStage implements Canvas {
  readonly scene = new THREE.Scene()
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, REACH * 2)
  readonly focus = new THREE.Vector3()
  readonly ground: Ground
  distance = 23
  private readonly cards: CardBatch
  private readonly tiles: GroundTiles
  private readonly visuals = new Map<EntityId, Visual>()
  private readonly tints: Tint[]
  private readonly ray = new THREE.Raycaster()
  readonly painter: Painter
  readonly bursts = new Bursts()
  private readonly blood = new Blood(this)
  private readonly tread = new Tread(this, this.blood)
  private readonly planted: Planted = { lift: 0, dragged: 0, stepped: false }
  private readonly footing: Footing = { x: 0, y: 0, z: 0, heading: 0 }
  private readonly latchedHosts = new Set<EntityId>()
  private readonly melee = new Melee(this)
  private readonly undertow: Undertow
  private readonly shots: Shots
  private readonly clashes: Clashes
  private readonly fates = new Fates(this)
  private readonly magnetism = new Magnetism(this)
  private readonly marks: Marks
  private corpses: (Corpse & { still?: Figure })[] = []
  private width = 1
  private height = 1
  clock = 0
  readonly viewer: PlayerId | null
  site: SiteGhost | null = null
  selected: ReadonlySet<EntityId> = new Set()
  hovered: EntityId = 0
  readonly lamps: Lanterns
  private readonly scenery: Scenery
  private readonly shot: Shot = { clip: 'idle', frame: 0 }
  private readonly actor: Actor = { clock: 0, seed: 0, stride: 0, moving: 0, sinceStrike: 9, fighting: false, riding: false, unfolded: 0, flinch: 0, clubs: false, pushing: false }
  private readonly pose: Omit<Figure, 'sheet'> = { clip: 'idle', frame: 0, heading: 0, scale: 1, x: 0, y: 0, z: 0, order: 0, tint: WHITE, flash: 0, glow: 0, fade: 1, tone: 1, spin: 0, shade: 1, ground: 0, additive: 0 }

  constructor(readonly renderer: THREE.WebGLRenderer, readonly world: World, private readonly options: FlatOptions) {
    renderer.toneMapping = THREE.NoToneMapping
    renderer.shadowMap.enabled = false
    this.ground = new Ground(world.map)
    this.viewer = options.viewer ?? null
    this.lamps = new Lanterns(world.map.size)
    this.tiles = new GroundTiles(world.map, options.field, this.lamps.texture)
    this.cards = new CardBatch(options.atlas, PITCH, this.lamps)
    this.painter = new Painter(this.cards, options.atlas, SIN)
    const push = (id: EntityId, by: Push, pause: boolean): void => this.shoved(id, by, pause)
    this.clashes = new Clashes(this, push, (x, y, z, size) => this.shots.explode(x, y, z, size))
    this.shots = new Shots(this, this.clashes, this.magnetism, push)
    this.marks = new Marks(this, this.shots, this.magnetism)
    this.scene.background = new THREE.Color(0x020308)
    this.scene.add(this.tiles.group, this.cards.mesh)
    this.scene.matrixWorldAutoUpdate = true
    this.tints = world.players.map((p) => new THREE.Color(playerColor(p.id)).convertLinearToSRGB().toArray() as unknown as Tint)
    this.undertow = new Undertow(this, options.atlas, this.tints)
    this.scenery = new Scenery(this, options.atlas, this.tints)
    this.resize(options.width, options.height, options.pixelRatio)
    const home = world.player(this.viewer ?? 0)
    this.lookAt(home.startX, home.startY)
  }

  get graphicsBytes(): number {
    return this.options.atlas.bytes + this.tiles.bytes + 4 * this.lamps.texture.image.width ** 2
  }

  resize(width: number, height: number, pixelRatio: number): void {
    this.renderer.setPixelRatio(pixelRatio)
    this.renderer.setSize(width, height, false)
    this.width = width * pixelRatio
    this.height = height * pixelRatio
  }

  lookAt(x: number, y: number): void {
    const { size } = this.world.map
    this.focus.set(Math.max(2, Math.min(size - 2, x)), 1.2 * LEVEL, Math.max(2, Math.min(size - 2, y)))
    this.placeCamera()
  }

  groundPoint(ndcX: number, ndcY: number): { x: number; y: number } {
    this.ray.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera)
    const { origin, direction } = this.ray.ray
    let t = 0
    for (let i = 0; i < 260; i++) {
      const h = this.ground.heightAt(origin.x + direction.x * t, origin.z + direction.z * t)
      const above = origin.y + direction.y * t - h
      if (above <= 0.02) break
      t += Math.max(0.05, above * 0.6)
    }
    return { x: origin.x + direction.x * t, y: origin.z + direction.z * t }
  }

  consume(events: readonly SimEvent[]): void {
    for (const e of events) {
      if ('x' in e && !this.visible(e.x, e.y) && !('owner' in e && e.owner === this.viewer)) continue
      if (e.kind === 'impact' && this.magnetism.swallows(e)) continue
      if (e.kind === 'lands' && e.ability === 'undertow') this.undertow.open(e)
      if (e.kind === 'spawned' && e.freedFrom) this.undertow.rescue(e.id, e.freedFrom)
      if (e.kind === 'swallowed') {
        this.undertow.catch(e)
        this.clashes.stuck.take(e.id)
        this.visuals.delete(e.id)
        continue
      }
      if (e.kind === 'fire') {
        const source = this.world.combatant(e.sourceId)
        if (source && !this.sees(source)) continue
        const v = this.visuals.get(e.sourceId)
        if (v && e.projectile) v.fired = this.clock
        if (source?.kind === 'building') {
          const heading = Math.atan2(e.ty - e.y, e.tx - e.x)
          const ground = this.groundAt(source.x, source.y)
          const [x, y, z] = muzzleOf(source.def.id, source.x, ground, source.y, heading) ?? [e.x, ground + source.def.height * 0.8, e.y]
          if (source.def.faction === 'lamplighter') this.bursts.add({ name: 'flash', x, y, z, span: 0.1, scale: 0.9, spin: Math.atan2(e.y - e.ty, e.tx - e.x), additive: 1, ahead: 2 })
        } else this.shots.fired(e)
      } else if (e.kind === 'impact') {
        if (!e.projectile) this.melee.impact(e, this.visuals.get(e.sourceId)?.opponent)
        const unit = this.shots.landed(e)
        if (unit) this.blood.hit(e)
        if (unit && (e.projectile || unit.def.machine || unit.def.air || unit.def.id === 'hunger')) {
          const v = this.visuals.get(unit.id)
          if (v) {
            const dx = e.x - e.fromX, dz = e.y - e.fromY
            const d = Math.hypot(dx, dz) || 1
            v.load = receive(v.load, this.clock, e.projectile, dx / d, dz / d)
          }
        }
      }
      else if (e.kind === 'death' && e.isBuilding) {
        this.shots.explode(e.x, this.groundAt(e.x, e.y), e.y, e.size * 0.8)
        this.scenery.buildings.fell(e.defId as BuildingId, e.owner, e.x, e.y, e.size)
      }
      else if (e.kind === 'death') this.died(e)
      else {
        if (e.kind === 'burst') this.world.spatial.query(e.x, e.y, e.radius + 1.4, u => {
          const v = this.visuals.get(u.id)
          if (!v || u.dead || u.hp >= v.hp || u.status.lifted || (u.def.air && !u.status.grounded)) return
          const dx = u.x - e.x, dz = u.y - e.y
          const d = Math.hypot(dx, dz) || 0.001
          if (d > e.radius + u.def.radius || (!e.fire && e.owner === u.owner)) return
          v.load = receive(v.load, this.clock, e.fire ? 'barrel' : 'lob', dx / d, dz / d)
          this.shoved(u.id, { dx: dx / d, dz: dz / d, force: 2.4 }, false)
        })
        this.marks.event(e)
      }
    }
  }

  update(dt: number, alpha: number): void {
    this.clock += dt
    this.placeCamera()
    this.tiles.update(this.viewer === null ? null : this.world.player(this.viewer), dt)
    this.cards.begin()
    this.lamps.begin()
    this.undertow.tick()
    this.melee.tick()
    // Resolve every attached Grasp once, including hosts drawn before their riders.
    this.latchedHosts.clear()
    for (const rider of this.world.units) {
      if (rider.rides && rider.seat === LATCHED && !rider.dead) this.latchedHosts.add(rider.rides)
    }
    for (const u of this.world.units) {
      // The Pall draws its prisoner from the same interpolated position. A
      // lifted enemy is untargetable, so canSee alone would omit the rider.
      if (u.dead || u.status.lifted || !this.sees(u)) continue
      this.painter.highlight = this.selected.has(u.id) || this.hovered === u.id
      this.drawUnit(u, dt, alpha)
      this.painter.highlight = false
      this.scenery.unit(u)
      lamplight(this, this.options.atlas, u)
    }
    for (const b of this.world.buildings) {
      if (!b.dead && this.sees(b) && this.onScreen(b.x, 0, b.y, 6)) this.lamps.building(b, this.clock, this.world.time)
    }
    this.scenery.draw(dt)
    this.drawCorpses(dt)
    this.tread.draw()
    this.marks.draw(dt)
    this.shots.draw(dt, alpha)
    this.blood.draw(dt)
    this.bursts.draw(this.painter, dt, (x, y, z) => this.inView(x, y, z))
    this.cards.end()
    if (this.visuals.size > 900) this.prune()
  }

  render(): void {
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.scene, this.camera)
  }

  dispose(): void {
    this.cards.dispose()
    this.lamps.texture.dispose()
    this.tiles.dispose()
  }

  private get halfHeight(): number {
    return this.distance * HALF_VIEW
  }

  private placeCamera(): void {
    const { camera, focus } = this
    const [h, w] = [this.halfHeight, (this.halfHeight * this.width) / this.height]
    const pixel = (h * 2) / this.height
    const u = Math.round(focus.x / pixel) * pixel
    const v = Math.round((focus.y * COS - focus.z * SIN) / pixel) * pixel
    Object.assign(camera, { left: -w, right: w, top: h, bottom: -h })
    camera.updateProjectionMatrix()
    camera.position.set(u, SIN * REACH, -v / SIN + COS * REACH)
    camera.rotation.set(-PITCH, 0, 0)
    camera.updateMatrixWorld()
  }

  project(x: number, y: number, z: number): { x: number; y: number; behind: boolean } {
    const v = new THREE.Vector3(x, y, z).project(this.camera)
    return { x: (v.x + 1) / 2, y: (1 - v.y) / 2, behind: v.z > 1 }
  }

  elevation(e: Combatant): number {
    return e.kind === 'unit' ? this.spotOf(e)[1] : this.groundAt(e.x, e.y)
  }

  sees(e: Combatant): boolean {
    return this.viewer === null || this.world.canSee(this.viewer, e)
  }

  private visible(x: number, z: number): boolean {
    return this.viewer === null || !!this.world.player(this.viewer).visible[this.world.tile(x, z)]
  }

  ring(x: number, z: number, scale: number, tint: Tint, span: number, grow = 1): void {
    this.bursts.add({ name: 'ring', x, y: this.groundAt(x, z), z, scale, tint, span, grow, additive: 0.85 })
  }

  readonly groundAt = (x: number, z: number): number => this.ground.heightAt(x, z)

  spotOf(u: Unit): Spot {
    const v = this.visuals.get(u.id)
    return v ? [v.x, v.height + v.lift, v.z] : [u.x, this.groundAt(u.x, u.y) + (ROLES[u.def.id]?.lift ?? 0), u.y]
  }

  headingOf(u: Unit): number {
    return this.visuals.get(u.id)?.heading ?? u.facing
  }

  private shoved(id: EntityId, push: Push, pause: boolean): void {
    const v = this.visuals.get(id)
    if (!v) return
    const unit = this.world.combatant(id)
    const sway: Sway = unit?.kind === 'unit' && isFighter(unit.def.id) ? BODIES[unit.def.id].sway : 'stagger'
    const speed = knock(v.body, push, v.mass, sway)
    if (pause && speed > 3 && unit?.kind === 'unit' && unit.def.id === 'glaive' && this.inView(v.x, v.height, v.z)) {
      this.tread.scrape(unit, { x: v.feet.x, y: v.height, z: v.feet.z, heading: Math.atan2(push.dz, push.dx) }, speed * 0.045)
    }
    if (sway === 'dip' || v.lift > 1) v.lift -= Math.min(MOST_DIP, speed * DIP_PER_PUSH)
    if (pause) hitPause(v.body, Math.max(speed, HIT_FELT), this.clock)
  }

  private drawCombatant(u: Unit, v: Visual, f: Figure): void {
    if (this.undertow.draw(u, f)) {
      v.heading = f.heading
      return
    }
    this.melee.react(u, f)
    if (u.def.id === 'breaker') f.pivotHeight = 0.75 * u.def.height * f.scale
    if (u.def.id === 'hunger') {
      f.spin *= 0.1
    }
    this.painter.figure(f)
  }

  private lunge(u: Unit, v: Visual, role: Role): Reach {
    if (u.rides) return STILL
    const target = this.world.combatant(u.target) ?? (v.opponent?.dead && this.melee.followThrough(u, v.opponent) ? v.opponent : null)
    v.opponent = target
    const weapon = target && weaponFor(u, target)
    if (!target || !weapon || u.def.id === 'matron' || isPushing(u) || weapon.projectile) return STILL
    const leap = this.clashes.leapOf(u, target)
    const contact = Math.max(0.1, weapon.windup)
    const since = this.melee.elapsed(u, this.clock - v.struckAt, contact)
    const swing = { since, contact, span: role.attackSpan, gap: gap(u, target) }
    if (role.lift) return leap && !u.status.grounded ? swoopOf({ ...swing, leap, lift: v.lift, low: target.kind === 'building' || !target.def.air }) : STILL
    const drive = lungeOf({ ...swing, radius: u.def.radius })
    // Both carapaces already advance in the artwork. Keep the target's
    // torso visible even if it is also lunging in for a counterattack.
    const opposed = target.kind === 'unit' && target.target === u.id && target.def.weapon?.projectile === null
    const extra = u.def.id === 'breaker' ? 0.16 : u.def.id === 'hunger' ? 0.35 : 1
    const advance = contactDrive(drive > 0 ? drive * extra : drive, swing.gap, opposed)
    return { drive: advance, rise: pounceOf(since, contact, leap) }
  }

  inView(x: number, y: number, z: number): boolean {
    return this.visible(x, z) && this.onScreen(x, y, z)
  }

  onScreen(x: number, y: number, z: number, margin = 2): boolean {
    const h = this.halfHeight
    const v = (y - this.focus.y) * COS - (z - this.focus.z) * SIN
    return Math.abs(v) < h + margin && Math.abs(x - this.focus.x) < (h * this.width) / this.height + margin
  }

  private visual(u: Unit): Visual {
    let v = this.visuals.get(u.id)
    if (!v) {
      v = { corner: corner(), turn: steering(), turret: u.def.id === 'lighthouse' ? steering() : undefined,
        fired: undefined, carried: undefined, hatched: undefined, load: undefined, opponent: null,
        height: this.ground.heightAt(u.x, u.y), stride: 0, moving: 0, seq: u.attackSeq, struckAt: -9, windingUp: false, springing: false, clubs: false, flash: 0, flashedAt: -9, mending: 0, hp: u.hp, feet: standing(u.x, u.y, u.facing), tracks: { phase: -1, rolled: 0, beat: 0 }, speedX: 0, speedZ: 0, backing: false, touched: 0, base: u.facing, aim: u.facing, body: atRest(this.clock), mass: weigh(u.def.radius, u.def.machine), puffAt: 0, lift: ROLES[u.def.id]?.lift ?? 0, open: 0, seen: 1, heading: u.facing, x: u.x, z: u.y }
      this.visuals.set(u.id, v)
    }
    v.touched = this.clock
    return v
  }

  private drawUnit(u: Unit, dt: number, alpha: number): void {
    if (u.def.id === 'larva') return this.drawLarva(u, alpha)
    if (u.def.id === 'door') return this.marks.gate(u.x, u.y, 1, 0.95)
    const role = ROLES[u.def.id]
    const sheet = this.options.atlas.sheets.get(u.def.id)
    if (!role || !sheet) return
    const v = this.visual(u)
    if (v.carried) {
      v.carried = undefined
      v.lift = 0
      v.body.flinch = 0.14
      this.bursts.add({ name: 'dust', x: u.x, z: u.y, y: this.groundAt(u.x, u.y), span: 0.42, scale: 1.1, tint: DUST, fade: 0.68 })
    }
    const { drive, rise } = this.lunge(u, v, role)
    const back = this.leechedBack(u)
    const x = back ? back.x : u.px + (u.x - u.px) * alpha + v.body.x + Math.cos(u.facing) * drive
    const z = back ? back.z : u.py + (u.y - u.py) * alpha + v.body.z + Math.sin(u.facing) * drive
    this.advance(u, v, role, x, z, dt)
    if (!this.inView(x, v.height, z)) {
      // Do not spend the first half second on camera replaying old turns.
      v.heading = v.aim = u.facing
      v.turn.speed = v.turn.lean = v.corner.x = v.corner.z = 0
      if (v.turret) {
        v.turret.speed = v.turret.lean = 0
        if (u.x !== u.px || u.y !== u.py) v.base = Math.atan2(u.y - u.py, u.x - u.px)
      }
      return
    }
    if (u.status.stance === 'under') {
      this.undertow.dive(u, x, z, alpha, v.heading)
      return this.marks.under(u, x, z, dt)
    }
    const { actor, pose } = this
    const seed = (u.id * 0.618) % 1
    const off = u.status.offUntil > this.world.time
    actor.clock = off ? 0 : v.body.clock
    actor.flinch = u.def.id === 'hunger' ? 0 : v.body.flinch
    actor.clubs = v.clubs
    actor.seed = seed
    v.stride += slip(u) * dt
    actor.stride = v.stride
    actor.pushing = isPushing(u)
    actor.moving = v.moving
    actor.sinceStrike = this.clock - v.struckAt
    actor.fighting = u.action === 'attack'
    actor.riding = u.rides > 0
    actor.unfolded = v.open
    const pulse = 0.5 + 0.5 * Math.sin(this.clock * (4 + v.mending * 8) + seed * TAU)
    const faint = u.status.faint
    const y = v.height + v.lift + v.body.rise + rise + this.hop(u) - (u.def.id === 'matron' ? NEST_SINK * v.open : 0)
    pose.scale = role.scale * (role.works ? 1 : 0.95 + 0.1 * ((u.id * 0.377) % 1))
    pose.x = x
    pose.y = y
    pose.z = z
    pose.order = z + (role.lift && !u.status.grounded ? LAYER.air : 0)
    pose.ground = v.height
    pose.tint = this.tints[u.owner]!
    pose.flash = v.flash
    pose.glow = off ? 0 : role.glow * (0.35 + 0.65 * pulse) + v.mending * pulse + (faint ? 0.8 : 0)
    pose.fade = v.seen
    pose.tone = (0.93 + 0.14 * ((u.id * 0.713) % 1)) * (off ? 0.55 : faint ? 1.35 : 1)
    // The impact spring may throw a body, but the sprite stays rigid.
    const maxLean = role.lift ? 0.19 : role.body === 'flesh' ? 0.095 : 0.035
    pose.spin = Math.max(-maxLean, Math.min(maxLean, v.body.lean))
    pose.shade = role.lift ? 0.7 : 1
    pose.additive = faint ? 0.45 : 0
    pose.pivotHeight = 0
    pose.squash = 1
    if (role.works) {
      pose.heading = v.base
      this.response(u, v, role)
      this.drawMachine(u, v, role, role.works, dt)
    }
    else {
      pose.heading = u.pfacing + difference(u.facing, u.pfacing) * alpha
      perform(sheet.info, role, actor, pose)
      // Plant the feet and emit tracks for the picture that will actually be drawn.
      this.melee.pose(u, pose, sheet.info, actor.sinceStrike, actor.clubs)
      const working = u.def.role === 'worker' && !off && workPose(u, sheet.info,
        u.action === 'gather' ? Math.max(0, u.work - (1 - alpha) / TICKS) : this.clock + seed, pose)
      // A bite may refine the intended angle. Apply the rate limit last.
      if (u.def.id === 'hunger') {
        pose.heading = swivel(v.heading, pose.heading, dt * 3.2)
      } else if (!u.rides) {
        const rate = turnRate(role.gait, u.def.radius, actor.fighting || u.windup > 0 || pose.clip === 'attack')
        pose.heading = steer(v.turn, v.heading, pose.heading, rate, dt)
        // Upright walkers use the painted facings. Only low silhouettes
        // need a small rotation between views while travelling.
        if (role.gait === 'roll' || role.gait === 'glide') {
          pose.pivotHeight = u.def.height * pose.scale * 0.48
        }
      }
      if (pose.heading !== v.heading || v.corner.x || v.corner.z) {
        this.cornerStep(u, v, role, sheet.info.clips.run?.frames ?? 0, dt, off)
      }
      v.heading = pose.heading
      const { clip } = pose
      const frames = sheet.info.clips[clip]?.frames ?? 1
      const airborne = Boolean(back) || u.rides > 0 || rise > 0.02 || this.hop(u) > 0 || u.status.lifted
      if (clip === 'run' && !off && !airborne && !actor.pushing && u.status.leapUntil <= this.world.time)
        gallop(u.def.id, pose, v, frames, role.stride * role.scale, u.def.speed)
      this.standOn(u, v, role, pose, frames, airborne, dt)
      if (v.corner.x || v.corner.z) {
        pose.x += v.corner.x
        pose.z += v.corner.z
        pose.order += v.corner.z
        v.x += v.corner.x
        v.z += v.corner.z
      }
      if (role.lift && v.turn.lean && !off && !u.rides && !u.status.grounded) {
        const bank = v.turn.lean
        pose.spin -= Math.cos(v.heading) * bank * 0.095
        pose.y -= bank * bank * 0.075
      }
      this.response(u, v, role)
      if (u.def.id === 'skitter' && rise > 0) pose.order += 0.12
      if (!role.lift && (role.gait !== 'roll' || u.def.id === 'bulwark')) this.melee.recover(u, pose)
      if (back) {
        const bite = Math.max(0, 1 - actor.sinceStrike / 0.31)
        Object.assign(pose, { y: back.y + bite * 0.09, order: z + 0.03, shade: 0, spin: back.lean,
          glow: pose.glow + 0.65 * bite })
      }
      else if (u.rides) Object.assign(pose, { y: v.height + (RIDER_LIFT[u.seat] ?? 0.5), order: z + 0.03, shade: 0 })
      if (working) workContact(this, u, pose, sheet.info, dt)
      this.drawCombatant(u, v, { sheet, ...pose })
      if ((clip === 'run' || actor.pushing) && role.gait !== 'glide') this.leaveTracks(u, v, role, pose.frame / frames, dt)
      else v.tracks.phase = -1
    }
    if (u.def.id === 'pall' && u.status.grip) this.prisoner(u, pose)
    if (u.def.faction === 'lamplighter' && !off && !u.rides && !u.status.lifted) {
      // Living soldiers borrow an early death frame for flinching.
      const mountPose = pose.clip === 'death' ? { ...pose, clip: 'idle' as const, frame: 0 } : pose
      const mountSheet = role.works ? this.options.atlas.sheets.get(role.works.sheet) : sheet
      if (mountSheet) this.lamps.carry(this.cards, u.def.id, mountPose, mountSheet.info, this.clock, seed)
    }
    this.clashes.stuck.wear(u.id, [v.x, pose.y, v.z], v.heading, pose.order)
    this.marks.wear(u, role, [v.x, pose.y, v.z], dt)
    churn(u, this.bursts, x, v.height, z, dt)
    if (u.burnUntil > this.world.time) this.drawFlames(u, x, pose.y, z)
  }

  private cornerStep(u: Unit, v: Visual, role: Role, frames: number, dt: number, off: boolean): void {
    const { pose, actor } = this
    const p = v.corner
    const sweep = Math.abs(pose.heading - v.heading)
    const wheel = u.def.id === 'longlight' || u.def.id === 'dustrunner'
    const aiming = pose.clip === 'attack' && u.def.id === 'linesman' && actor.sinceStrike > role.attackSpan && !u.windup
    if (!frames || off || u.rides || role.gait === 'glide' || u.status.leapUntil > this.world.time ||
        (pose.clip !== 'idle' && pose.clip !== 'run' && !aiming)) {
      if (p.x || p.z) settleCorner(p, dt, 21)
      return
    }
    if (!sweep || sweep < dt * 0.45) {
      if (!wheel) return settleCorner(p, dt, 13)
      // Let the path catch up to the front axle. Never pull a moving
      // truck backwards when it straightens out at the end of a hairpin.
      const speed = Math.hypot(u.x - u.px, u.y - u.py) * TICKS
      const x = p.x, z = p.z
      const lead = x * Math.cos(pose.heading) + z * Math.sin(pose.heading)
      const rate = speed && lead > 0 ? Math.min(7, 0.8 * speed / lead) : 7
      settleCorner(p, dt, rate)
      const travel = (p.x - x) * Math.cos(pose.heading) + (p.z - z) * Math.sin(pose.heading)
      v.stride += travel
      if (Math.abs(travel) > dt * 0.14 || pose.clip === 'run') {
        const cycle = v.stride / (role.stride * role.scale) + actor.seed
        pose.clip = 'run'
        pose.frame = (cycle - Math.floor(cycle)) * frames
      }
      return
    }

    const radius = u.def.radius
    const stride = role.stride * role.scale
    if (wheel) {
      const dx = (u.x - u.px) * TICKS * dt
      const dz = (u.y - u.py) * TICKS * dt
      const axle = u.def.id === 'longlight' ? 0.73 : 0
      const rolled = rollAround(p, v.heading, pose.heading, dx, dz, radius, axle, dt)
      v.stride += rolled - Math.hypot(dx, dz)
    } else {
      // Keep a full step even when navigation has slowed almost to a stop.
      const arc = sweep * Math.max(stride * 0.46, radius * 0.84)
      const walked = Math.hypot(v.speedX, v.speedZ) * dt
      v.stride += Math.max(0, arc - walked) * (v.backing ? -1 : 1)
    }
    const cycle = v.stride / stride + actor.seed
    const phase = cycle - Math.floor(cycle)
    if (role.gait === 'walk' && u.def.id !== 'hunger') {
      stepAround(p, v.heading, pose.heading, phase, fallsOf(u.def.id), role.scale, stride, radius, dt)
    }
    if (pose.clip === 'run' || sweep > dt * 1.25) {
      pose.clip = 'run'
      pose.frame = phase * frames
    }
  }

  private response(u: Unit, v: Visual, role: Role): void {
    const f = this.pose
    strain(u, f, this.clock)
    brace(u, role, f, this.world.time)
    if (v.load && this.clock - v.load.time < 0.44) yieldToHit(f, u, role, v.load, this.clock)
    if (v.fired !== undefined) releaseShot(f, u, this.clock - v.fired)
    if (u.def.id === 'matron' && v.hatched !== undefined) {
      const age = this.clock - v.hatched
      if (age < 0.46) {
        const birth = Math.sin(Math.PI * Math.sqrt(age / 0.46))
        f.y -= 0.045 * birth
        f.glow += birth * 0.68
      }
    }
    if (this.latchedHosts.has(u.id) && u.def.id !== 'hunger') {
      const buck = Math.max(0, Math.sin(this.clock * 6.28 + u.id)) ** 4
      f.spin += 0.035 * Math.cos(f.heading) * buck
      f.y += 0.035 * buck
    }
    if (u.status.offUntil > this.world.time && u.def.machine) {
      f.frame = 0
    }
  }

  private leaveTracks(u: Unit, v: Visual, role: Role, phase: number, dt: number): void {
    const at = this.footing
    at.x = this.pose.x
    at.y = v.height
    at.z = this.pose.z
    at.heading = role.works ? v.base : this.pose.heading
    if (role.gait === 'roll') this.tread.roll(u, role, v.tracks, Math.hypot(v.speedX, v.speedZ) * dt, at)
    else this.tread.walk(u, role, v.tracks, phase, at, v.backing)
  }

  private isClubbing(u: Unit): boolean {
    const target = this.world.combatant(u.target)
    return target !== null && target !== undefined && u.def.weapon?.projectile !== null && weaponFor(u, target)?.projectile === null
  }

  private leechedBack(u: Unit): Back | null {
    if (!u.rides || u.seat !== LATCHED) return null
    const host = this.world.combatant(u.rides)
    const h = this.visuals.get(u.rides)
    if (!h || host?.kind !== 'unit') return null
    const tall = Math.max(0, host.def.height - MAN_HIGH) * RIDES_AT
    return { x: h.x, y: h.height + h.body.rise + tall, z: h.z, lean: h.body.lean }
  }

  /** Anchor the contact foot without stretching the image above it. */
  private standOn(u: Unit, v: Visual, role: Role, shot: Shot, frames: number, airborne: boolean, dt: number): void {
    const { pose, planted, footing } = this
    const { x, z, heading } = pose
    const speed = Math.hypot(v.speedX, v.speedZ)
    if (role.gait === 'glide' || airborne || u.def.id === 'hunger') carry(v.feet, x, z, heading)
    else if (role.gait === 'roll') carry(v.feet, x, z, heading)
    else if (shot.clip === 'run') {
      const past = speed > 0.05 ? overrun(shot.frame, frames, role.stride * role.scale) / speed : 0
      carry(v.feet, x - v.body.x - v.speedX * past, z - v.body.z - v.speedZ * past, heading)
    } else {
      footing.x = v.feet.x
      footing.y = v.height
      footing.z = v.feet.z
      footing.heading = heading
      plant(v.feet, x, z, heading, u.def.radius, dt, planted)
      pose.y += planted.lift
      if (planted.dragged) this.tread.scrape(u, footing, planted.dragged)
    }
    // A little travel between sampled strides avoids a stop on every
    // animation frame. A blow can still carry the whole body off its mark.
    const follow = shot.clip === 'run' ? 0.65 : 0.48
    pose.x = v.feet.x + (x - v.feet.x) * follow
    pose.z = v.feet.z + (z - v.feet.z) * follow
  }

  private hop(u: Unit): number {
    const left = u.status.leapUntil - this.world.time
    return left > 0 ? Math.sin(Math.min(1, left / LEAP_SECONDS) * Math.PI) * LEAP_HEIGHT : 0
  }

  private prisoner(holder: Unit, carrier: Omit<Figure, 'sheet'>): void {
    const u = this.world.combatant(holder.status.grip)
    if (u?.kind !== 'unit' || !u.status.lifted || u.status.grippedBy !== holder.id) return
    const sheet = this.options.atlas.sheets.get(u.def.id)
    const role = ROLES[u.def.id]
    if (!role || !sheet) return
    // The claws hold the shoulders at the near edge of the wing. Kick in
    // short bursts with a quiet interval, keeping the grip point steady.
    const phase = this.clock * 5 + u.id
    const kick = Math.max(0, Math.sin(phase))
    const tilt = 0.13 * Math.sin(phase) + 0.11 * kick * Math.sin(phase * 4)
    const grip = Math.min(1.05, u.def.height * 0.63)
    const old = this.visuals.get(u.id)
    const follow = old && this.clock - old.touched < 0.12
    const v = this.visual(u)
    if (!v.carried || v.carried.by !== holder.id || !follow) {
      v.carried = { by: holder.id, since: follow ? this.clock : this.clock - 1, x: v.x, y: v.height, z: v.z, heading: v.heading }
    }
    // The simulation snaps to the captor on capture. Pull the last visible
    // body off its feet along the taut claws before it settles under the wing.
    const from = v.carried
    const t = Math.min(1, (this.clock - from.since) / 0.29)
    const k = t * t * (3 - 2 * t)
    const x = from.x + k * (carrier.x - 0.21 * Math.cos(carrier.heading) + grip * COS * Math.sin(tilt) - from.x)
    const z = from.z + k * (carrier.z + 0.83 - from.z)
    const y = from.y + k * (Math.max(carrier.ground + 0.13, carrier.y - grip - 0.18) - from.y) + 0.46 * Math.sin(Math.PI * t)
    const turn = carrier.heading - from.heading
    const heading = from.heading + k * Math.atan2(Math.sin(turn), Math.cos(turn))
    Object.assign(v, { x, z, heading, height: carrier.ground, lift: y - carrier.ground })
    carry(v.feet, x, z, v.heading)
    const run = sheet.info.clips.run
    const kicks = run && role.gait === 'walk'
    this.painter.figure({
      sheet, x, y, z, heading: v.heading, ground: carrier.ground, shade: 1 - k, order: carrier.order + 0.04,
      clip: kicks ? 'run' : 'idle', frame: kicks ? (kick * 0.92) * run.frames : 0,
      spin: tilt, scale: role.scale, fade: carrier.fade, flash: 0, glow: 0, tone: 0.96, tint: this.tints[u.owner]!,
    })
    for (const side of [-1, 1]) {
      this.painter.line([carrier.x + side * 0.38, carrier.y + 0.1, carrier.z + 0.43],
        [x + side * 0.16, y + grip * 0.83, z],
        { name: 'cable', order: carrier.order + 0.05, thick: 1.65, tint: [1, 0.62, 0.35], additive: 0.21, fade: carrier.fade })
    }
  }

  private drawLarva(u: Unit, alpha: number): void {
    const [x, z] = [u.px + (u.x - u.px) * alpha, u.py + (u.y - u.py) * alpha]
    const y = this.groundAt(x, z)
    if (!this.inView(x, y, z)) return
    const bite = this.melee.larva(u)
    const young = this.visual(u)
    young.hatched ??= this.clock
    const age = Math.min(1, (this.clock - young.hatched) / 0.32)
    const leap = (1 - age) * 0.44 + Math.sin(age * Math.PI) * 0.24
    this.painter.effect({ name: 'larva', frame: Math.floor(this.clock * 12 + u.id * 1.7) % this.painter.frames('larva'), order: z, x: x + bite * Math.cos(u.facing), y: y + 0.16 + bite + leap, z: z + bite * Math.sin(u.facing), spin: -Math.sin(u.facing) * Math.sign(Math.cos(u.facing) || 1) * 0.6, scale: 1.03 + bite, stretch: Math.cos(u.facing) < 0 ? -1 : 1, tint: WHITE, additive: 0, fade: 1, lift: 0.3 })
  }

  private drawMachine(u: Unit, v: Visual, role: Role, works: Works, dt: number): void {
    const [hull, top] = [this.options.atlas.sheets.get(u.def.id), this.options.atlas.sheets.get(works.sheet)]
    if (!hull || !top) return
    const { pose, actor } = this
    const moving = v.moving > 0.4 && (u.x !== u.px || u.y !== u.py)
    v.base = steer(v.turn, v.base, moving ? Math.atan2(u.y - u.py, u.x - u.px) : v.base, role.turn, dt)
    v.aim = steer(v.turret ??= steering(), v.aim, u.facing, actor.fighting ? 8.6 : works.turn, dt)
    v.heading = v.aim
    const tracks = v.stride / (role.stride * role.scale)
    Object.assign(pose, { clip: 'run', frame: (tracks - Math.floor(tracks)) * (hull.info.clips.run?.frames ?? 1), heading: v.base })
    this.painter.figure({ sheet: hull, ...pose, pivotHeight: 0.48 * role.scale })
    actor.moving = 0
    const { clip, frame } = perform(top.info, role, actor, this.shot)
    Object.assign(pose, { clip, frame, heading: v.aim, order: pose.z + 0.02 })
    pose.pivotHeight = 1.45 * role.scale
    this.painter.figure({ sheet: top, ...pose })
    this.smoulder(u, v, role, works)
    if (v.moving > 0.4) this.leaveTracks(u, v, role, 0, dt)
    if (!isLampLit(this.world, u)) return
    this.lamps.sweep(pose.x, pose.z, lampAngle(this.world, u), LAMP.reach + u.def.radius)
    const at = mount(works.lamp, v.aim, role.scale)
    this.painter.effect({ name: 'gleam', frame: 0, order: LAYER.shot, x: pose.x + at.x, y: v.height + at.y, z: pose.z + at.z, spin: 0, scale: 1.15 + 0.08 * Math.sin(this.clock * 31), tint: WHITE, additive: 1, fade: 1, lift: 0.7 })
  }

  private smoulder(u: Unit, v: Visual, role: Role, works: Works): void {
    if (this.clock < v.puffAt) return
    const hurt = 1 - u.hp / u.maxHp
    v.puffAt = this.clock + 0.34 - 0.2 * Math.max(v.moving, hurt)
    const stack = works.stacks[Math.random() < 0.5 ? 0 : 1] as Muzzle
    const at = mount(stack, v.aim, role.scale)
    this.bursts.add({ name: 'smoke', x: this.pose.x + at.x, y: v.height + at.y, z: this.pose.z + at.z, span: 1.5, scale: 0.7 + 0.5 * hurt, tint: hurt > 0.5 ? SOOT : HAZE, fade: 0.55 + 0.3 * hurt, drift: [0.5, 0.75, 0], ahead: 0.4, priority: 'detail' })
  }

  private drawFlames(u: Unit, x: number, y: number, z: number): void {
    const count = u.def.radius > 0.7 ? 5 : 3
    const frames = this.painter.frames('flame')
    const lean = -Math.cos(u.facing) * Math.min(1, u.moved * 9) * 0.7
    for (let i = 0; i < count; i++) {
      const turn = i * 2.4 + u.id
      const lick = 0.75 + 0.35 * Math.sin(this.clock * (9 + i * 2.3) + turn)
      const size = (0.34 + u.def.radius * 0.42) * lick
      this.painter.effect({ name: 'flame', frame: Math.floor(this.clock * 15 + turn * 5) % frames, order: z + 0.25, x: x + Math.cos(turn) * u.def.radius * 0.55, y: y + 0.12 + Math.abs(Math.sin(turn)) * u.def.height * 0.35, z: z + Math.sin(turn) * u.def.radius * 0.3, spin: lean + Math.sin(turn * 3 + this.clock * 5) * 0.22, scale: size, tint: WHITE, additive: 0.7, fade: 0.9, lift: 0.6 })
    }
  }

  private advance(u: Unit, v: Visual, role: Role, x: number, z: number, dt: number): void {
    const [dx, dz] = u.rides ? [0, 0] : [u.x - u.px, u.y - u.py]
    const walked = role.gait === 'glide' || role.gait === 'roll' ? Math.hypot(dx, dz) : paces({ dx, dz, facing: u.facing, marching: u.action !== 'idle' })
    const held = settleBody(v.body, dt, u.action === 'attack')
    v.struckAt += held
    v.backing = walked < 0
    v.stride += walked * (dt - held) * TICKS
    v.moving += ((Math.abs(walked) > 0.012 ? 1 : 0) - v.moving) * Math.min(1, dt * 12)
    const keep = Math.min(1, dt * VELOCITY_RESPONSE)
    v.speedX += (dx * TICKS - v.speedX) * keep
    v.speedZ += (dz * TICKS - v.speedZ) * keep
    v.height += (this.ground.heightAt(x, z) - v.height) * Math.min(1, dt * 18)
    v.x = x
    v.z = z
    this.settle(u, v, role, dt)
    if (u.hp < v.hp - BURN_TICK) {
      const rested = Math.min(1, (this.clock - v.flashedAt) * FLASH_RECOVERY)
      v.flash = Math.max(v.flash, rested * (isFlesh(role) ? 0.3 : 0.16))
      v.flashedAt = this.clock
    } else v.flash = Math.max(0, v.flash - dt * 9)
    v.mending += ((u.hp > v.hp ? 1 : 0) - v.mending) * Math.min(1, dt * 3)
    v.hp = u.hp
    const springs = u.def.id === 'grasp' && u.status.leapUntil > this.world.time
    const winds = u.windup > 0 && !v.windingUp
    if (winds && role.cue === 'shot') v.clubs = this.isClubbing(u)
    const cued = springs ? !v.springing : role.cue === 'windup' || v.clubs ? winds : u.attackSeq !== v.seq
    if (cued) v.struckAt = this.clock
    if (u.def.id === 'matron' && u.attackSeq !== v.seq) v.hatched = this.clock
    if (springs && !v.springing) this.shots.eruption(x, v.height, z, u.facing)
    v.springing = springs
    if (this.latchedHosts.size && this.latchedHosts.has(u.id)) struggle(v.body, this.clock, u.id, dt)
    v.windingUp = u.windup > 0
    v.seq = u.attackSeq
  }

  private settle(u: Unit, v: Visual, role: Role, dt: number): void {
    const { stance, grounded, veiled, faint } = u.status
    const lift = grounded ? LANDED_LIFT : role.lift
    v.lift += (lift - v.lift) * Math.min(1, dt * (grounded ? 9 : 3.5))
    const opens = stance === 'open' || stance === 'nest'
    v.open = Math.max(0, Math.min(1, v.open + ((opens ? 1 : -1) * dt) / UNFOLD_SECONDS))
    const seen = u.hidden ? (veiled ? VEIL.dust : VEIL.hidden) : faint ? VEIL.faint : 1
    v.seen += (seen - v.seen) * Math.min(1, dt * (seen > v.seen ? 14 : 5))
  }

  private drawCorpses(dt: number): void {
    let kept = 0
    for (const c of this.corpses) {
      const life = CORPSE_SPAN + 4 * c.seed
      if (c.age + dt >= life || isFolded(c)) continue
      this.corpses[kept++] = c
      const fade = Math.min(1, (life - c.age - dt) / 3)
      // A settled body carries no active physics or light. Replay its last
      // sprite until the fade, still checking visibility every frame.
      if (c.still) {
        c.age += dt
        if (this.inView(c.x, c.y, c.z)) {
          c.still.fade = fade
          this.painter.figure(c.still)
        }
        continue
      }
      const hitGround = settle(c, dt, this.groundAt, this.world.nav)
      const [sheet, role] = [this.options.atlas.sheets.get(c.id), ROLES[c.id]]
      if (!sheet || !role) continue
      const flesh = isFlesh(role)
      const broken = flesh && c.landed && brokenBody(c) ? this.options.atlas.sheets.get('remains_' + c.id) : undefined
      const pitch = TAU / 4
      const adjust = broken ? (c.facing - Math.round(c.facing / pitch) * pitch) * SIN : 0
      const turn = flesh ? (c.seed - 0.5) * (c.fate === 'pin' ? 0.28 : 1.16) : 0
      if (hitGround && flesh) this.blood.contact(c, torsoOffset((broken ?? sheet).info, c.facing, c.spin + turn - adjust, role.scale))
      if (hitGround && !flesh) this.marks.wreckOf(role, c.x, c.y, c.z, UNITS[c.id].radius, c.fate)
      else if (hitGround) this.bursts.add({ name: 'dust', x: c.x, y: c.y + 0.05, z: c.z, span: 0.6, scale: 0.9, tint: DUST, fade: 0.7, priority: 'detail' })
      if (!this.inView(c.x, c.y, c.z)) continue
      this.fates.go(c, dt)
      if (isFolded(c)) continue
      const look = lookOf(c)
      const elapsed = deathTime(c, role)
      const down = elapsed >= role.deathSpan && !c.airborne
      const since = c.impactAge < 0 ? -1 : c.age - c.impactAge
      // Vary the roll without flattening the painted landing frame.
      const bend = flesh ? Math.min(1, elapsed / role.deathSpan) : 0
      const roll = turn * bend * bend * (3 - 2 * bend)
      const spin = c.spin + roll - adjust
      const ageTone = flesh ? 1 - 0.22 * Math.min(1, Math.max(0, c.age - 0.45) / 1.55) : 1
      const machine = role.body === 'machine'
      const wide = UNITS[c.id].radius
      if (c.landed && machine)
        this.painter.effect({
          name: 'stain',
          frame: Math.floor(c.seed * 4),
          order: LAYER.stain + c.z,
          x: c.x,
          y: c.ground,
          z: c.z,
          spin: 0,
          scale: Math.min(1, 0.25 + since * 1.4) * (0.55 + wide * 1.1) * 1.2,
          tint: role.blood,
          additive: 0,
          fade: fade * 0.8,
          lift: 0.12,
        })
      const figure: Figure = {
        sheet: broken ?? sheet,
        clip: 'death',
        frame: broken ? 0 : collapse(sheet.info, role, elapsed),
        heading: c.facing,
        scale: role.scale * look.shrink,
        squash: look.squash,
        x: look.shake ? c.x + (Math.random() - 0.5) * look.shake : c.x,
        y: c.y,
        z: c.z,
        order: down ? LAYER.corpse + c.z : c.z,
        tint: c.tint,
        flash: Math.max(0, 1 - c.age * 9),
        glow: role.glow * Math.max(0, 1 - c.age * 1.2),
        fade,
        tone: look.tone * ageTone,
        spin,
        shade: broken ? 0 : flesh && down ? Math.max(0, 1 - since * 0.8) : 1,
        ground: c.ground,
      }
      this.painter.figure(figure)
      const top = role.works && this.options.atlas.sheets.get(role.works.sheet)
      if (top) this.painter.figure({ ...figure, sheet: top, heading: c.aim, frame: collapse(top.info, role, elapsed), order: figure.order + 0.02 })
      if (!broken && c.wounds.length && c.age < 1.6)
        this.clashes.stuck.paint(c.wounds, [c.x, c.y - Math.min(0.45, c.age), c.z], c.facing, figure.order, fade * Math.min(1, (1.6 - c.age) * 2))
      if (flesh && down && c.landed && c.age >= (c.fate === 'char' ? 6 : 3) && c.vx * c.vx + c.vz * c.vz < 0.000144) c.still = figure
      if (machine && !c.landed && FIREBALL.has(c.fate)) this.marks.failing(c, wide, dt)
      if (machine && c.landed && since < 8 && Math.random() < dt * (6 - since * 0.65))
        this.bursts.add({
          name: 'smoke',
          x: c.x + Math.random() - 0.5,
          y: c.y + 0.8,
          z: c.z,
          span: 1.9,
          scale: 0.5 + wide * 0.8,
          tint: SOOT,
          fade: 0.8,
          drift: [0.45, 0.9, 0],
          priority: 'detail',
        })
    }
    this.fates.rest()
    this.corpses.length = kept
    if (kept > MAX_CORPSES) this.corpses.splice(0, kept - MAX_CORPSES)
  }

  private died(e: Extract<SimEvent, { kind: 'death' }>): void {
    const v = this.visuals.get(e.id)
    this.visuals.delete(e.id)
    const id = e.defId
    const role = isUnitId(id) ? ROLES[id] : undefined
    if (!role || !isUnitId(id)) return
    const ground = this.ground.heightAt(v?.x ?? e.x, v?.z ?? e.y)
    const stiff = !isFlesh(role)
    const seat = this.world.units.find((u) => u.id === e.id && u.rides)?.seat
    const lift = seat === undefined ? (v?.lift ?? role.lift) : (RIDER_LIFT[seat] ?? 0.5)
    const y = ground + (role.lift || seat !== undefined ? lift : 0)
    const fate = this.fateOf(e, id)
    const corpse = layDown({ id, x: v?.x ?? e.x, y: y + (v?.body.rise ?? 0), z: v?.z ?? e.y, facing: (role.works ? v?.base : v?.heading) ?? e.facing, aim: v?.aim ?? e.facing, tint: this.tints[e.owner] as Tint, seed: (e.id * 0.618) % 1, ground }, e.blow, stiff || UNITS[id].radius > 0.9, fate, this.clashes.stuck.take(e.id))
    if (v) carryThrough(corpse, role, v.speedX, v.speedZ)
    this.corpses.push(corpse)
    this.blood.hit(e, [corpse.x, corpse.y, corpse.z], corpse.fate)
    this.fates.begin(corpse)
    if (role.lift && role.body === 'machine' && FIREBALL.has(fate)) this.shots.explode(corpse.x, corpse.y, corpse.z, 0.6)
    if (e.blow.cause === 'zap') this.bursts.add({ name: 'crackle', x: e.x, y: y + 0.5, z: e.y, span: 0.5, scale: 1.2, tint: STATIC, additive: 1, ahead: 1 })
  }

  private fateOf(e: Extract<SimEvent, { kind: 'death' }>, id: UnitId): Fate | null {
    const { cause, by } = e.blow
    if (cause === 'burn' || cause === 'flame') return 'char'
    if (id === 'blister') return 'melt'
    if (!by || !cause || !isFighter(id)) return null
    return this.clashes.fateOf(armOf(by, cause === 'bite' || cause === 'burst' ? null : cause), id)
  }

  private prune(): void {
    for (const [id, v] of this.visuals) if (this.clock - v.touched > 10) this.visuals.delete(id)
  }
}
