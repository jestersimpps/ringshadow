import { BUILDINGS, FACTIONS, UNITS, UPGRADES } from '@sim/factions'
import type { BaseSite } from '@sim/map'
import { canAfford, canPlace, hasTech, snapSite } from '@sim/placement'
import { Rng } from '@sim/rng'
import { useAbilities } from '@sim/tactics'
import type {
  Building, BuildingId, BuildingRole, Command, Cost, FactionDef, Player, PlayerId, Unit, UnitId, UnitRole, Vec2,
} from '@sim/types'
import { nearestNode } from '@sim/units'
import { TICK_RATE, type World } from '@sim/world'

export type Difficulty = 'recruit' | 'veteran' | 'nightmare'

interface DifficultyDef {
  name: string
  blurb: string
  think: number
  workers: number
  bases: number
  firstWave: number
  waveGrowth: number
  macro: number
  retreats: boolean
  abilities: boolean
  incomeBonus: number
}

export const DIFFICULTIES: Record<Difficulty, DifficultyDef> = {
  recruit: { name: 'Recruit', blurb: 'Slow to build and slow to anger.', think: 30, workers: 15, bases: 2, firstWave: 14, waveGrowth: 1.25, macro: 0.55, retreats: false, abilities: false, incomeBonus: 0 },
  veteran: { name: 'Veteran', blurb: 'Expands, techs up and attacks in waves.', think: 14, workers: 34, bases: 3, firstWave: 18, waveGrowth: 1.35, macro: 0.85, retreats: true, abilities: true, incomeBonus: 0 },
  nightmare: { name: 'Nightmare', blurb: 'Tight, relentless, and it mines 15% faster than you.', think: 6, workers: 46, bases: 4, firstWave: 20, waveGrowth: 1.4, macro: 1, retreats: true, abilities: true, incomeBonus: 0.15 },
}

type Composition = Partial<Record<UnitRole, number>>

const EARLY: Record<FactionDef['id'], Composition> = {
  lamplighter: { line: 5, shock: 2 },
  gloam: { line: 5, shock: 3 },
  keth: { line: 3, shock: 3 },
}

const LATE: Record<FactionDef['id'], Composition> = {
  lamplighter: { line: 8, shock: 3, support: 1.4, siege: 3, air: 1.6, capital: 1 },
  gloam: { line: 9, shock: 6, support: 1.2, siege: 3, air: 2, capital: 1.2 },
  keth: { line: 5, shock: 5, support: 1.2, siege: 2.4, air: 2, capital: 1 },
}

type Stance = 'gather' | 'attack' | 'defend'

export class AiController {
  private readonly rng: Rng
  private readonly level: DifficultyDef
  private readonly faction: FactionDef
  private stance: Stance = 'gather'
  private waveSize: number
  private waveStarted = 0
  private objective: Vec2 | null = null
  private enemy: PlayerId
  private saving = false
  private lastArmyOrder = -999
  private bonusBase = 0

  constructor(private readonly world: World, private readonly id: PlayerId, difficulty: Difficulty, seed: number) {
    this.rng = new Rng(seed * 7919 + id * 104729 + 13)
    this.level = DIFFICULTIES[difficulty]
    this.faction = FACTIONS[world.player(id).faction]
    this.waveSize = this.level.firstWave
    this.enemy = this.pickEnemy()
  }

  private get me(): Player {
    return this.world.player(this.id)
  }

  update(): void {
    if (!this.me.alive || this.world.winner !== null) return
    if ((this.world.tick + this.id * 3) % this.level.think !== 0) return
    this.payBonus()
    const mine = this.census()
    if (this.concede(mine)) return
    this.saving = false
    this.runWorkers(mine)
    this.runBuildings(mine)
    if (!this.saving) {
      this.runResearch(mine)
      this.runProduction(mine)
    }
    this.runArmy(mine)
    if (this.level.abilities) useAbilities(this.world, this.id)
  }

  private issue(command: Command): void {
    this.world.issue(this.id, command)
  }

