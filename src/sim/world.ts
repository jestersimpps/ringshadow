import { applyCommand } from '@sim/commands'
import { carryRiders } from '@sim/climb'
import { stepProjectiles } from '@sim/combat'
import { freshStatus } from '@sim/control'
import { BUILDINGS, FACTIONS, UNITS } from '@sim/factions'
import { loadMap, tileIndex, heightAt, type GameMap, type MapId } from '@sim/map'
import { NavGrid } from '@sim/nav'
import { carryCaptives, isSheltering, stepOmens } from '@sim/powers'
import { stepBuilding } from '@sim/production'
import { Rng } from '@sim/rng'
import { SpatialHash } from '@sim/spatial'
import type {
  Building, BuildingId, Combatant, Command, Entity, EntityId, FactionId, Omen, Player, PlayerId, Projectile, ResourceNode, SimEvent, Unit, UnitId, Vent, Zone,
} from '@sim/types'
import { separate, stepUnit } from '@sim/units'
import { updateDetection, updateVision } from '@sim/vision'

export const TICK_RATE = 20
export const DT = 1 / TICK_RATE
export const ROSTER_MAX = 120
const HISTORY_EVERY = 10 * TICK_RATE

export interface PlayerSetup {
  faction: FactionId
  name: string
}

export interface WorldSetup {
  map: MapId
  players: PlayerSetup[]
  seed: number
}

export class World {
  readonly map: GameMap
  readonly nav: NavGrid
  readonly rng: Rng
  readonly spatial: SpatialHash
  readonly entities = new Map<EntityId, Entity>()
  units: Unit[] = []
  buildings: Building[] = []
  nodes: ResourceNode[] = []
  readonly vents: Vent[] = []
  projectiles: Projectile[] = []
  zones: Zone[] = []
  omens: Omen[] = []
  shelters: Unit[] = []
  readonly players: Player[]
  readonly events: SimEvent[] = []
  readonly detection: Uint8Array
  tick = 0
  winner: PlayerId | null = null
  readonly alertAt: number[]
  private nextId = 1
  private readonly inbox: Array<{ player: PlayerId; command: Command }> = []

  constructor(setup: WorldSetup) {
    this.map = loadMap(setup.map)
    this.nav = new NavGrid(this.map)
    this.rng = new Rng(setup.seed)
    this.spatial = new SpatialHash(this.map.size)
    const tiles = this.map.size * this.map.size
    this.detection = new Uint8Array(tiles)
    this.alertAt = setup.players.map(() => -999)
    this.players = setup.players.map((p, id) => this.createPlayer(p, id, tiles))
    this.placeNeutrals()
    this.players.forEach((p) => this.placeStart(p))
    this.spatial.rebuild(this.units)
    updateDetection(this)
    this.players.forEach((p) => updateVision(this, p))
  }

  get time(): number {
    return this.tick * DT
  }

  issue(player: PlayerId, command: Command): void {
    this.inbox.push({ player, command })
  }

  step(): void {
    this.events.length = 0
    this.tick++
    this.nav.beginTick()
    for (const { player, command } of this.inbox) {
      const p = this.players[player]
      if (p?.alive) applyCommand(this, p, command)
    }
    this.inbox.length = 0
    this.spatial.rebuild(this.units)
    if (this.tick % 4 === 0) updateDetection(this)
    for (const p of this.players) if ((this.tick + p.id) % 4 === 0) updateVision(this, p)
    for (const n of this.nodes) n.miners = 0
    for (const u of this.units) {
      u.moved = Math.hypot(u.x - u.px, u.y - u.py)
      u.px = u.x
      u.py = u.y
      u.pfacing = u.facing
      const mined = u.action === 'gather' && u.work > 0 ? this.node(u.nodeId) : null
      if (mined) mined.miners++
    }
    this.shelters = this.units.filter((u) => isSheltering(this, u))
    const unitCount = this.units.length
    for (let i = 0; i < unitCount; i++) {
      const u = this.units[i] as Unit
      if (!u.dead) stepUnit(this, u)
    }
    separate(this)
    carryRiders(this)
    carryCaptives(this)
    stepOmens(this)
    for (const b of this.buildings) if (!b.dead) stepBuilding(this, b)
    stepProjectiles(this)
    this.expireZones()
    this.sweepDead()
    this.updatePlayers()
  }

  entity(id: EntityId): Entity | undefined {
    return this.entities.get(id)
  }

  combatant(id: EntityId): Combatant | null {
    const e = this.entities.get(id)
    return e && !e.dead && (e.kind === 'unit' || e.kind === 'building') ? e : null
  }

  node(id: EntityId): ResourceNode | null {
    const e = this.entities.get(id)
    return e && !e.dead && e.kind === 'node' ? e : null
  }

  player(id: PlayerId): Player {
    return this.players[id] as Player
  }