  private payBonus(): void {
    if (!this.level.incomeBonus) return
    const mined = this.me.stats.ironMined
    this.me.iron += (mined - this.bonusBase) * this.level.incomeBonus
    this.bonusBase = mined
  }

  private census(): Census {
    const workers: Unit[] = []
    const army: Unit[] = []
    const byRole = new Map<BuildingRole, Building[]>()
    for (const u of this.world.units) {
      if (u.owner !== this.id || u.dead) continue
      if (u.def.role === 'worker') workers.push(u)
      else army.push(u)
    }
    for (const b of this.world.buildings) {
      if (b.owner !== this.id || b.dead) continue
      const list = byRole.get(b.def.role)
      if (list) list.push(b)
      else byRole.set(b.def.role, [b])
    }
    return { workers, army, byRole, of: (role) => byRole.get(role) ?? [], armySupply: army.reduce((s, u) => s + u.def.roster / u.def.batch, 0) }
  }

  private concede(c: Census): boolean {
    const beaten = !c.of('hq').length && c.armySupply < 4 && (this.me.iron < 400 || !c.workers.length)
    if (beaten && this.world.time > 60) this.issue({ kind: 'surrender' })
    return beaten
  }

  private runWorkers(c: Census): void {
    const bases = c.of('hq').filter((b) => b.progress >= 1)
    if (!bases.length) return
    const load = new Map<number, number>()
    for (const u of c.workers) {
      const o = u.orders[0]
      if (o?.kind !== 'gather') continue
      const home = nearest(bases, o)
      if (home) load.set(home.id, (load.get(home.id) ?? 0) + 1)
    }
    const slots = new Map(bases.map((b) => [b.id, this.world.nodes.filter((n) => dist(n, b) < 11).length * 2]))
    const room = (b: Building): number => (slots.get(b.id) ?? 0) - (load.get(b.id) ?? 0)
    for (const u of c.workers) {
      if (u.orders.length) continue
      const base = bases.reduce((a, b) => (room(b) - dist(u, b) * 0.1 > room(a) - dist(u, a) * 0.1 ? b : a))
      const node = nearestNode(this.world, base.x, base.y, 13) ?? nearestNode(this.world, u.x, u.y, 60)
      if (!node) continue
      this.issue({ kind: 'smart', units: [u.id], targetId: node.id, queue: false })
      load.set(base.id, (load.get(base.id) ?? 0) + 1)
    }
    const crowded = bases.find((b) => room(b) < -3)
    const empty = bases.find((b) => room(b) > 5)
    if (crowded && empty) {
      const movers = c.workers.filter((u) => u.orders[0]?.kind === 'gather' && !u.cargo && dist(u.orders[0], crowded) < 12).slice(0, 4)
      const node = nearestNode(this.world, empty.x, empty.y, 13)
      if (node && movers.length) this.issue({ kind: 'smart', units: movers.map((u) => u.id), targetId: node.id, queue: false })
    }
    const total = [...slots.values()].reduce((a, b) => a + b, 0)
    const pending = bases.reduce((s, b) => s + b.queue.length, 0)
    const building = c.of('hq').some((b) => b.progress < 1) ? 8 : 0
    const target = Math.min(this.level.workers, total + 2 + building)
    if (c.workers.length + pending >= target) return
    for (const b of bases) {
      if (b.queue.length < 1 && c.workers.length + pending < target) this.issue({ kind: 'train', building: b.id, unit: this.faction.units.worker })
    }
    this.repairDamage(c)
  }

  private repairDamage(c: Census): void {
    if (this.faction.id === 'gloam') return
    for (const list of c.byRole.values()) {
      for (const b of list) {
        const crew = c.workers.filter((u) => u.orders[0]?.targetId === b.id).length
        const wantsCrew = b.progress < 1 ? crew < 1 : b.hp < b.maxHp * 0.6 && crew < 2
        if (!wantsCrew) continue
        const helper = nearest(c.workers.filter((u) => u.orders[0]?.kind === 'gather' || !u.orders.length), b)
        if (helper) this.issue({ kind: 'smart', units: [helper.id], targetId: b.id, queue: false })
        return
      }
    }
  }

  private runBuildings(c: Census): void {
    const placing = c.workers.filter((u) => u.orders.some((o) => o.kind === 'place'))
    if (placing.length >= 2) return
    const pendingOf = (id: BuildingId): number => placing.filter((u) => u.orders.some((o) => o.building === id)).length
    const count = (role: BuildingRole): number => c.of(role).length + pendingOf(this.faction.buildings[role])
    const ready = (role: BuildingRole): boolean => c.of(role).some((b) => b.progress >= 1)
    const p = this.me
    const workers = c.workers.length
    const minutes = this.world.time / 60
    const hqs = count('hq')

    const growing = c.of('housing').filter((b) => b.progress < 1).length + pendingOf(this.faction.buildings.housing)
    const production = c.of('barracks').length * 2 + c.of('factory').length * 3 + hqs
    const margin = Math.max(3, production * 1.1)
    if (p.rosterCap + growing * 8 < 120 && p.rosterUsed + margin >= p.rosterCap + growing * 8 && workers >= 9) {
      return this.want('housing', c)
    }
    if (hqs === 0) return this.want('hq', c)
    if (count('barracks') < 1 && workers >= 10) return this.want('barracks', c)
    if (!ready('barracks')) return
    if (count('collector') < 1) return this.want('collector', c)
    const rich = p.iron > 450
    if (count('barracks') < 2 && workers >= 16 * this.level.macro + 2) return this.want('barracks', c)
    const wantsBase = hqs < this.level.bases && workers >= Math.min(hqs * 15, this.level.workers - 4) && (minutes > 3 * hqs || rich)
    if (wantsBase && this.stance !== 'defend' && c.armySupply > 6 * hqs) return this.want('hq', c)
    if (count('lab') < 1 && minutes > 3.2) return this.want('lab', c)
    if (count('factory') < 1 && minutes > 3.8) return this.want('factory', c)
    if (count('collector') < Math.min(2 + hqs, 5) && minutes > 3) return this.want('collector', c)
    if (count('turret') < hqs * (minutes > 6 ? 2 : 1) && minutes > 4.5 && p.iron > 200) return this.want('turret', c)
    const barracksGoal = Math.round((1.5 + hqs * 1.2) * this.level.macro)
    if (count('barracks') < barracksGoal && p.iron > 300) return this.want('barracks', c)
    if (count('factory') < Math.min(hqs, 3) * this.level.macro && minutes > 7 && p.iron > 350 && p.phosphor > 120) return this.want('factory', c)
    if (p.iron > 700 && count('barracks') < 8) this.want('barracks', c)
  }

  private want(role: BuildingRole, c: Census): void {
    const id = this.faction.buildings[role]
    const def = BUILDINGS[id]
    if (!hasTech(this.me, def.requires)) return
    const urgent = role === 'housing' || role === 'hq' || role === 'barracks'
    if (!canAfford(this.me, def.cost)) {
      if (urgent && this.me.iron > def.cost.iron * 0.45) this.saving = true
      return
    }
    const site = this.siteFor(role, c)
    if (!site) return
    const builder = nearest(c.workers.filter((u) => !u.orders.some((o) => o.kind === 'place' || o.kind === 'construct')), site)
    if (builder) this.issue({ kind: 'place', units: [builder.id], building: id, x: site.x, y: site.y, queue: false })
  }

  private siteFor(role: BuildingRole, c: Census): Vec2 | null {
    const id = this.faction.buildings[role]
    const bases = c.of('hq')
    if (role === 'collector') {
      const open = this.world.vents.filter((v) => !v.buildingId && bases.some((b) => b.progress >= 1 && dist(b, v) < 11))
      return open.find((v) => canPlace(this.world, this.me, id, v.x, v.y)) ?? null
    }
    if (role === 'hq') return this.nextBase()
    const anchor = role === 'turret' ? this.rng.pick(bases) : (bases[0] ?? null)
    if (!anchor) return null
    const site = this.world.map.bases.find((b) => dist(b, anchor) < 3)
    const toward = role === 'turret' ? Math.atan2(this.enemyHome().y - anchor.y, this.enemyHome().x - anchor.x) : (site?.facing ?? 0) + Math.PI
    for (let attempt = 0; attempt < 46; attempt++) {
      const angle = toward + this.rng.range(-1.5, 1.5) * Math.min(1, 0.35 + attempt * 0.03)
      const r = (role === 'turret' ? 6 : 6.5) + this.rng.range(0, 2 + attempt * 0.24)
      const at = snapSite(BUILDINGS[id], anchor.x + Math.cos(angle) * r, anchor.y + Math.sin(angle) * r)
      if (this.roomy(id, at) && canPlace(this.world, this.me, id, at.x, at.y)) return at
    }
    return null
  }