  heightAt(x: number, y: number): number {
    return heightAt(this.map, x, y)
  }

  tile(x: number, y: number): number {
    return tileIndex(this.map, x, y)
  }

  isDetected(u: Unit): boolean {
    return ((this.detection[this.tile(u.x, u.y)] as number) & ~(1 << u.owner)) !== 0
  }

  canSee(player: PlayerId, target: Combatant): boolean {
    if (target.owner === player) return true
    if (target.kind === 'unit') {
      const { stance, lifted, namedBy, namedUntil } = target.status
      if (stance === 'under' || lifted) return false
      if (namedBy === player && namedUntil > this.time) return true
      return !target.hidden && this.player(player).visible[this.tile(target.x, target.y)] !== 0
    }
    return this.seesFootprint(player, target)
  }

  seesFootprint(player: PlayerId, b: Pick<Building, 'x' | 'y' | 'def'>): boolean {
    const visible = this.player(player).visible
    const h = b.def.size / 2 - 0.5
    return (
      visible[this.tile(b.x, b.y)] !== 0 ||
      visible[this.tile(b.x - h, b.y - h)] !== 0 ||
      visible[this.tile(b.x + h, b.y - h)] !== 0 ||
      visible[this.tile(b.x - h, b.y + h)] !== 0 ||
      visible[this.tile(b.x + h, b.y + h)] !== 0
    )
  }

  spawnUnit(id: UnitId, owner: PlayerId, x: number, y: number, facing = 0, free = false): Unit {
    const def = UNITS[id]
    const u: Unit = {
      kind: 'unit', id: this.nextId++, def, owner, x, y, px: x, py: y, facing, pfacing: facing,
      hp: def.hp, maxHp: def.hp, dead: false, orders: [], hold: false, action: 'idle', target: 0,
      cooldown: 0, windup: 0, attackSeq: 0, abilityReady: 0, boostUntil: 0, braceUntil: 0, rootUntil: 0, slowUntil: 0, burnUntil: 0,
      stillFor: 0, hidden: false, cargo: 0, work: 0, nodeId: 0, guardX: x, guardY: y, wayX: x, wayY: y, wayAt: -99,
      stuck: 0, moved: 0, kills: 0, spawnAt: this.time + 14, lastHit: -99, seen: 0,
      rides: 0, seat: 0, lampFrom: -99, lampAngle: 0, exposedUntil: 0, status: { ...freshStatus(), free },
    }
    this.units.push(u)
    this.entities.set(u.id, u)
    if (!free) this.player(owner).rosterUsed += def.roster / def.batch
    return u
  }

  spawnBuilding(id: BuildingId, owner: PlayerId, x: number, y: number, done: boolean, ventId = 0): Building {
    const def = BUILDINGS[id]
    const mid = this.map.size / 2
    const b: Building = {
      kind: 'building', id: this.nextId++, def, owner, x, y, facing: Math.atan2(mid - y, mid - x),
      hp: done ? def.hp : def.hp * 0.1, maxHp: def.hp, dead: false, progress: done ? 1 : 0, queue: [],
      rallyX: x, rallyY: y, rallyTarget: 0, hasRally: false, target: 0, cooldown: 0, windup: 0, attackSeq: 0,
      ventId, lastHit: -99, seen: 0, builders: 0, offUntil: 0,
    }
    this.buildings.push(b)
    this.entities.set(b.id, b)
    this.nav.setRect(x, y, def.size, 1)
    const vent = this.entities.get(ventId)
    if (vent?.kind === 'vent') vent.buildingId = b.id
    if (done) this.finishBuilding(b)
    return b
  }

  finishBuilding(b: Building): void {
    const p = this.player(b.owner)
    b.progress = 1
    p.rosterCap = Math.min(ROSTER_MAX, p.rosterCap + b.def.roster)
    p.built.set(b.def.id, (p.built.get(b.def.id) ?? 0) + 1)
  }

  releaseBuilding(b: Building): void {
    const p = this.player(b.owner)
    this.nav.setRect(b.x, b.y, b.def.size, 0)
    const vent = this.entities.get(b.ventId)
    if (vent?.kind === 'vent') vent.buildingId = 0
    if (b.progress < 1) return
    p.built.set(b.def.id, (p.built.get(b.def.id) ?? 1) - 1)
    this.recountCap(p)
  }

  private recountCap(p: Player): void {
    let cap = 0
    for (const b of this.buildings) if (b.owner === p.id && !b.dead && b.progress >= 1) cap += b.def.roster
    p.rosterCap = Math.min(ROSTER_MAX, cap)
  }