  private roomy(id: BuildingId, at: Vec2): boolean {
    const half = BUILDINGS[id].size / 2 + 1
    for (let y = Math.floor(at.y - half); y < at.y + half; y++) {
      for (let x = Math.floor(at.x - half); x < at.x + half; x++) if (this.world.nav.isBlocked(x + 0.5, y + 0.5)) return false
    }
    const lane = this.world.nodes.some((n) => dist(n, at) < BUILDINGS[id].size / 2 + 2.4)
    return !lane
  }

  private nextBase(): Vec2 | null {
    const id = this.faction.buildings.hq
    const taken = (s: BaseSite): boolean => this.world.buildings.some((b) => !b.dead && dist(b, s) < 9)
    const richness = (s: BaseSite): number => this.world.nodes.filter((n) => dist(n, s) < 11).length
    const home = { x: this.me.startX, y: this.me.startY }
    const enemyHome = this.enemyHome()
    const field = this.world.nav.field(home.x, home.y, 2.5, false)
    const options = this.world.map.bases
      .filter((s) => !taken(s) && richness(s) >= 5)
      .map((s) => ({ s, score: this.world.nav.distance(field, s.x, s.y) - dist(s, enemyHome) * 0.35 }))
      .sort((a, b) => a.score - b.score)
    const best = options[0]?.s
    if (!best) return null
    this.reveal(best)
    return canPlace(this.world, this.me, id, best.x, best.y) ? best : null
  }

  private reveal(s: Vec2): void {
    if (this.me.explored[this.world.tile(s.x, s.y)]) return
    const scout = nearest(this.world.units.filter((u) => u.owner === this.id && u.def.role === 'worker' && u.orders[0]?.kind === 'gather'), s)
    const sent = this.world.units.some((u) => u.owner === this.id && u.orders[0]?.kind === 'move' && dist(u.orders[0], s) < 3)
    if (scout && !sent) this.issue({ kind: 'move', units: [scout.id], x: s.x, y: s.y, queue: false })
  }

  private runResearch(c: Census): void {
    const lab = c.of('lab').find((b) => b.progress >= 1 && !b.queue.length)
    if (!lab || c.armySupply < 10) return
    const next = this.faction.upgrades.find((id) => !this.me.upgrades.has(id) && !this.me.researching.has(id) && (!UPGRADES[id].requires || this.me.upgrades.has(UPGRADES[id].requires)))
    const site = next && this.world.buildings.find((b) => b.owner === this.id && !b.dead && b.progress >= 1 && b.def.researches.includes(next))
    if (site && canAfford(this.me, UPGRADES[next].cost)) this.issue({ kind: 'research', building: site.id, upgrade: next })
  }

  private runProduction(c: Census): void {
    const plan = c.of('factory').some((b) => b.progress >= 1) ? LATE[this.faction.id] : EARLY[this.faction.id]
    const budget: Cost = { iron: this.me.iron, phosphor: this.me.phosphor }
    const depth = this.level.macro > 0.6 && this.me.iron > 500 ? 2 : 1
    const counts = new Map<UnitRole, number>()
    for (const u of c.army) counts.set(u.def.role, (counts.get(u.def.role) ?? 0) + 1 / u.def.batch)
    for (const role of ['factory', 'barracks'] as const) {
      for (const b of c.of(role)) {
        if (b.progress < 1 || b.queue.length >= depth) continue
        const pick = this.pickUnit(b, plan, counts, budget)
        if (!pick) continue
        const def = UNITS[pick]
        budget.iron -= def.cost.iron
        budget.phosphor -= def.cost.phosphor
        counts.set(def.role, (counts.get(def.role) ?? 0) + 1)
        this.issue({ kind: 'train', building: b.id, unit: pick })
      }
    }
  }

  private pickUnit(b: Building, plan: Composition, counts: Map<UnitRole, number>, budget: Cost): UnitId | null {
    let best: UnitId | null = null
    let bestNeed = Infinity
    for (const id of b.def.trains) {
      const def = UNITS[id]
      const weight = plan[def.role] ?? 0
      if (!weight || !hasTech(this.me, def.requires) || !canAfford({ ...this.me, ...budget }, def.cost)) continue
      if (this.me.rosterUsed + def.roster > this.me.rosterCap) continue
      const need = (counts.get(def.role) ?? 0) / weight
      if (need < bestNeed) {
        bestNeed = need
        best = id
      }
    }
    return best
  }

  private runArmy(c: Census): void {
    const threat = this.findThreat(c)
    if (threat) {
      if (this.stance !== 'defend') this.objective = null
      this.stance = 'defend'
      this.sendArmy(c.army, threat, 1.2)
      return
    }
    if (this.stance === 'defend') this.stance = 'gather'
    if (this.stance === 'attack') {
      this.pressAttack(c)
      return
    }
    const rally = this.rallyPoint(c)
    const strays = c.army.filter((u) => !u.orders.length && dist(u, rally) > 7)
    if (strays.length) this.issue({ kind: 'attackMove', units: strays.map((u) => u.id), x: rally.x, y: rally.y, queue: false })
    for (const role of ['barracks', 'factory'] as const) {
      const lost = c.of(role).filter((b) => !b.hasRally || dist({ x: b.rallyX, y: b.rallyY }, rally) > 4)
      if (lost.length) this.issue({ kind: 'rally', buildings: lost.map((b) => b.id), x: rally.x, y: rally.y, targetId: 0 })
    }
    const maxed = this.me.rosterUsed > 108
    if (c.armySupply >= this.waveSize || maxed) {
      this.stance = 'attack'
      this.waveStarted = this.world.time
      this.enemy = this.pickEnemy()
      this.objective = null
    }
  }

  private pressAttack(c: Census): void {
    const fighters = c.army
    if (!fighters.length) return this.endWave()
    const center = centroid(fighters)
    if (this.level.retreats && this.world.time - this.waveStarted > 12) {
      const near = fighters.filter((u) => dist(u, center) < 18)
      const mine = strength(near)
      const theirs = strength(this.visibleEnemies(center, 15))
      if (theirs > mine * 1.75 && theirs > 400) {
        const rally = this.rallyPoint(c)
        this.issue({ kind: 'move', units: fighters.map((u) => u.id), x: rally.x, y: rally.y, queue: false })
        return this.endWave()
      }
    }
    if (c.armySupply < this.waveSize * 0.3) return this.endWave()
    if (!this.objective || dist(center, this.objective) < 5 || this.world.time - this.lastArmyOrder > 14) this.objective = this.pickObjective(center)
    const spread = fighters.filter((u) => dist(u, center) > 16).length
    const target = spread > fighters.length * 0.4 && this.visibleEnemies(center, 12).length === 0 ? center : this.objective
    this.sendArmy(fighters, target, 3)
  }

  private endWave(): void {
    this.stance = 'gather'
    this.waveSize = Math.min(78, this.waveSize * this.level.waveGrowth)
    this.objective = null
  }

  private sendArmy(army: Unit[], at: Vec2, every: number): void {
    const idle = army.filter((u) => !u.orders.length || u.orders[0]?.kind === 'move')
    const refresh = this.world.time - this.lastArmyOrder > every * 3
    const group = refresh ? army : idle
    if (!group.length || (this.world.time - this.lastArmyOrder < every && !refresh)) return
    this.lastArmyOrder = this.world.time
    this.issue({ kind: 'attackMove', units: group.map((u) => u.id), x: at.x, y: at.y, queue: false })
  }