  private createPlayer(setup: PlayerSetup, id: number, tiles: number): Player {
    const start = this.map.starts[id] as { x: number; y: number }
    return {
      id, faction: setup.faction, name: setup.name, iron: 150, phosphor: 0, rosterUsed: 0, rosterCap: 0,
      upgrades: new Set(), researching: new Set(), built: new Map(),
      visible: new Uint8Array(tiles), explored: new Uint8Array(tiles), ghosts: new Map(),
      alive: true, incomeRate: 0, startX: start.x, startY: start.y,
      stats: { ironMined: 0, phosphorMined: 0, bounty: 0, unitsBuilt: 0, unitsLost: 0, unitsKilled: 0, buildingsLost: 0, buildingsRazed: 0, history: [] },
    }
  }

  private placeNeutrals(): void {
    this.map.nodes.forEach((n, i) => {
      const node: ResourceNode = { kind: 'node', id: this.nextId++, x: n.x, y: n.y, amount: n.amount, total: n.amount, miners: 0, variant: i % 4, dead: false }
      this.nodes.push(node)
      this.entities.set(node.id, node)
      this.nav.setRect(n.x, n.y, 1, 1)
    })
    for (const v of this.map.vents) {
      const vent: Vent = { kind: 'vent', id: this.nextId++, x: v.x, y: v.y, buildingId: 0, dead: false }
      this.vents.push(vent)
      this.entities.set(vent.id, vent)
    }
  }

  private placeStart(p: Player): void {
    const faction = FACTIONS[p.faction]
    this.spawnBuilding(faction.buildings.hq, p.id, p.startX, p.startY, true)
    const site = this.map.bases.find((b) => b.start === p.id)
    const facing = site?.facing ?? 0
    const near = this.nodes.filter((n) => Math.hypot(n.x - p.startX, n.y - p.startY) < 11)
    for (let i = 0; i < 8; i++) {
      const angle = facing + (i - 3.5) * 0.22
      const u = this.spawnUnit(faction.units.worker, p.id, p.startX + Math.cos(angle) * 4, p.startY + Math.sin(angle) * 4, angle)
      const node = near[i % near.length]
      if (node) u.orders.push({ kind: 'gather', x: node.x, y: node.y, goalX: node.x, goalY: node.y, targetId: node.id, building: null, ability: null })
    }
  }

  private expireZones(): void {
    if (this.zones.some((z) => z.until <= this.time)) this.zones = this.zones.filter((z) => z.until > this.time)
  }

  private sweepDead(): void {
    if (this.units.some((u) => u.dead)) {
      for (const u of this.units) {
        if (!u.dead) continue
        this.entities.delete(u.id)
        if (u.status.free) continue
        const p = this.player(u.owner)
        p.rosterUsed = Math.max(0, p.rosterUsed - u.def.roster / u.def.batch)
      }
      this.units = this.units.filter((u) => !u.dead)
    }
    if (this.buildings.some((b) => b.dead)) {
      for (const b of this.buildings) if (b.dead) this.entities.delete(b.id)
      this.buildings = this.buildings.filter((b) => !b.dead)
    }
    if (this.nodes.some((n) => n.dead)) {
      for (const n of this.nodes) {
        if (!n.dead) continue
        this.entities.delete(n.id)
        this.nav.setRect(n.x, n.y, 1, 0)
      }
      this.nodes = this.nodes.filter((n) => !n.dead)
    }
  }

  private updatePlayers(): void {
    for (const p of this.players) p.incomeRate *= 1 - DT / 12
    if (this.tick % HISTORY_EVERY === 0) {
      for (const p of this.players) p.stats.history.push(this.armyValue(p.id))
    }
    if (this.tick % 10 !== 0 || this.winner !== null) return
    for (const p of this.players) {
      if (p.alive && !this.buildings.some((b) => b.owner === p.id)) this.eliminate(p)
    }
    const alive = this.players.filter((p) => p.alive)
    if (alive.length === 1) this.winner = (alive[0] as Player).id
  }

  eliminate(p: Player): void {
    p.alive = false
    this.events.push({ kind: 'eliminated', owner: p.id })
    for (const u of this.units) {
      if (u.owner !== p.id || u.dead) continue
      u.dead = true
      this.events.push({ kind: 'death', id: u.id, defId: u.def.id, isBuilding: false, owner: p.id, x: u.x, y: u.y, facing: u.facing, air: u.def.air, size: u.def.radius, blow: { cause: null, fromX: u.x, fromY: u.y } })
    }
    for (const b of this.buildings) {
      if (b.owner !== p.id || b.dead) continue
      b.dead = true
      this.releaseBuilding(b)
      this.events.push({ kind: 'death', id: b.id, defId: b.def.id, isBuilding: true, owner: p.id, x: b.x, y: b.y, facing: b.facing, air: false, size: b.def.size / 2, blow: { cause: null, fromX: b.x, fromY: b.y } })
    }
  }

  armyValue(player: PlayerId): number {
    let total = 0
    for (const u of this.units) {
      if (u.owner === player && u.def.role !== 'worker') total += (u.def.cost.iron + u.def.cost.phosphor) / u.def.batch
    }
    return total
  }
}