  private pickEnemy(): PlayerId {
    const rivals = this.world.players.filter((p) => p.alive && p.id !== this.id)
    if (!rivals.length) return this.id
    const mine = this.me
    const score = (p: Player): number => Math.hypot(p.startX - mine.startX, p.startY - mine.startY) * 0.4 + [...mine.ghosts.values()].filter((g) => g.owner === p.id).length * -1.5 + this.rng.range(0, 14)
    return rivals.reduce((a, b) => (score(b) < score(a) ? b : a)).id
  }

  private enemyHome(): Vec2 {
    if (!this.world.player(this.enemy).alive) this.enemy = this.pickEnemy()
    const e = this.world.player(this.enemy)
    return { x: e.startX, y: e.startY }
  }

  private pickObjective(from: Vec2): Vec2 {
    if (!this.world.player(this.enemy).alive) this.enemy = this.pickEnemy()
    const known = [...this.me.ghosts.values()].filter((g) => this.world.player(g.owner).alive && (g.owner === this.enemy || dist(g, from) < 14))
    if (known.length) return known.reduce((a, b) => (dist(b, from) + (b.def.role === 'hq' ? -6 : 0) < dist(a, from) + (a.def.role === 'hq' ? -6 : 0) ? b : a))
    const home = this.enemyHome()
    if (!this.me.visible[this.world.tile(home.x, home.y)]) return home
    const unseen = this.world.map.bases.filter((b) => !this.me.visible[this.world.tile(b.x, b.y)])
    return unseen.length ? this.rng.pick(unseen) : home
  }

  private rallyPoint(c: Census): Vec2 {
    const bases = c.of('hq').filter((b) => b.progress >= 1)
    if (!bases.length) return { x: this.me.startX, y: this.me.startY }
    const enemy = this.enemyHome()
    const front = bases.reduce((a, b) => (dist(b, enemy) < dist(a, enemy) ? b : a))
    const angle = Math.atan2(enemy.y - front.y, enemy.x - front.x)
    return this.world.nav.nearestFree(front.x + Math.cos(angle) * 8.5, front.y + Math.sin(angle) * 8.5, 10, true) ?? front
  }

  private visibleEnemies(at: Vec2, r: number): Unit[] {
    const list: Unit[] = []
    this.world.spatial.query(at.x, at.y, r, (u) => {
      if (u.owner !== this.id && dist(u, at) < r && this.world.canSee(this.id, u)) list.push(u)
    })
    return list
  }

  private findThreat(c: Census): Vec2 | null {
    for (const list of c.byRole.values()) {
      for (const b of list) {
        const foes = this.visibleEnemies(b, 11).filter((u) => u.def.weapon)
        const serious = foes.filter((u) => u.def.role !== 'worker')
        if (serious.length) return centroid(serious)
      }
    }
    return null
  }
}

interface Census {
  workers: Unit[]
  army: Unit[]
  byRole: Map<BuildingRole, Building[]>
  of: (role: BuildingRole) => Building[]
  armySupply: number
}

const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y)

const nearest = <T extends Vec2>(items: readonly T[], at: Vec2): T | null => {
  let best: T | null = null
  let bestDistance = Infinity
  for (const item of items) {
    const d = dist(item, at)
    if (d < bestDistance) {
      bestDistance = d
      best = item
    }
  }
  return best
}

const centroid = (units: readonly Vec2[]): Vec2 => ({
  x: units.reduce((s, u) => s + u.x, 0) / units.length,
  y: units.reduce((s, u) => s + u.y, 0) / units.length,
})

const strength = (units: readonly Unit[]): number =>
  units.reduce((s, u) => s + ((u.def.cost.iron + u.def.cost.phosphor) / u.def.batch) * (0.4 + (0.6 * u.hp) / u.maxHp) * (u.def.role === 'worker' ? 0.2 : 1), 0)

export const thinkInterval = (difficulty: Difficulty): number => DIFFICULTIES[difficulty].think / TICK_RATE
